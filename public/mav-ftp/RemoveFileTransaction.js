import { common, send, MavLinkProtocolV2 } from "node-mavlink";
import { RESPONSE_TYPE, FTP_OPCODES, NAK_ERROR_NAMES } from "./mappings.js";

class RemoveFileTransaction {
  constructor(port) {
    this.port = port;
    this.resetState();
  }

  resetState() {
    this.isActive = false;
    this.sessionId = null;
    this.remotePath = null;
    this.sequenceNumber = 0;
    this.retryTimeoutId = null;
  }

  start(sessionId, path) {
    this.isActive = true;
    // console.log("RemoveFileTransaction:  start()...", sessionId, path);
    this.remotePath = path;
    this.sessionId = sessionId;
    this.sendFTPRemoveFileMsg();
  }

  advanceSequenceNumber() {
    this.sequenceNumber += 1;
    if (this.sequenceNumber > 255) {
      this.sequenceNumber = 0;
    }
  }

  sendFTPRemoveFileMsg() {
    const msg = new common.FileTransferProtocol();
    msg.targetComponent = 1;
    msg.targetSystem = 1;
    const payload = Buffer.alloc(251);
    // payload[2] = this.sessionId;
    payload[3] = FTP_OPCODES.REMOVE_FILE;
    payload[4] = this.remotePath.length;
    payload.write(this.remotePath, 12, "utf8");
    msg.payload = payload;
    send(this.port, msg, new MavLinkProtocolV2());
    this.retryTimeoutId = setTimeout(() => {
      // console.log("RemoveFileTransaction:  RETRY TIMEOUT...");
      this.sendFTPRemoveFileMsg();
    }, 50);
  }

  sendFtpTerminateSessionMessage() {
    this.advanceSequenceNumber();
    const msg = new common.FileTransferProtocol();
    msg.targetComponent = 1;
    msg.targetSystem = 1;
    const payload = Buffer.alloc(251);
    payload.writeUInt16LE(this.sequenceNumber, 0);
    // payload[2] = this.sessionId;
    payload[3] = FTP_OPCODES.TERMINATE_SESSION;
    msg.payload = payload;
    send(this.port, msg, new MavLinkProtocolV2());
  }

  onFtpResponse(ftpPayload) {
    if (this.isActive === true) {
      // console.log("RemoveFileTransaction:  onFtpResponse()...");
      clearTimeout(this.retryTimeoutId);
      const opCode = ftpPayload[3];
      const reqOpCode = ftpPayload[5];

      if (reqOpCode === FTP_OPCODES.REMOVE_FILE) {
        // console.log("REQUESTED OPCODE REMOVE_FILE");
        if (opCode === RESPONSE_TYPE.NACK) {
          // console.log("RECEIVED NACK");
          const errorCode = ftpPayload.slice(12)[0];
          this.resetState();
          throw new Error(NAK_ERROR_NAMES[errorCode]);
        } else if (opCode === RESPONSE_TYPE.ACK) {
          // console.log("RECEIVED ACK");
          this.sendFtpTerminateSessionMessage();
          this.resetState();
          return true;
        }
      }
    }

    return false;
  }
}

export default RemoveFileTransaction;
