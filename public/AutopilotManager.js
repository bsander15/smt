import fs from "fs";
import { SerialPort } from "serialport";
import {
  MavLinkPacketSplitter,
  MavLinkPacketParser,
  minimal,
  ardupilotmega,
  common,
  send,
  MavLinkProtocolV2,
} from "node-mavlink";
import ParameterProtocolManager from "./ParameterProtocolManager.js";
import MAVLinkFTPManager from "./mav-ftp/MAVLinkFTPMangager.js";
import CommandProtocolManager from "./CommandProtocolManager.js";
import TelemetryManager from "./TelemetryManager.js";

const REGISTRY = {
  ...minimal.REGISTRY,
  ...common.REGISTRY,
  ...ardupilotmega.REGISTRY,
};

class AutopilotManager {
  constructor() {
    this.autopilotPort = null;
    this.parameterProtocolManager = null;
    this.mavlinkFtpManager = null;
    this.commandProtocolManager = null;
    this.telemetryManager = null;
  }

  cleanupSerialPort = () => {
    if (this.telemetryManager) {
      this.telemetryManager.cleanup();
      this.telemetryManager = null;
    }

    if (this.autopilotPort?.isOpen) {
      const currentPort = this.autopilotPort; // Local reference
      currentPort.close((err) => {
        if (err) {
          console.error("Error closing port:", err);
        } else {
          console.log("Serial port closed");
        }
      });
    }

    this.autopilotPort = null;
    this.mavlinkFtpManager = null;
  };

  establishSerialLink = async (ports) => {
    let openPorts = [];

    return new Promise((resolve, reject) => {
      try {
        const timeoutId = setTimeout(() => {
          openPorts.forEach((port) => port.close()); // close all open ports
          reject(new Error("No autopilots found"));
        }, 2500);

        ports.forEach((portData) => {
          const port = new SerialPort({
            path: portData.path,
            baudRate: 115200,
          });
          openPorts.push(port);

          port.on("open", () => {
            const reader = port
              .pipe(new MavLinkPacketSplitter())
              .pipe(new MavLinkPacketParser());

            reader.on("data", (packet) => {
              const msgId = packet.header.msgid;
              const clazz = REGISTRY[msgId];

              if (clazz) {
                if (msgId === minimal.Heartbeat.MSG_ID) {
                  console.log(`Cube found on port ${portData.path}`);
                  clearTimeout(timeoutId); // Clear the timeout
                  openPorts.forEach((p) => {
                    if (p !== port) p.close(); // Close other ports
                  });
                  reader.removeAllListeners("data"); // Remove all listeners
                  resolve(port); // Resolve with the successful port
                }
              }
            });
          });

          port.on("error", (err) => {
            openPorts = openPorts.filter((p) => p !== port);
            console.error(`Error on port ${portData.path}: ${err}`);
          });
        });
      } catch (error) {
        reject(error);
      }
    });
  };

  connect = async () => {
    try {
      if (this.autopilotPort) {
        console.log("Cleaning up existing serial port");
        this.cleanupSerialPort();
      }
      const ports = fs.existsSync("/tmp/ttySMT")
        ? [{ path: "/tmp/ttySMT" }]
        : await SerialPort.list();
      const port = await this.establishSerialLink(ports);
      return port;
    } catch (error) {
      if (error && error.message === "No autopilots found") {
        return null;
      } else {
        console.error(
          "Error connecting to autopilot:",
          error ? error.message : "Unknown error"
        );
        throw error;
      }
    }
  };

