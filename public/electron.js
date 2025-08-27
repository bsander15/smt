import fs, { promises } from "fs";
import os from "os";
import crypto from "crypto";
import path from "path";
import AdmZip from "adm-zip";
import isDev from "electron-is-dev";
import "dotenv/config";
import { fileURLToPath } from "url";
import { fork, spawn } from "child_process";
import {
  fetchItemContent,
  getPackages,
  getRapidFlightMetadata,
  createMergeRequest,
  uploadAtpSummary,
  uploadFileToSharePoint,
} from "./webRequests.js";
import pkg from "electron-updater";
import { app, BrowserWindow, ipcMain, dialog } from "electron";
import {
  pull,
  commitChanges,
  createBranch,
  deleteBranch,
  clone,
  push,
  checkout,
  deleteLastCommit,
  confirmInternalInstance,
} from "./gitServices.js";
import log from "electron-log";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);
const { autoUpdater } = pkg;
autoUpdater.logger = log;
autoUpdater.logger.transports.file.level = "debug";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rapidFlightMetadataCachePath = path.join(
  app.getPath("userData"),
  "rapidflight-metadata.json"
);
const parametersMetadataPath = path.join(__dirname, "plane-4.4.4-params.json");
const toolsPath = isDev
  ? path.join(__dirname, "..", "tools")
  : path.join(process.resourcesPath, "tools");
const osPlatform = os.platform();
let autopilotProcess;

const handleLogInfo = (_, infoMessage) => {
  log.info(infoMessage);
};

const handleLogError = (_, errorMessage) => {
  log.error(errorMessage);
};

// Check VPN connectivity to GitLab server using HTTP request (TCP-based)
const checkVPNConnectivity = async () => {
  try {
    // Use curl command to make an HTTP request to GitLab
    // This uses TCP protocol which works through VPNs that don't support ICMP/ping
    const isWindows = osPlatform === 'win32';
    const curlCommand = isWindows 
      ? 'curl -s --connect-timeout 5 --max-time 10 -I https://gitlab.rapidflight.aero'
      : 'curl -s --connect-timeout 5 --max-time 10 -I https://gitlab.rapidflight.aero';
    
    const { stdout } = await execAsync(curlCommand, { timeout: 12000 });
    
    // Check for successful HTTP response (any 2xx, 3xx, 4xx response indicates connectivity)
    // Even 401/403 responses mean we can reach the server
    const successPatterns = [
      'HTTP/1.1 2',  // 2xx success
      'HTTP/1.1 3',  // 3xx redirect  
      'HTTP/1.1 4',  // 4xx client error (still means we reached the server)
      'HTTP/2 2',    // HTTP/2 responses
      'HTTP/2 3',
      'HTTP/2 4'
    ];
    
    return successPatterns.some(pattern => stdout.includes(pattern));
  } catch (error) {
    console.log('VPN connectivity check failed (curl):', error.message);
    
    // Fallback: Try a simple TCP connection test using Node.js net module
    try {
      const net = await import('net');
      return new Promise((resolve) => {
        const socket = new net.Socket();
        const timeout = setTimeout(() => {
          socket.destroy();
          resolve(false);
        }, 5000);
        
        socket.connect(443, 'gitlab.rapidflight.aero', () => {
          clearTimeout(timeout);
          socket.destroy();
          console.log('TCP connectivity check successful');
          resolve(true);
        });
        
        socket.on('error', () => {
          clearTimeout(timeout);
          socket.destroy();
          console.log('TCP connectivity check failed');
          resolve(false);
        });
      });
    } catch (netError) {
      console.log('Both curl and TCP connectivity checks failed:', netError.message);
      return false;
    }
  }
};

// Check if we can reach GitLab before any git operations
const ensureVPNConnectivity = async () => {
  const isConnected = await checkVPNConnectivity();
  if (!isConnected) {
    throw new Error('VPN connection required: Cannot reach gitlab.rapidflight.aero. Please connect to VPN before performing git operations.');
  }
  return true;
};

const handleOpenDirectoryDialog = async () => {
  console.log("Opening Directory Dialog...");
  const result = await dialog.showOpenDialog({
    properties: ["openDirectory"],
  });
  if (!result.canceled && result.filePaths.length > 0) {
    console.log(result.filePaths[0]);
    return result.filePaths[0];
  } else {
    return null;
  }
};

const handleSetAircraftMetadata = async (_, metadata) => {
  console.log("Setting Aircraft Metadata...");
  const parameters = Object.entries(metadata).map(([key, value]) => ({
    name: `RF_${key.toUpperCase()}`,
    value,
    type: key === "modules" ? "MAV_PARAM_TYPE_INT32" : "MAV_PARAM_TYPE_INT16",
  }));
  console.log("parameters", parameters);
  return new Promise((resolve, reject) => {
    autopilotProcess.send({ command: "upload-parameters", parameters });
    const messageListener = (message) => {
      console.log("message", message);
      if (message.type === "upload-parameters-success") {
        if (message.failedToWrite.length > 0) {
          console.log("Failed to write: ", message.failedToWrite);
          reject(`Failed to write parameters: ${message.failedToWrite}`);
          autopilotProcess.removeListener("message", messageListener);
        } else {
          resolve(message.failedToWrite);
          autopilotProcess.removeListener("message", messageListener);
        }
      }
      if (message.type === "upload-parameters-error") {
        reject(message.errorMessage);
        autopilotProcess.removeListener("message", messageListener);
      }
    };
    autopilotProcess.on("message", messageListener);
  });
};

