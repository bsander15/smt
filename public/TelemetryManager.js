import {
  common,
  minimal,
  ardupilotmega,
  MavLinkPacketSplitter,
  MavLinkPacketParser,
} from "node-mavlink";

const BOARD_TYPES = {
  140: "CubeOrange",
  1063: "CubeOrangePlus",
};

const REGISTRY = {
  ...minimal.REGISTRY,
  ...common.REGISTRY,
  ...ardupilotmega.REGISTRY,
};

const MODES = {
  0: "MANUAL",
  5: "FBWA",
  6: "FBWB",
  10: "AUTO",
  11: "RTL",
  12: "LOITER",
  13: "TAKEOFF",
  15: "GUIDED",
};

const FIX_TYPES = {
  0: "NO_GPS",
  1: "NO_FIX",
  2: "2D_FIX",
  3: "3D_FIX",
};

class TelemetryManager {
  constructor(port, onTimeout = null) {
    this.port = port;
    this.timeoutRef = null;
    this.onTimeout = onTimeout;

    // Set up our own MAVLink reader
    this.setupReader();
  }

  setupReader() {
    const reader = this.port
      .pipe(new MavLinkPacketSplitter())
      .pipe(new MavLinkPacketParser());

    reader.on("data", (packet) => {
      try {
        const msgId = packet.header.msgid;
        const clazz = REGISTRY[msgId];

        if (clazz) {
          const data = packet.protocol.data(packet.payload, clazz);

          switch (msgId) {
            case minimal.Heartbeat.MSG_ID:
              this.handleHeartbeat(data);
              break;
            case common.Attitude.MSG_ID:
              this.handleAttitude(data);
              break;
            case common.GpsRawInt.MSG_ID:
              this.handleGpsRawInt(data);
              break;
            case common.VfrHud.MSG_ID:
              this.handleVfrHud(data);
              break;
            case common.SysStatus.MSG_ID:
              this.handleSysStatus(data);
              break;
            case ardupilotmega.EkfStatusReport.MSG_ID:
              this.handleEkfStatusReport(data);
              break;
            case common.Vibration.MSG_ID:
              this.handleVibration(data);
              break;
            case common.Tunnel.MSG_ID:
              this.handleTunnel(data);
              break;
            case common.AutopilotVersion.MSG_ID:
              this.handleAutopilotVersion(data);
              break;
            default:
              break;
          }
        }
      } catch (error) {
        console.error("TelemetryManager: Error processing message:", error);
      }
    });

    reader.on("error", (error) => {
      console.error("TelemetryManager: Reader error:", error);
    });
  }

  handleHeartbeat(data) {
    // Print base_mode bits for analysis
    if (data && data.baseMode !== undefined) {
      if (data.type === 1) {
        // Print custom mode as well
        if (data.customMode !== undefined) {
          // Look up the mode name and send it up
          const mode =
            MODES[data.customMode] || `UNKNOWN_MODE_${data.customMode}`;
          // console.log(`Current mode: ${mode}`);

          // Extract armed status from 7th bit of baseMode (0b10000000 = 128)
          const isArmed = (data.baseMode & 0b10000000) !== 0;

          // Send the current mode and armed status to the main process
          process.send({
            type: "heartbeat-data",
            data: {
              mode,
              isArmed,
            },
          });
        }
      }
    }
    clearTimeout(this.timeoutRef);
    this.timeoutRef = setTimeout(() => {
      console.log("Autopilot timeout");
      if (this.onTimeout) {
        this.onTimeout();
      } else {
        process.send({ type: "autopilot-timeout" });
      }
    }, 5000);
  }

  handleAttitude(data) {
    // Send attitude data (roll, pitch, yaw in radians) - convert BigInt values to numbers
    process.send({
      type: "attitude",
      data: {
        timeBootMs: Number(data.timeBootMs),
        roll: Number(data.roll), // Roll angle (rad)
        pitch: Number(data.pitch), // Pitch angle (rad)
        yaw: Number(data.yaw), // Yaw angle (rad)
        rollspeed: Number(data.rollspeed), // Roll angular speed (rad/s)
        pitchspeed: Number(data.pitchspeed), // Pitch angular speed (rad/s)
        yawspeed: Number(data.yawspeed), // Yaw angular speed (rad/s)
      },
    });
  }