  handleConnect = async () => {
    try {
      console.log("Attempting to connect to autopilot");
      const port = await this.connect();
      console.log("searching");
      if (port) {
        console.log(`Found port ${port.path}`);
        this.autopilotPort = port;
        this.parameterProtocolManager = new ParameterProtocolManager(port);
        this.mavlinkFtpManager = new MAVLinkFTPManager(port);
        this.commandProtocolManager = new CommandProtocolManager(port);
        this.telemetryManager = new TelemetryManager(port, () => {
          this.cleanupSerialPort();
          process.send({ type: "autopilot-timeout" });
        });
        this.autopilotPort.on("error", (err) =>
          console.error("SerialPort error:", err)
        );

        console.log("reader set");
        process.send({ type: "autopilot-connected", portPath: port.path });
      } else {
        console.log("No autopilots found");
        process.send({ type: "no-autopilots-found" });
      }
    } catch (error) {
      console.error(error);
      process.send({ type: "connection-error", errorMessage: error.message });
    }
  };

  rebootAutopilot = () => {
    try {
      this.commandProtocolManager.rebootAutopilot();
    } catch (error) {
      process.send({ type: "reboot-error", errorMessage: error.message });
    }
  };

  getVersion = () => {
    try {
      const msg = new ardupilotmega.AutopilotVersionRequest();
      msg.targetSystem = 1;
      msg.targetComponent = 1;
      send(this.autopilotPort, msg, new MavLinkProtocolV2());
    } catch (error) {
      process.send({
        type: "autopilot-version-error",
        errorMessage: error.message,
      });
    }
  };

  downloadFiles = (files) => {
    try {
      console.log("AutoPilotHandler.js: downloadFiles", files);
      this.mavlinkFtpManager.downloadFiles(files);
    } catch (error) {
      process.send({ type: "ftp-error", errorMessage: error.message });
    }
  };

  uploadFiles = (files) => {
    try {
      console.log("AutoPilotHandler.js: uploadFiles", files);
      files = files.map((file) => {
        const { path, data } = file;
        return { path, buffer: Buffer.from(data.data) };
      });
      this.mavlinkFtpManager.uploadFiles(files);
    } catch (error) {
      process.send({ type: "ftp-error", errorMessage: error.message });
    }
  };

  removeFiles = (files) => {
    try {
      console.log("Autopilot handler remove files: ", files);
      this.mavlinkFtpManager.removeFiles(files);
    } catch (error) {
      process.send({ type: "ftp-error", errorMessage: error.message });
    }
  };

  listDirectory = (path) => {
    try {
      console.log("Autopilot handler: ", path);
      this.mavlinkFtpManager.listDirectory(path);
    } catch (error) {
      process.send({ type: "ftp-error", errorMessage: error.message });
    }
  };

  resetSessions = () => {
    try {
      console.log("Autopilot handler resetSessions");
      this.mavlinkFtpManager.resetSessions();
    } catch (error) {
      process.send({ type: "ftp-error", errorMessage: error.message });
    }
  };

  downloadParameters = () => {
    try {
      this.parameterProtocolManager.downloadParametersAll();
    } catch (error) {
      process.send({ type: "download-parameters-error", errorMessage: error });
    }
  };

  downloadParametersMavFtp = () => {
    try {
      this.mavlinkFtpManager.downloadParams();
    } catch (error) {
      process.send({ type: "download-parameters-mavftp-error", errorMessage: error });
    }
  };

  uploadParameters = (parameters) => {
    try {
      this.parameterProtocolManager.uploadParameters(parameters);
    } catch (error) {
      process.send({ type: "upload-parameters-error", errorMessage: error });
    }
  };

  setMode = (mode) => {
    try {
      this.commandProtocolManager.setMode(mode);
    } catch (error) {
      process.send({ type: "set-mode-error", errorMessage: error });
    }
  };

  manualControl = (axis, value) => {
    try {
      this.commandProtocolManager.manualControl(axis, value);
    } catch (error) {
      process.send({ type: "manual-control-error", errorMessage: error });
    }
  };

  arm() {
    try {
      this.commandProtocolManager.arm();
    } catch (error) {
      process.send({ type: "arm-error", errorMessage: error });
    }
  }

  disarm() {
    try {
      this.commandProtocolManager.disarm();
    } catch (error) {
      process.send({ type: "disarm-error", errorMessage: error });
    }
  }
}

export default AutopilotManager;