const handleConnectToAutopilot = (_, attempt = 0) => {
  console.log("Connecting to Autopilot...");
  return new Promise((resolve, reject) => {
    try {
      if (autopilotProcess) {
        autopilotProcess.send({ command: "connect" });

        const messageHandler = (message) => {
          if (message.type === "autopilot-connected") {
            autopilotProcess.removeListener("message", messageHandler);
            resolve(message.portPath);
          } else if (message.type === "no-autopilots-found") {
            console.log(
              "handleConnectToAutopilot -> no-autopilots-found",
              attempt
            );
            if (attempt < 3) {
              console.log(
                `No autopilots found, retrying... Attempt ${attempt + 1}`
              );
              autopilotProcess.removeListener("message", messageHandler);
              setTimeout(
                () => resolve(handleConnectToAutopilot(_, attempt + 1)),
                10000
              );
            } else {
              autopilotProcess.removeListener("message", messageHandler);
              resolve(null);
            }
          } else if (message.type === "connection-error") {
            autopilotProcess.removeListener("message", messageHandler);
            reject(message.errorMessage);
          }
        };

        autopilotProcess.on("message", messageHandler);
      } else {
        reject("Autopilot process is not defined.");
      }
    } catch (error) {
      reject(error);
    }
  });
};

const handleDisconnectFromAutopilot = () => {
  console.log("Disconnecting from Autopilot...");
  if (autopilotProcess) {
    autopilotProcess.send({ command: "disconnect" });
    return new Promise((resolve, reject) => {
      const messageHandler = (message) => {
        if (message.type === "autopilot-disconnected") {
          autopilotProcess.removeListener("message", messageHandler);
          resolve();
        } else if (message.type === "disconnect-error") {
          autopilotProcess.removeListener("message", messageHandler);
          reject(message.errorMessage);
        }
      };
      autopilotProcess.on("message", messageHandler);
    });
  }
};

const handleRebootAutopilot = () => {
  console.log("Rebooting Autopilot...");
  if (autopilotProcess) {
    autopilotProcess.send({ command: "reboot" });
    return new Promise((resolve, reject) => {
      const messageHandler = (message) => {
        if (message.type === "rebooted") {
          autopilotProcess.removeListener("message", messageHandler);
          resolve();
        } else if (message.type === "reboot-error") {
          autopilotProcess.removeListener("message", messageHandler);
          reject(message.errorMessage);
        }
      };
      autopilotProcess.on("message", messageHandler);
    });
  }
};

const handleQueryPackages = async (_, packageTypes, aircraftType, aircraftConfig) => {
  console.log("Querying Packages...");
  const packages = await getPackages(packageTypes, aircraftType, aircraftConfig);
  return packages;
};

const extractZip = (zip) => {
  zip = new AdmZip(zip);
  const tmpDirPath = path.join(os.tmpdir(), `packages-${Date.now()}`);
  zip.extractAllTo(tmpDirPath, true);
  return tmpDirPath;
};

const uploadAutopilotFirmware = async (event, firmwarePath) => {
  console.log("Autopilot Firmware Upload");
  const logFile = path.join(app.getPath("userData"), "firmware-upload-log.txt");

  // Helper function to log messages to the file
  const logToFile = (message) => {
    fs.appendFile(logFile, message + "\n", (err) => {
      if (err) throw err;
    });
  };

  return new Promise(async (resolve, reject) => {
    console.log("Uploading Ardupilot Firmware...");
    logToFile("Uploading Ardupilot Firmware...");
    await handleDisconnectFromAutopilot();

    const firmwareUploaderBin = path.join(
      toolsPath,
      "autopilot",
      osPlatform,
      "firmware-uploader"
    );
    const uploadProc = spawn(firmwareUploaderBin, [firmwarePath]);

    // Immediately send a message indicating that we are attempting to identify the board.
    // This ensures the user sees instructions to unplug/re-plug if needed.
    const title = `Uploading Autopilot Firmware`;
    event.sender.send("upload-progress", {
      title,
      message: "Scanning for autopilot...",
    });
    const timeoutId = setTimeout(
      () =>
        event.sender.send("upload-progress", {
          title,
          message: "Unable to find autopilot, unplug and re-plug USB connector",
        }),
      7500
    );

    // Regex to match progress lines
    const progressRegex =
      /^\s*(Erase|Program|Verify)\s*:\s*\[.*?\]\s*([\d.]+)%.*$/;

    uploadProc.stdout.on("data", (data) => {
      const output = data.toString();
      console.log(output);
      const lines = output
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

      for (const line of lines) {
        // Check for Identification complete
        if (line.includes("Identification complete")) {
          clearTimeout(timeoutId);
          event.sender.send("upload-progress", {
            title,
            message: "Identification complete.",
          });
        }

        // Existing progress parsing
        const match = line.match(progressRegex);
        if (match) {
          let message;
          const stage = match[1]; // Erase | Program | Verify
          switch (stage) {
            case "Erase":
              message = "Erasing...";
              break;
            case "Program":
              message = "Programming...";
              break;
            case "Verify":
              message = "Verifying...";
              break;
            default:
              message = "Finalizing...";
          }
          const progress = parseFloat(match[2]);
          event.sender.send("upload-progress", {
            title,
            progress,
            message,
          });
        }
      }
    });

    uploadProc.stderr.on("data", (data) => {
      const message = data.toString();
      console.error("stderr: ", message);
      logToFile(`stderr: ${message}`);
    });

    uploadProc.on("error", (error) => {
      console.error("uploadProc error: ", error);
      logToFile(`error: ${error}`);
      reject(error);
    });

    uploadProc.on("close", async (code) => {
      console.log(`Firmware uploader closed with code ${code}`);
      logToFile(`Firmware uploader closed with code ${code}`);
      // Once done, reconnect and resolve
      event.sender.send("upload-progress", {
        title: "Finalizing Upload",
        message: "Developing consciousness...",
      });
      try {
        await handleConnectToAutopilot();
        resolve(code);
      } catch (error) {
        logToFile(`error: ${error}`);
        reject(error);
      }
    });
  });
};

const handleDeleteLuaScripts = async (event, luaScripts) => {
  console.log("Deleting Lua Scripts...");
  event.sender.send("upload-progress", {
    title: "Deleting Lua Scripts",
  });
  const luaScriptsAbsPath = luaScripts.map(
    (script) => `/APM/scripts/${script}`
  );
  autopilotProcess.send({ command: "remove-files", files: luaScriptsAbsPath });
  return new Promise((resolve, reject) => {
    const messageHandler = (message) => {
      if (message.type === "files-removed") {
        autopilotProcess.removeListener("message", messageHandler);
        resolve();
      } else if (message.type === "ftp-error") {
        autopilotProcess.removeListener("message", messageHandler);
        reject(message.errorMessage);
      }
    };
    autopilotProcess.on("message", messageHandler);
  });
};