  handleGpsRawInt(data) {
    // Send GPS data - convert BigInt values to numbers
    process.send({
      type: "gps-raw-int",
      data: {
        timeUsec: Number(data.timeUsec),
        fixType: FIX_TYPES[data.fixType],
        lat: Number(data.lat) / 10000000, // Latitude (degE7)
        lon: Number(data.lon) / 10000000, // Longitude (degE7)
        alt: Number(data.alt), // Altitude (mm)
        eph: data.eph, // GPS HDOP horizontal dilution of position
        epv: data.epv, // GPS VDOP vertical dilution of position
        vel: Number(data.vel), // GPS ground speed (cm/s)
        cog: Number(data.cog), // Course over ground (cdeg)
        satellitesVisible: data.satellitesVisible,
        altEllipsoid: Number(data.altEllipsoid), // Altitude above ellipsoid (mm)
        hAcc: Number(data.hAcc), // Position uncertainty (mm)
        vAcc: Number(data.vAcc), // Altitude uncertainty (mm)
        velAcc: Number(data.velAcc), // Speed uncertainty (mm/s)
        hdgAcc: Number(data.hdgAcc), // Heading/track uncertainty (cdeg)
        yaw: Number(data.yaw), // Yaw in earth frame from north (cdeg)
      },
    });
  }

  handleVfrHud(data) {
    // Send VFR HUD data (flight display information) - convert BigInt values to numbers
    process.send({
      type: "vfr-hud",
      data: {
        airspeed: Number(data.airspeed), // Current airspeed in m/s
        groundspeed: Number(data.groundspeed), // Current ground speed in m/s
        heading: Number(data.heading), // Current heading in degrees [0-360]
        throttle: Number(data.throttle), // Current throttle setting in %
        alt: Number(data.alt), // Current altitude (MSL), in meters
        climb: Number(data.climb), // Current climb rate in m/s
      },
    });
  }

  handleSysStatus(data) {
    process.send({
      type: "sys-status",
      data: {
        voltageBattery: Number(data.voltageBattery), // Battery voltage in millivolts
      },
    });
  }

  handleEkfStatusReport(data) {
    process.send({
      type: "ekf-status-report",
      data: {
        velocityVariance: Number(data.velocityVariance),
        horizontalPositionVariance: Number(data.posHorizVariance),
        verticalPositionVariance: Number(data.posVertVariance),
        compassVariance: Number(data.compassVariance),
      },
    });
  }

  handleVibration(data) {
    process.send({
      type: "vibration",
      data: {
        x: Number(data.vibrationX),
        y: Number(data.vibrationY),
        z: Number(data.vibrationZ),
      },
    });
  }

  handleTunnel(data) {
    // Only handle tunnel messages intended for us (system 255, component 0 is ground station)
    try {
      console.log("Tunnel message", data);
      const payloadBuffer = Buffer.from(data.payload);

      if (payloadBuffer.length < 36) {
        console.error(
          "Tunnel message payload too short:",
          payloadBuffer.length
        );
        return;
      }
      console.log("Tunnel message payload:", payloadBuffer.toString("utf8"));

      if (data.payloadType === 700) {
        //module version

        let module = payloadBuffer.toString("utf8", 0, 16).replace(/\0/g, "");
        
        // Try old format first (version at bytes 16-32)
        let version = payloadBuffer.toString("utf8", 16, 32).replace(/\0/g, "");
        let hash = payloadBuffer.toString("hex", 32, 36);
        
        // If version is empty/null, try new format (version at bytes 32-48)
        if (!version || version.length === 0) {
          version = payloadBuffer.toString("utf8", 32, 48).replace(/\0/g, "");
          hash = payloadBuffer.toString("hex", 64, 68);
        }

        console.log("Tunnel message module version", { module, version, hash });

        if (module.toLowerCase().includes("ardupilot")) {
          module = "RfArdupilot";
        } else if (module.toLowerCase().includes("vms")) {
          module = "VmsController";
        } else if (module.toLowerCase().includes("power")) {
          module = "PowerController";
        } else if (module.toLowerCase().includes("air")) {
          module = "AirDataModule";
        } else {
          module = "Unknown";
        }

        process.send({
          type: "module-version",
          data: { module, version, hash },
        });
      }
    } catch (error) {
      console.error("Error decoding Tunnel message:", error);
    }
  }

  handleAutopilotVersion(data) {
    // AutopilotVersion is a response to our request, handle it
    try {
      const uidBytesArr = data.uid2;
      const uid = uidBytesArr
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");

      const firmwareHashBytesArr = data.flightCustomVersion;
      const firmwareHash = firmwareHashBytesArr
        .map((byte) => String.fromCharCode(byte))
        .join("");

      const boardVersionUint32 = data.boardVersion;
      const boardType = BOARD_TYPES[boardVersionUint32 >> 16];
      console.log("AutopilotVersion", { uid, firmwareHash, boardType });
      process.send({
        type: "autopilot-version",
        data: { uid, firmwareHash, boardType },
      });
    } catch (error) {
      console.error("Error parsing autopilot version:", error);
      process.send({
        type: "autopilot-version-error",
        errorMessage: error.message,
      });
    }
  }

  cleanup() {
    if (this.timeoutRef) {
      clearTimeout(this.timeoutRef);
      this.timeoutRef = null;
    }
  }
}

export default TelemetryManager;
