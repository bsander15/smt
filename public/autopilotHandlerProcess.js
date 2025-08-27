// const AutopilotHandler = require("./AutopilotHandler");
import AutopilotManager from "./AutopilotManager.js";

const autopilotManager = new AutopilotManager();

process.on("message", (message) => {
  try {
    switch (message.command) {
      case "connect":
        autopilotManager.handleConnect(message.isDev);
        break;
      case "disconnect":
        autopilotManager.cleanupSerialPort();
        process.send({ type: "autopilot-disconnected" });
        break;
      case "reboot":
        autopilotManager.rebootAutopilot();
        break;
      case "get-version":
        autopilotManager.getVersion();
        break;
      case "download-files":
        autopilotManager.downloadFiles(message.files);
        break;
      case "upload-files":
        autopilotManager.uploadFiles(message.files);
        break;
      case "remove-files":
        autopilotManager.removeFiles(message.files);
        break;
      case "list-directory":
        console.log(
          "Autopilot handler process list directory path: ",
          message.path
        );
        autopilotManager.listDirectory(message.path);
        break;
      case "reset-sessions":
        autopilotManager.resetSessions();
        break;
      case "download-parameters":
        console.log("Autopilot handler process download parameters");
        autopilotManager.downloadParameters();
        break;
      case "download-parameters-mavftp":
        autopilotManager.downloadParametersMavFtp();
        break;
      case "upload-parameters":
        autopilotManager.uploadParameters(message.parameters);
        break;
      case "create-remote-directory":
        console.log("AUTOPILOT HANDLER PROCESS::create-remote-directory");
        autopilotManager.createRemoteDirectory(message.path);
        break;
      case "upload-local-file":
        console.log("AUTOPILOT HANDLER PROCESS::upload-local-file");
        autopilotManager.uploadLocalFileToRemote(message.file_to_upload);
        break;
      case "manual-control":
        autopilotManager.manualControl(message.axis, message.value);
        break;
      case "set-mode":
        autopilotManager.setMode(message.mode);
        break;
      case "arm":
        autopilotManager.arm();
        break;
      case "disarm":
        autopilotManager.disarm();
        break;
      case "cleanup":
        autopilotManager.cleanupSerialPort();
        console.log("AutopilotHandler process exiting");
        process.exit(0);
        break;
      default:
        console.log(`Unknown command: ${message.command}`);
        break;
    }
  } catch (error) {
    process.send({ type: "error", errorMessage: error.message });
  }
});