const uploadLuaScripts = async (event, pkgPath, scriptsToUpload) => {
  console.log("Uploading Lua Scripts...");
  event.sender.send("upload-progress", {
    title: "Uploading Lua Scripts",
  });
  let luaScripts = scriptsToUpload;
  if (!luaScripts) {
    const luaScriptsDirContents = await promises.readdir(pkgPath);
    luaScripts = luaScriptsDirContents.filter((file) => file.endsWith(".lua"));
  }
  const files = [];

  for (const script of luaScripts) {
    const scriptBuffer = await promises.readFile(path.join(pkgPath, script));
    files.push({ path: `/APM/scripts/${script}`, data: scriptBuffer });
  }

  autopilotProcess.send({ command: "upload-files", files });

  return new Promise((resolve, reject) => {
    const messageHandler = (message) => {
      if (message.type === "files-uploaded") {
        autopilotProcess.removeListener("message", messageHandler);
        resolve();
      } else if (message.type === "ftp-error") {
        autopilotProcess.removeListener("message", messageHandler);
        reject(message.errorMessage);
      }
    };
    autopilotProcess.on("message", messageHandler);
  });
};

async function findFileExt(directory, fileExt) {
  const files = await fs.promises.readdir(directory, { withFileTypes: true });

  for (const file of files) {
    const fullPath = path.join(directory, file.name);
    if (file.isDirectory()) {
      const found = await findFileExt(fullPath, fileExt);
      if (found) {
        return found;
      }
    } else if (file.isFile() && path.extname(file.name) === fileExt) {
      return fullPath;
    }
  }
  return null;
}

const handleUploadPackage = async (
  event,
  { zipId, pkgPath, pkgMetadata, aircraftMetadata }
) => {
  console.log("Uploading Package...");
  console.log(zipId);
  let tmpDirPath = null;
  try {
    if (!pkgPath) {
      event.sender.send("upload-progress", {
        title: `Uploading ${pkgMetadata.type}`,
        message: "Preparing to upload...",
      });
      const { aircraftType } = aircraftMetadata;
      const driveKey =
        pkgMetadata.location === "release" ? aircraftType : pkgMetadata.type;
      const pkgsZip = await fetchItemContent({
        driveKey,
        itemId: zipId,
        responseType: "arraybuffer",
      });
      tmpDirPath = extractZip(pkgsZip);
      pkgPath =
        pkgMetadata.location === "release"
          ? path.join(
              tmpDirPath,
              `${pkgMetadata.type}` //pulling from release
            )
          : tmpDirPath;
    }

    switch (pkgMetadata.type) {
      case "RfArdupilot": {
        const boardType = aircraftMetadata.autopilot.boardType;
        const firmwarePath = await findFileExt(
          path.join(pkgPath, boardType),
          ".apj"
        );
        console.log("Firmware path", firmwarePath);
        const resultCode = await uploadAutopilotFirmware(event, firmwarePath);
        return resultCode;
      }
      case "LuaScripts": {
        const luaScriptsOnboard = aircraftMetadata.autopilot.luaScriptsOnboard;
        if (luaScriptsOnboard.length > 0) {
          await handleDeleteLuaScripts(
            event,
            luaScriptsOnboard
          );
        }
        await uploadLuaScripts(event, pkgPath, pkgMetadata.files);
        break;
      }
      case "AirDataModule":
      case "VmsController":
      case "PowerController": {
        const firmwarePath = await findFileExt(pkgPath, ".elf");
        await flashStm32(event, firmwarePath, pkgMetadata.type);
        break;
      }
      default:
        throw new Error("Unknown package type");
    }
  } catch (error) {
    throw error;
  } finally {
    if (tmpDirPath) {
      console.log("removing tmp directory");
      await promises.rm(tmpDirPath, { recursive: true, force: true });
    }
  }
};

const handleDownloadPackageFile = async (event, { pkgType, items, packageNumber }) => {
  console.log("Downloading package files...");
  try {
    const zip = new AdmZip();
    
    // Download all items and add them to the zip
    for (const item of items) {
      console.log(`Downloading item: ${item.name}`);
      event.sender.send("upload-progress", {
        title: `Downloading ${packageNumber}`,
        message: `Downloading ${item.name}...`,
      });
      
      const fileContent = await fetchItemContent({
        driveKey: pkgType,
        itemId: item.id,
        responseType: 'arraybuffer'
      });
      
      // Add file to zip
      zip.addFile(item.name, Buffer.from(fileContent));
    }
    
    // Generate the zip buffer
    const zipBuffer = zip.toBuffer();
    
    event.sender.send("upload-progress", {
      title: `Downloading ${packageNumber}`,
      message: `Package ready for download`,
    });
    
    return {
      success: true,
      content: zipBuffer,
      fileName: `${packageNumber}.zip`
    };
  } catch (error) {
    console.error('Error downloading package files:', error);
    throw error;
  }
};

async function handleGetAutopilotVersion() {
  console.log("Getting Autopilot Version...");
  if (autopilotProcess) {
    autopilotProcess.send({ command: "get-version" });
    return new Promise((resolve, reject) => {
      const messageHandler = (message) => {
        if (message.type === "autopilot-version") {
          autopilotProcess.removeListener("message", messageHandler);
          resolve(message.data);
        } else if (message.type === "autopilot-version-error") {
          autopilotProcess.removeListener("message", messageHandler);
          reject(message.errorMessage);
        }
        // Ignore other message types and keep listening
      };
      
      autopilotProcess.on("message", messageHandler);
    });
  }
}

