import { common, send, MavLinkProtocolV2 } from "node-mavlink";
import {
  RESPONSE_TYPE,
  FTP_OPCODES,
  NAK_ERROR_CODES,
  NAK_ERROR_NAMES,
} from "./mappings.js";

class ListDirectoryTransaction {
  constructor(port, filesInDirectory) {
    this.port = port;
    this.filesInDirectory = filesInDirectory;
    this.resetState();
  }

  resetState() {
    this.isActive = false;
    this.remotePath = null;
    this.sessionId = null;
    this.sequenceNumber = 0;
    this.offset = 0;
  }

  start(sessionId, path) {
    console.log("================STARTING LIST DIRECTORY=============");
    this.isActive = true;
    this.remotePath = path;
    this.sessionId = sessionId;
    this.sendListDirectoryMessage();
  }

  advanceSequenceNumber() {
    this.sequenceNumber += 1;
    if (this.sequenceNumber > 255) {
      this.sequenceNumber = 0;
    }
  }

  sendListDirectoryMessage(isRetry) {
    if (!isRetry) {
      this.advanceSequenceNumber();
    } else {
      console.log("ListDirectoryTransaction:  RETRY TIMEOUT...");
    }
    console.log(
      "ListDirectory -- Initiating FTP Message for Remote Path:",
      this.remotePath
    );

    const msg = new common.FileTransferProtocol();
    msg.targetComponent = 1;
    msg.targetSystem = 1;
    const payload = Buffer.alloc(251);
    payload.writeUInt16LE(this.sequenceNumber, 0);
    // payload[2] = this.sessionId;
    payload[3] = FTP_OPCODES.LIST_DIRECTORY;
    payload[4] = this.remotePath.length;
    payload.writeUInt32LE(this.offset, 8);
    payload.write(this.remotePath, 12, "utf8");
    msg.payload = payload;
    send(this.port, msg, new MavLinkProtocolV2());
    this.retryTimeoutId = setTimeout(() => {
      this.sendListDirectoryMessage(true);
    }, 50);
  }

  sendCreateDirectoryMessage() {
    console.log(
      "CreateDirectory -- Initiating FTP Message for Remote Path:",
      this.remotePath
    );
    this.advanceSequenceNumber();
    const msg = new common.FileTransferProtocol();
    msg.targetComponent = 1;
    msg.targetSystem = 1;
    const payload = Buffer.alloc(251);
    payload.writeUInt16LE(this.sequenceNumber, 0);
    // payload[2] = this.sessionId;
    payload[3] = FTP_OPCODES.CREATE_DIRECTORY;
    payload[4] = this.remotePath.length;
    payload.write(this.remotePath, 12, "utf8");
    msg.payload = payload;
    send(this.port, msg, new MavLinkProtocolV2());
    console.log("CreateDirectory -- SENT CREATE DIRECTORY MESSAGE");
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
      clearTimeout(this.retryTimeoutId);
      // console.log("ListDirectoryTransaction:  onFtpResponse()...");
      const opCode = ftpPayload[3];
      const reqOpCode = ftpPayload[5];
      if (reqOpCode === FTP_OPCODES.LIST_DIRECTORY) {
        // console.log("REQUESTED OPCODE LIST_DIRECTORY");
        if (opCode === RESPONSE_TYPE.ACK) {
          // console.log("RECEIVED ACK");
          // Convert the byte array to a Buffer, then to a UTF-8 string
          const data = ftpPayload.slice(12);
          const resString = Buffer.from(data).toString("utf8");
          const fileNames = resString
            .split("\0")
            .map((item) => item.trim())
            .filter((item) => item.length > 0)
            .map((file) => {
              const name = file.split("\t")[0].slice(1);
              // console.log("NAME: ", name);
              return name;
            });
          this.filesInDirectory.push(...fileNames);
          this.offset += fileNames.length;
          this.sendListDirectoryMessage();
        } else if (opCode === RESPONSE_TYPE.NACK) {
          // console.log("RECEIVED NACK");
          const errorCode = ftpPayload.slice(12)[0];
          if (errorCode === NAK_ERROR_CODES.EOF) {
            // console.log(
            //   "===================COMPLETED DIRECTORY LISTING========================="
            // );
            this.sendFtpTerminateSessionMessage();
            this.resetState();
            return true;
          } else if (errorCode === NAK_ERROR_CODES.FileNotFound) {
            this.sendCreateDirectoryMessage();
          } else {
            // console.log("ERROR CODE:", errorCode);
            this.resetState();
            throw new Error(NAK_ERROR_NAMES[errorCode]);
          }
        }
      } else if (reqOpCode === FTP_OPCODES.CREATE_DIRECTORY) {
        // console.log("REQUESTED OPCODE CREATE_DIRECTORY");
        if (opCode === RESPONSE_TYPE.ACK) {
          // console.log("RECEIVED ACK");
          this.sendFtpTerminateSessionMessage();
          this.resetState();
          return true;
        }
      } else if (opCode === RESPONSE_TYPE.NACK) {
        // console.log("RECEIVED NACK");
        const errCode = ftpPayload.slice(12)[0];
        // console.log("ERROR CODE:", errCode);
        this.resetState();
        throw new Error(NAK_ERROR_NAMES[errCode]);
      }
    }

    return false;
  }
}

export default ListDirectoryTransaction;
