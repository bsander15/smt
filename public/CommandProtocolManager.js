import { common, send, MavLinkProtocolV2, MavLinkPacketSplitter, MavLinkPacketParser, minimal, ardupilotmega } from "node-mavlink";

const REGISTRY = {
  ...minimal.REGISTRY,
  ...common.REGISTRY,
  ...ardupilotmega.REGISTRY,
};

const MODES = {
  manual: 0,
}

class CommandProtocolManager {
  constructor(port) {
    this.port = port;
    this.confirmation = 0;
    this.timeoutId = null;
    this.retries = 0;
    this.arming = false;
    this.disarming = false;
    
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
        
        // Only handle COMMAND_ACK messages
        if (msgId === common.CommandAck.MSG_ID) {
          const clazz = REGISTRY[msgId];
          if (clazz) {
            const data = packet.protocol.data(packet.payload, clazz);
            this.handleAck(data);
          }
        }
      } catch (error) {
        console.error("CommandProtocolManager: Error processing message:", error);
      }
    });

    reader.on("error", (error) => {
      console.error("CommandProtocolManager: Reader error:", error);
    });
  }

  rebootAutopilot() {
    const msg = new common.CommandLong();
    msg.targetSystem = 1;
    msg.targetComponent = 1;
    msg.confirmation = 0;
    msg.command = common.MavCmd.PREFLIGHT_REBOOT_SHUTDOWN;
    msg._param1 = 1;
    console.log(msg)
    send(this.port, msg, new MavLinkProtocolV2());
    this.timeoutId = setTimeout(() => {
      if (this.retries < 2) {
        this.retries++;
        this.confirmation++;
        this.rebootAutopilot();
      } else {
        process.send({
          type: "reboot-error",
          errorMessage: "Failed to reboot autopilot",
        });
        this.retries = 0;
        this.confirmation = 0;
      }
    }, 1500);
  }

  setMode(mode) {
    const msg = new common.CommandLong();
    msg.targetSystem = 1;
    msg.targetComponent = 1;
    msg.confirmation = 0;
    msg.command = common.MavCmd.DO_SET_MODE;
    console.log("setMode", mode, MODES[mode]);
    // msg._param1 = common.MavMode.MANUAL_ARMED;
    msg._param1 = 1;
    msg._param2 = MODES[mode];
    console.log("msg", msg);
    send(this.port, msg, new MavLinkProtocolV2());
  }

  manualControl = (axis, value) => {
    const manualControlMsg = new common.ManualControl();
    manualControlMsg.target = 1;
    switch (axis) {
      case 'pitch':
        manualControlMsg.x = value;
        break;
      case 'roll':
        manualControlMsg.y = value;
        break;
      case 'yaw':
        manualControlMsg.r = value;
        break;
      case 'throttle':
        manualControlMsg.z = value;
        break;
      default:
        console.error("Invalid axis:", axis);
        return;
    }
    send(this.port, manualControlMsg, new MavLinkProtocolV2(255));
  }

  arm() {
    const msg = new common.CommandLong();
    msg.targetSystem = 1;
    msg.targetComponent = 1;
    msg.command = common.MavCmd.COMPONENT_ARM_DISARM;
    msg._param1 = 1;
    msg._param2 = 2989;
    this.arming = true;
    send(this.port, msg, new MavLinkProtocolV2(255));
  }

  disarm() {
    const msg = new common.CommandLong();
    msg.targetSystem = 1;
    msg.targetComponent = 1;
    msg.command = common.MavCmd.COMPONENT_ARM_DISARM;
    msg._param1 = 0;
    msg._param2 = 21196;
    this.disarming = true;
    send(this.port, msg, new MavLinkProtocolV2(255));
  }

  handleAck(ack) {
    try {
      console.log(ack);
      switch (ack.command) {
        case common.MavCmd.PREFLIGHT_REBOOT_SHUTDOWN:
          clearTimeout(this.timeoutId);
          this.retries = 0;
          process.send({ type: "rebooted" });
          break;
        case common.MavCmd.DO_SET_MODE:
          if (ack.result === 0) {
            process.send({ type: "mode-set" });
          } else {
            process.send({ type: "mode-set-error" });
          }
          break;
        case common.MavCmd.COMPONENT_ARM_DISARM:
          if (ack.result === 0) {
            if (this.arming) {
              this.arming = false;
              process.send({ type: "armed" });
            } else if (this.disarming) {
              this.disarming = false;
              process.send({ type: "disarmed" });
            }
          } else {
            if (this.arming) {
              this.arming = false;
              process.send({ type: "arm-error", errorMessage: "Failed to arm autopilot" });
            } else if (this.disarming) {
              this.disarming = false;
              process.send({ type: "disarm-error", errorMessage: "Failed to disarm autopilot" });
            }
          }
          break;
        default:
          break;
      }
    } catch (error) {
      console.log("arm-disarm-error", error);
    }
  }
}

export default CommandProtocolManager;