async function handleDownloadAutopilotFiles(_, files) {
  console.log("Downloading Autopilot Files...");
  autopilotProcess.send({ command: "download-files", files });
  return new Promise((resolve, reject) => {
    const messageHandler = (message) => {
      if (message.type === "files-downloaded") {
        autopilotProcess.removeListener("message", messageHandler);
        resolve(message.files);
      } else if (message.type === "ftp-error") {
        autopilotProcess.removeListener("message", messageHandler);
        reject(message.errorMessage);
      }
    };
    autopilotProcess.on("message", messageHandler);
  });
}

async function handleListAutopilotDirectory(_, path) {
  console.log("List directory path: ", path);
  autopilotProcess.send({ command: "list-directory", path });
  return new Promise((resolve, reject) => {
    const messageHandler = (message) => {
      if (message.type === "directory-listed") {
        autopilotProcess.removeListener("message", messageHandler);
        const files = message.files.map((filename) => {
          const id = crypto.createHash("sha256").update(filename).digest("hex");
          return { id, label: filename, type: "file" };
        });
        resolve(files);
      } else if (message.type === "ftp-error") {
        autopilotProcess.removeListener("message", messageHandler);
        reject(message.errorMessage);
      }
    };
    autopilotProcess.on("message", messageHandler);
  });
}

async function handleResetSessions() {
  console.log("Resetting Sessions...");
  autopilotProcess.send({ command: "reset-sessions" });
  return new Promise((resolve, reject) => {
    const messageHandler = (message) => {
      if (message.type === "sessions-reset") {
        autopilotProcess.removeListener("message", messageHandler);
        resolve();
      } else if (message.type === "ftp-error") {
        autopilotProcess.removeListener("message", messageHandler);
        reject(message.errorMessage);
      }
    };
    autopilotProcess.on("message", messageHandler);
  });
}

async function flashStm32(event, firmwarePath, packageType) {
  event.sender.send("upload-progress", {
    title: "Uploading STM32 Firmware",
  });
  const openocdBin = path.join(
    toolsPath,
    "openocd",
    osPlatform,
    "bin",
    "openocd"
  );
  return new Promise((resolve, reject) => {
    const forwardSlashFirmwarePath = firmwarePath.replace(/\\/g, "/");
    const args = [
      "-f",
      "interface/stlink.cfg",
      "-f",
      packageType === "VmsController"
        ? "target/stm32h7x.cfg"
        : "target/stm32f0x.cfg",
      "-c",
      `program ${forwardSlashFirmwarePath} verify reset exit`,
    ];

    const openocd = spawn(openocdBin, args);

    let output = "";

    openocd.stdout.on("data", (data) => {
      output += data.toString();
    });

    openocd.stderr.on("data", (data) => {
      output += data.toString();
    });

    openocd.on("error", (error) => {
      console.log(error);
      reject(error);
    });

    openocd.on("close", (code) => {
      console.log(output);
      const cases = [
        {
          pattern: /Error:\s+open failed/,
          status: "no_stlink",
          message: "No ST-Link detected",
        },
        {
          pattern:
            /Error:\s+init mode failed (unable to connect to the target)/,
          status: "no_board",
          message:
            "Board not found. Ensure board is connected via ST-Link and has power",
        },
        {
          pattern: /Error:\s+libusb_open\(\) failed with LIBUSB_ERROR_ACCESS/,
          status: "upload_failed",
          message: "ST-Link driver not installed",
        },
        {
          pattern: /Programming Failed|Error/,
          status: "upload_failed",
          message:
            "Firmware upload failed. Ensure board is connected via ST-Link and has power",
        },
        {
          pattern: /Programming Finished[\s\S]*Verified OK/,
          status: "success",
          message: "Firmware uploaded successfully",
        },
      ];

      for (const caseItem of cases) {
        if (caseItem.pattern.test(output)) {
          if (caseItem.status === "success") {
            console.log("Stm32 flash success");
            resolve();
          } else {
            reject(caseItem.message);
          }
          return;
        }
      }
    });
  });
}

async function processMergeRequestQueue() {
  const mergeRequestQueuePath = path.join(
    app.getPath("userData"),
    "merge-request-queue.json"
  );

  if (!fs.existsSync(mergeRequestQueuePath)) {
    console.log("No outstanding merge requests");
    return;
  }

  // Check VPN connectivity before processing merge request queue
  await ensureVPNConnectivity();

  const mergeRequestQueue = await fs.promises.readFile(mergeRequestQueuePath);
  const mergeRequests = JSON.parse(mergeRequestQueue).mergeRequests;
  const repoPath = path.join(process.cwd(), "params");
  for (let mergeRequest of [...mergeRequests]) {
    if (!mergeRequest.pushed) {
      await push(repoPath, mergeRequest.branchName);
    }
    await createMergeRequest(
      "params",
      mergeRequest.branchName,
      mergeRequest.title,
      mergeRequest.description
    );
    await deleteBranch(repoPath, mergeRequest.branchName);
    mergeRequests.shift();
    if (mergeRequests.length === 0) {
      await fs.promises.rm(mergeRequestQueuePath);
    } else {
      await fs.promises.writeFile(
        mergeRequestQueuePath,
        JSON.stringify({ mergeRequests }),
        "utf-8"
      );
    }
  }
}

async function handleSyncParameterRepo(_, authToken) {
  console.log("Syncing Parameters...", authToken);

  // Check VPN connectivity before any git operations
  await ensureVPNConnectivity();

  const remoteUrl = `https://rfdevops:${authToken}@gitlab.rapidflight.aero/rapidflight/params`;
  try {
    const dirContents = await fs.promises.readdir(process.cwd());
    if (dirContents.includes("params")) {
      const repoPath = path.join(process.cwd(), "params");
      await confirmInternalInstance(repoPath, remoteUrl);
      await pull(repoPath);
      await processMergeRequestQueue();
    } else {
      await clone(remoteUrl);
    }
  } catch (error) {
    await fs.promises.appendFile(
      path.join(app.getPath("userData"), "output.txt"),
      error.message,
      "utf-8"
    );
    if (error.task?.commands === "pull") {
      throw new Error("pull");
    } else if (error.task?.commands === "push") {
      throw new Error("push");
    }
    throw error;
  }
}

