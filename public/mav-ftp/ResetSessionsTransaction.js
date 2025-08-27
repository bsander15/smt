import { common, send, MavLinkProtocolV2 } from "node-mavlink";
import { RESPONSE_TYPE, FTP_OPCODES, NAK_ERROR_NAMES } from "./mappings.js";

class ResetSessionsTransaction {
  constructor(port, sessionId) {
    this.port = port;
    this.isActive = false;
    this.sessionId = sessionId;
  }

  start() {
    console.log("================STARTING RESET SESSIONS=============");
    this.isActive = true;
    this.sendResetSessionsMessage();
  }

  sendResetSessionsMessage() {
    const msg = new common.FileTransferProtocol();
    msg.targetComponent = 1;
    msg.targetSystem = 1;
    const payload = Buffer.alloc(251);
    payload.writeUInt16LE(0, 0);
    payload[2] = 255;
    payload[3] = FTP_OPCODES.RESET_SESSIONS;
    msg.payload = payload;
    
    send(this.port, msg, new MavLinkProtocolV2());
  }

  sendFtpTerminateSessionMessage() {
    const msg = new common.FileTransferProtocol();
    msg.targetComponent = 1;
    msg.targetSystem = 1;
    const payload = Buffer.alloc(251);
    payload.writeUInt16LE(0, 0);
    payload[2] = 255;
    payload[3] = FTP_OPCODES.TERMINATE_SESSION;
    msg.payload = payload;
    send(this.port, msg, new MavLinkProtocolV2());
  }

  onFtpResponse(ftpPayload) {
    if (this.isActive === true) {
      // console.log("ResetSessionsTransaction: onFtpResponse()...");
      const opCode = ftpPayload[3];
      const reqOpCode = ftpPayload[5];
      // console.log("OP CODE: ", opCode);
      // console.log("REQ OP CODE: ", reqOpCode);
      if (reqOpCode === FTP_OPCODES.RESET_SESSIONS) {
        // console.log("REQUESTED OPCODE RESET_SESSIONS");
        if (opCode === RESPONSE_TYPE.ACK) {
          // console.log("RECEIVED ACK");
          this.isActive = false;
          this.sendFtpTerminateSessionMessage();
          return true;
        }
      }
    }

    return false;
  }
}

export default ResetSessionsTransaction; 