async function readFileStructure(dirPath, parentId = null) {
  const dir = await fs.promises.readdir(dirPath, { withFileTypes: true });
  const files = await Promise.all(
    dir.map(async (dirent) => {
      const fullPath = path.join(dirPath, dirent.name);
      const id = crypto.createHash("sha256").update(fullPath).digest("hex");
      if (dirent.isDirectory()) {
        return {
          id: id,
          label: dirent.name,
          type: "directory",
          children: await readFileStructure(fullPath, id), // Recursively pass the current ID as parentID
        };
      } else {
        return {
          id: id,
          label: dirent.name,
          type: "file",
          parentId: parentId, // Include parentID for files
        };
      }
    })
  );

  // Sort the array so that directories come first
  return files.sort((a, b) => {
    if (a.type === "directory" && b.type !== "directory") {
      return -1; // Move directories to the front
    }
    if (a.type !== "directory" && b.type === "directory") {
      return 1; // Move files to the back
    }
    return 0; // Maintain order if the same type
  });
}

async function handleGetParameterFiles(_, aircraftType, aircraftConfig) {
  console.log("Getting Parameters...");
  const dirContents = await readFileStructure(
    path.join(
      process.cwd(),
      "params",
      `rf${aircraftType}`,
      aircraftConfig,
      "autopilot"
    )
  );
  const parameterFiles = dirContents.filter(
    (item) =>
      (item.type === "directory" && item.children[0].label.endsWith("param")) ||
      item.label.endsWith(".param")
  );
  return parameterFiles;
}

function inferMAVParamType(numStr) {
  const num = numStr.includes(".") ? parseFloat(numStr) : parseInt(numStr, 10);

  // Handle floating-point numbers
  if (numStr.includes(".")) {
    // Determine if it's a 32-bit or 64-bit float
    // JavaScript uses double-precision 64-bit format IEEE 754 values as the default
    // Here we simply differentiate based on precision and size
    const isReal32 = num === Math.fround(num); // Math.fround gives the nearest 32-bit single-precision float representation of a number
    return isReal32 ? "MAV_PARAM_TYPE_REAL32" : "MAV_PARAM_TYPE_REAL64";
  }

  // Handle integers using JavaScript's safe integer range and bitwise operations to check sizes
  if (num >= 0) {
    if (num < 1 << 8) return "MAV_PARAM_TYPE_UINT8";
    if (num < 1 << 16) return "MAV_PARAM_TYPE_UINT16";
    if (num < 1 << 32) return "MAV_PARAM_TYPE_UINT32";
    if (num <= Number.MAX_SAFE_INTEGER) return "MAV_PARAM_TYPE_UINT64";
  } else {
    if (num >= -(1 << 7)) return "MAV_PARAM_TYPE_INT8";
    if (num >= -(1 << 15)) return "MAV_PARAM_TYPE_INT16";
    if (num >= -(1 << 31)) return "MAV_PARAM_TYPE_INT32";
    if (num >= Number.MIN_SAFE_INTEGER) return "MAV_PARAM_TYPE_INT64";
  }

  // Fallback for any number larger or smaller than JavaScript can accurately represent
  return "Unknown MAV_PARAM_TYPE";
}

async function handleGetParametersFromFile(
  _,
  aircraftType,
  aircraftConfig,
  filepathComponents
) {
  console.log("Getting Parameter File Contents...");
  console.log(aircraftType, aircraftConfig, filepathComponents);
  const fileContents = await fs.promises.readFile(
    path.join(
      process.cwd(),
      "params",
      `rf${aircraftType}`,
      aircraftConfig,
      "autopilot",
      ...filepathComponents
    ),
    "utf8"
  );
  const parameters = fileContents
    .trim()
    .split("\n")
    .map((line) => {
      let [name, value] = line.split(",");
      if (name.startsWith("#")) {
        name = name.split("#")[1].trim();
        return { name, value, ignore: true };
      }

      value = value.trim();
      if (value.includes("\r")) value = value.split("\r")[0].trim();
      if (value.includes("#")) value = value.split("#")[0].trim();
      const type = inferMAVParamType(value);
      return { name, value, type, ignore: false };
    });
  return parameters;
}

async function handleDownloadParameters() {
  console.log("Downloading Parameters...");
  autopilotProcess.send({ command: "download-parameters-mavftp" });
  return new Promise((resolve, reject) => {
    const messageHandler = (message) => {
      if (message.type === "download-parameters-success") {
        autopilotProcess.removeListener("message", messageHandler);
        resolve(message.parameters);
      } else if (message.type === "download-parameters-mavftp-error") {
        autopilotProcess.removeListener("message", messageHandler);
        console.log("mavftp failed trying regular");
        autopilotProcess.send({ command: "download-parameters" });
        
        const fallbackHandler = (message) => {
          if (message.type === "download-parameters-success") {
            autopilotProcess.removeListener("message", fallbackHandler);
            resolve(message.parameters);
          } else if (message.type === "no-parameters-onboard") {
            autopilotProcess.removeListener("message", fallbackHandler);
            resolve([]);
          } else if (message.type === "download-parameters-error") {
            autopilotProcess.removeListener("message", fallbackHandler);
            reject(message.errorMessage);
          }
        };
        autopilotProcess.on("message", fallbackHandler);
      }
    };
    autopilotProcess.on("message", messageHandler);
  });
}

async function handleUploadParameters(event, parameters) {
  console.log("Uploading Parameters...", parameters);
  parameters = parameters.filter((param) => !param.ignore);
  autopilotProcess.send({ command: "upload-parameters", parameters });

  return new Promise((resolve, reject) => {
    const messageListener = (message) => {
      if (message.type === "upload-parameters-progress") {
        const { progress, currentParameter } = message;
        event.sender.send("upload-parameters-progress", {
          progress,
          currentParameter,
        });
      }
      if (message.type === "upload-parameters-success") {
        console.log("Failed to write: ", message.failedToWrite);
        autopilotProcess.removeListener("message", messageListener);
        resolve(message.failedToWrite);
      }
      if (message.type === "upload-parameters-error") {
        autopilotProcess.removeListener("message", messageListener);
        reject(message.errorMessage);
      }
    };

    autopilotProcess.on("message", messageListener);
  });
}

async function handleCommitOnboardParameters(
  _,
  aircraftType,
  aircraftConfig,
  aircraftSn,
  commitMessage,
  parameters
) {
  // Check VPN connectivity before any git operations
  await ensureVPNConnectivity();
  
  const repoPath = path.join(process.cwd(), "params");
  try {
    console.log("Committing Parameter File...");
    const fileContents = parameters
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(({ name, value }) => `${name},${value}`)
      .join("\n");
    const dirPath = path.join(
      process.cwd(),
      "params",
      `rf${aircraftType}`,
      aircraftConfig,
      "autopilot",
      "vehicles"
    );
    const filepath = path.join(dirPath, `sn${aircraftSn}.param`);

    await checkout(repoPath, "main");
    await fs.promises.mkdir(dirPath, { recursive: true });
    await fs.promises.writeFile(filepath, fileContents, "utf8");
    await commitChanges(repoPath, commitMessage);
    await push(repoPath);
  } catch (error) {
    if (error.task?.commands[0] === "push") {
      await deleteLastCommit(repoPath);
      throw new Error("Unable to push to remote origin");
    } else {
      throw error;
    }
  }
}

async function getParameterMetadata() {
  const metadata = await fs.promises.readFile(parametersMetadataPath, "utf-8");
  return JSON.parse(metadata);
}

async function getRapidFlightMetadataOffline() {
  const parameters = await getParameterMetadata();
  try {
    const metadata = await fs.promises.readFile(
      rapidFlightMetadataCachePath,
      "utf-8"
    );
    return {
      ...JSON.parse(metadata),
      parameters,
    };
  } catch (error) {
    const metadata = await fs.promises.readFile(
      path.join(__dirname, "rapidflight-metadata.json"),
      "utf-8"
    );
    return {
      ...JSON.parse(metadata),
      parameters,
    };
  }
}

async function handleGetRapidFlightMetadata() {
  let metadata;
  try {
    const parameters = await getParameterMetadata();
    metadata = await getRapidFlightMetadata();
    console.log("metadata", metadata);
    if (isDev) {
      metadata = {
        ...metadata,
        serializer: { ...metadata.serializer, ip: "10.20.29.35" },
      };
    }
    await fs.promises.writeFile(
      rapidFlightMetadataCachePath,
      JSON.stringify(metadata),
      "utf-8"
    );

    return { ...metadata, parameters };
  } catch (error) {
    metadata = await getRapidFlightMetadataOffline();
    return metadata;
  }
}

async function queueMergeRequest(mergeRequest) {
  const mergeRequestQueuePath = path.join(
    app.getPath("userData"),
    "merge-request-queue.json"
  );
  let mergeRequests = [];
  const dirContents = await fs.promises.readdir(app.getPath("userData"));
  if (dirContents.includes("merge-request-queue.json")) {
    const mergeRequestQueue = fs.promises.readFile(mergeRequestQueuePath);
    console.log(mergeRequestQueue);
    mergeRequests = JSON.parse(mergeRequestQueue).mergeRequests;
    console.log("full");
  }
  mergeRequests.push(mergeRequest);
  await fs.promises.appendFile(
    mergeRequestQueuePath,
    JSON.stringify({ mergeRequests }),
    "utf-8"
  );
}

async function handleCreateParameterMergeRequest(
  _,
  aircraftType,
  aircraftConfig,
  filepathComponents,
  description,
  author,
  parameters
) {
  console.log("Creating Merge Request...");
  
  // Check VPN connectivity before any git operations
  await ensureVPNConnectivity();
  
  author = `Author: ${author}`;
  const repoPath = path.join(process.cwd(), "params");
  const branchName = Date.now();
  await createBranch(repoPath, branchName);
  const filepath = path.join(
    repoPath,
    `rf${aircraftType}`,
    aircraftConfig,
    "autopilot",
    ...filepathComponents
  );
  const fileContents = parameters
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(({ name, value, ignore }) => {
      if (ignore) return `#${name},${value}`;
      return `${name},${value}`;
    })
    .join("\n");
  await fs.promises.writeFile(filepath, fileContents, "utf8");

  try {
    await commitChanges(repoPath, description, branchName);
    await push(repoPath, branchName);
    await createMergeRequest("params", branchName, description, author);
    await deleteBranch(repoPath, branchName);
  } catch (error) {
    const mergeRequest = {
      title: description,
      description: author,
      branchName,
    };
    if (error.task?.commands[0] === "push") {
      mergeRequest.pushed = false;
      queueMergeRequest(mergeRequest);
      throw new Error("Unable to create merge request");
    } else if (error.message?.includes("Failed to create merge request")) {
      mergeRequest.pushed = true;
      queueMergeRequest(mergeRequest);
      throw new Error("Unable to create merge request");
    }
    console.log(error);
  }
}

async function handleManualControl(_, axis, value) {
  console.log("Testing Surfaces...", axis);
  autopilotProcess.send({ command: "manual-control", axis, value });
}

async function handleSetMode(_, mode) {
  console.log("Setting Mode...", mode);
  autopilotProcess.send({ command: "set-mode", mode });
  return new Promise((resolve, reject) => {
    const messageHandler = (message) => {
      if (message.type === "mode-set") {
        autopilotProcess.removeListener("message", messageHandler);
        console.log("Mode set");
        resolve();
      } else if (message.type === "set-mode-error") {
        autopilotProcess.removeListener("message", messageHandler);
        reject(message.errorMessage);
      }
    };
    autopilotProcess.on("message", messageHandler);
  });
}

async function handleArm() {
  console.log("Arming...");
  autopilotProcess.send({ command: "arm" });
  return new Promise((resolve, reject) => {
    const messageHandler = (message) => {
      if (message.type === "armed") {
        autopilotProcess.removeListener("message", messageHandler);
        resolve();
      } else if (message.type === "arm-error") {
        console.log("arm-error", message);
        autopilotProcess.removeListener("message", messageHandler);
        reject(message.errorMessage);
      }
    };
    autopilotProcess.on("message", messageHandler);
  });
}

async function handleDisarm() {
  console.log("Disarming...");
  autopilotProcess.send({ command: "disarm" });
  return new Promise((resolve, reject) => {
    const messageHandler = (message) => {
      if (message.type === "disarmed") {
        autopilotProcess.removeListener("message", messageHandler);
        resolve();
      } else if (message.type === "disarm-error") {
        autopilotProcess.removeListener("message", messageHandler);
        reject(message.errorMessage);
      }
    };
    autopilotProcess.on("message", messageHandler);
  });
}

async function handleCheckForUpdate(event, authToken) {
  console.log("Checking for updates...");
  log.info("Checking for updates...");
  if (isDev) return;
  autoUpdater.requestHeaders = { "PRIVATE-TOKEN": authToken };
  autoUpdater.autoDownload = true;
  return new Promise((resolve, reject) => {
    autoUpdater.once("update-available", (updateInfo) => {
      log.info("Update available: ", updateInfo);
      resolve(updateInfo);
    });
    autoUpdater.once("update-not-available", () => {
      log.info("No updates available");
      resolve();
    });
    autoUpdater.once("error", (error) => {
      log.error("Error checking for updates: ", error);
      reject(error);
    });
    autoUpdater.once("update-downloaded", () => {
      log.info("Update downloaded:");
      event.sender.send("app-update-downloaded");
    });
    autoUpdater.checkForUpdates();
  });
}

async function handleUpdateApp() {
  autoUpdater.quitAndInstall();
}

async function handleSendATPSummary(_, summaryData) {
  console.log("Sending ATP summary to Dataverse...");
  try {
    const result = await uploadAtpSummary(summaryData);
    console.log("ATP summary sent successfully:", result);
    return result;
  } catch (error) {
    console.error("Error sending ATP summary:", error);
    throw error;
  }
}

async function handleUploadFileToSharePoint(_, folderPath, filename, fileContents, contentType, siteId, driveId) {
  console.log(`Uploading file ${filename} to SharePoint...`);
  try {
    const result = await uploadFileToSharePoint(folderPath, filename, fileContents, contentType, siteId, driveId);
    console.log("File uploaded to SharePoint successfully:", result);
    return result;
  } catch (error) {
    console.error("Error uploading file to SharePoint:", error);
    throw error;
  }
}



// Register IPC event handlers
ipcMain.on("log-info", handleLogInfo);
ipcMain.on("log-error", handleLogError);
ipcMain.handle("open-directory-dialog", handleOpenDirectoryDialog);
ipcMain.handle("set-aircraft-metadata", handleSetAircraftMetadata);
ipcMain.handle("connect-to-autopilot", handleConnectToAutopilot);
ipcMain.handle("disconnect-from-autopilot", handleDisconnectFromAutopilot);
ipcMain.handle("reboot-autopilot", handleRebootAutopilot);
ipcMain.handle("query-packages", handleQueryPackages);
ipcMain.handle("delete-lua-scripts", handleDeleteLuaScripts);
ipcMain.handle("upload-package", handleUploadPackage);
ipcMain.handle("download-package-file", handleDownloadPackageFile);
ipcMain.handle("get-autopilot-version", handleGetAutopilotVersion);
ipcMain.handle("download-autopilot-files", handleDownloadAutopilotFiles);
ipcMain.handle("list-autopilot-directory", handleListAutopilotDirectory);
ipcMain.handle("reset-sessions", handleResetSessions);
ipcMain.handle("sync-parameter-repo", handleSyncParameterRepo);
ipcMain.handle("get-parameter-files", handleGetParameterFiles);
ipcMain.handle("get-parameters-from-file", handleGetParametersFromFile);
ipcMain.handle("download-parameters", handleDownloadParameters);
ipcMain.handle("upload-parameters", handleUploadParameters);
ipcMain.handle("commit-onboard-parameters", handleCommitOnboardParameters);
ipcMain.handle("get-rapidflight-metadata", handleGetRapidFlightMetadata);
ipcMain.handle(
  "create-parameter-merge-request",
  handleCreateParameterMergeRequest
);
ipcMain.handle("check-for-update", handleCheckForUpdate);
ipcMain.handle("update-app", handleUpdateApp);
ipcMain.handle("manual-control", handleManualControl);
ipcMain.handle("set-mode", handleSetMode);
ipcMain.handle("arm", handleArm);
ipcMain.handle("disarm", handleDisarm);
ipcMain.handle("send-atp-summary", handleSendATPSummary);
ipcMain.handle("upload-file-to-sharepoint", handleUploadFileToSharePoint);

// Function to create the main application window
function createWindow() {
  const win = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  win.maximize();
  // win.setMinimumSize(800, 600);
  win.setMenuBarVisibility(false);

  let startUrl = isDev
    ? "http://localhost:3000"
    : `file://${path.join(__dirname, "..", "build", "index.html")}`;

  if (isDev) {
    win.webContents.openDevTools({ mode: "detach" });
  }

  win.loadURL(startUrl);
  return win;
}

// Initialize the application when ready
// Global references
let mainWindow = null;
let autopilotMessageHandler = null;

app.whenReady().then(() => {
  console.log("App Version: ", app.getVersion());
  mainWindow = createWindow();

  // Store reference to the message handler so we can remove it later
  autopilotMessageHandler = (message) => {
    // Check if window still exists and is not destroyed
    if (!mainWindow || mainWindow.isDestroyed()) {
      return;
    }

    try {
      switch (message.type) {
        case "autopilot-timeout":
          mainWindow.webContents.send("autopilot-timeout");
          break;
        case "module-version":
          mainWindow.webContents.send("module-version", message.data);
          break;
        case "attitude":
          mainWindow.webContents.send("attitude", message.data);
          break;
        case "heartbeat":
          mainWindow.webContents.send("heartbeat", message.data);
          break;
        case "gps-raw-int":
          mainWindow.webContents.send("gps-raw-int", message.data);
          break;
        case "vfr-hud":
          mainWindow.webContents.send("vfr-hud", message.data);
          break;
        case "sys-status":
          mainWindow.webContents.send("sys-status", message.data);
          break;
        case "ekf-status-report":
          mainWindow.webContents.send("ekf-status-report", message.data);
          break;
        case "vibration":
          mainWindow.webContents.send("vibration", message.data);
          break;
        case "error":
          mainWindow.webContents.send("error", message.errorMessage);
          break;
        case "heartbeat-data":
          mainWindow.webContents.send("heartbeat-data", message.data);
          break;
        default:
          break;
      }
    } catch (error) {
      console.error("Error sending message to renderer:", error);
    }
  };

  autopilotProcess = fork(path.join(__dirname, "autopilotHandlerProcess.js"));
  autopilotProcess.on("message", autopilotMessageHandler);

  // Clean up main window reference when it's closed
  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  // autopilotProcess.send({ command: "connectToAutopilot" });
});

// Handle application shutdown
app.on("window-all-closed", () => {
  const killTimeout = 5000; // 5 seconds timeout for example

  // Clean up main window reference immediately
  mainWindow = null;

  // Remove all IPC handlers
  ipcMain.removeListener("log-info", handleLogInfo);
  ipcMain.removeListener("log-error", handleLogError);
  ipcMain.removeHandler("connect-to-autopilot");
  ipcMain.removeHandler("disconnect-from-autopilot");
  ipcMain.removeHandler("reboot-autopilot");
  ipcMain.removeHandler("open-directory-dialog");
  ipcMain.removeHandler("open-file-dialog");
  ipcMain.removeHandler("query-packages");
  ipcMain.removeHandler("delete-lua-scripts");
  ipcMain.removeHandler("upload-package"); 
  ipcMain.removeHandler("download-package-file");
  ipcMain.removeHandler("get-autopilot-version");
  ipcMain.removeHandler("download-autopilot-files");
  ipcMain.removeHandler("list-autopilot-directory");
  ipcMain.removeHandler("reset-sessions");
  ipcMain.removeHandler("sync-parameter-repo");
  ipcMain.removeHandler("get-parameter-files");
  ipcMain.removeHandler("get-parameters-from-file");
  ipcMain.removeHandler("download-parameters");
  ipcMain.removeHandler("upload-parameters");
  ipcMain.removeHandler("commit-onboard-parameters");
  ipcMain.removeHandler("get-rapidflight-metadata");
  ipcMain.removeHandler("create-parameter-merge-request");
  ipcMain.removeHandler("check-for-update");
  ipcMain.removeHandler("update-app");
  ipcMain.removeHandler("manual-control");
  ipcMain.removeHandler("set-mode");
  ipcMain.removeHandler("arm");
  ipcMain.removeHandler("disarm");
  ipcMain.removeHandler("send-atp-summary");
  ipcMain.removeHandler("upload-file-to-sharepoint");

  if (autopilotProcess) {
    // Remove the message listener first to prevent any more messages
    if (autopilotMessageHandler) {
      autopilotProcess.removeListener("message", autopilotMessageHandler);
      autopilotMessageHandler = null;
    }

    // Send cleanup command to the process
    try {
      autopilotProcess.send({ command: "cleanup" });
    } catch (error) {
      console.error("Error sending cleanup command to autopilot process:", error);
    }

    const timeout = setTimeout(() => {
      if (autopilotProcess) {
        console.log("Force killing autopilot process after timeout");
        autopilotProcess.kill();
        autopilotProcess = null;
      }
      // Quit app after process cleanup (except on macOS where apps typically stay open)
      if (process.platform !== "darwin") {
        app.quit();
      }
    }, killTimeout);

    autopilotProcess.on("exit", () => {
      console.log("Autopilot process exited cleanly");
      clearTimeout(timeout);
      autopilotProcess = null;
      // Quit app after process cleanup (except on macOS where apps typically stay open)
      if (process.platform !== "darwin") {
        app.quit();
      }
    });

    // Handle process errors during shutdown
    autopilotProcess.on("error", (error) => {
      console.error("Autopilot process error during shutdown:", error);
      clearTimeout(timeout);
      autopilotProcess = null;
      // Quit app after process cleanup (except on macOS where apps typically stay open)
      if (process.platform !== "darwin") {
        app.quit();
      }
    });
  } else {
    // No process to clean up, quit immediately (except on macOS)
    if (process.platform !== "darwin") {
      app.quit();
    }
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    mainWindow = createWindow();
  }
});

// Handle app quit request - ensure clean shutdown
app.on("before-quit", (event) => {
  console.log("App is about to quit, cleaning up...");
  
  // If autopilot process is still running, prevent quit until cleanup is done
  if (autopilotProcess) {
    event.preventDefault();
    
    // Clean up main window reference
    mainWindow = null;
    
    // Remove message listener
    if (autopilotMessageHandler) {
      autopilotProcess.removeListener("message", autopilotMessageHandler);
      autopilotMessageHandler = null;
    }
    
    // Send cleanup and force quit after timeout
    const forceQuitTimeout = setTimeout(() => {
      console.log("Force quitting application");
      if (autopilotProcess) {
        autopilotProcess.kill();
        autopilotProcess = null;
      }
      app.quit();
    }, 3000);
    
    try {
      autopilotProcess.send({ command: "cleanup" });
    } catch (error) {
      console.error("Error during cleanup:", error);
      clearTimeout(forceQuitTimeout);
      app.quit();
    }
    
    autopilotProcess.once("exit", () => {
      console.log("Autopilot process cleaned up, quitting app");
      clearTimeout(forceQuitTimeout);
      autopilotProcess = null;
      app.quit();
    });
  }
});
