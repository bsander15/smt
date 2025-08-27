// DownloadFileTransaction.js

import { common, send, MavLinkProtocolV2 } from "node-mavlink";
import {
  RESPONSE_TYPE,
  NAK_ERROR_CODES,
  NAK_ERROR_NAMES,
  FTP_OPCODES,
} from "./mappings.js";

const DOWNLOAD_STATE = {
  IDLE: 0,
  OPEN_REMOTE_FILE: 1,
  DOWNLOAD_FILE_CHUNKS: 2,
  TERMINATING_SESSION: 3,
  ERROR: 4,
};

class DownloadFileTransaction {
  constructor(port, downloadedFiles) {
    this.port = port;
    this.downloadedFiles = downloadedFiles;
    this.resetState();
  }

  resetState() {
    this.isActive = false;
    this.downloadState = DOWNLOAD_STATE.IDLE;
    this.data = Buffer.from([]);
    this.filePath = "";
    this.sessionId = null;
    this.sequenceNumber = 0;
    this.bytesReceivedSoFar = 0;
    this.retryTimeoutId = null;
  }

  start(sessionId, filePath) {
    console.log("==================STARTING DOWNLOAD FILE================");
    // console.log("Session ID: ", sessionId);
    this.sessionId = sessionId;
    this.filePath = filePath;
    this.isActive = true;
    this.downloadState = DOWNLOAD_STATE.OPEN_REMOTE_FILE;
    this.bytesReceivedSoFar = 0;
    this.data = Buffer.from([]);
    this.sendOpenFileROMessage();
  }

  sendOpenFileROMessage() {
    console.log(
      "DownloadFile -- Initiating FTP Message for Remote Path:",
      this.filePath
    );

    const msg = new common.FileTransferProtocol();
    msg.targetComponent = 1;
    msg.targetSystem = 1;
    const payload = Buffer.alloc(251);
    payload.writeUInt16LE(this.sequenceNumber, 0);
    // payload[2] = this.sessionId;
    payload[3] = FTP_OPCODES.OPEN_FILE_RO;
    const pathLength = Buffer.byteLength(this.filePath, "utf8");
    payload[4] = pathLength;
    payload.write(this.filePath, 12, "utf8");
    msg.payload = payload;
    // console.log("Msg: ", msg);
    send(this.port, msg, new MavLinkProtocolV2());

    this.retryTimeoutId = setTimeout(() => {
      this.sendOpenFileROMessage();
    }, 500);
  }

  advanceSequenceNumber() {
    this.sequenceNumber = (this.sequenceNumber + 1) % 256;
  }

  sendFtpReadFileMsg(offset, isRetry = false) {
    if (!isRetry) {
      this.advanceSequenceNumber();
    } else {
      console.log("RETRYING READ_FILE CHUNK...");
    }

    const msg = new common.FileTransferProtocol();
    msg.targetComponent = 1;
    msg.targetSystem = 1;
    const payload = Buffer.alloc(251);
    payload.writeUInt16LE(this.sequenceNumber, 0);
    // payload[2] = this.sessionId;
    payload[3] = FTP_OPCODES.READ_FILE;
    payload[4] = 239; // max data length
    payload.writeUInt32LE(offset, 8); // offset to read from
    msg.payload = payload;

    send(this.port, msg, new MavLinkProtocolV2());

    this.retryTimeoutId = setTimeout(() => {
      this.sendFtpReadFileMsg(offset, true);
    }, 500);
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
      // console.log("DownloadFile: onFtpResponse()...");
      clearTimeout(this.retryTimeoutId);
      const sessionId = ftpPayload[2];
      // console.log("Session ID from Cube: ", sessionId);
      const opCode = ftpPayload[3];
      const reqOpCode = ftpPayload[5];
      // console.log("Op Code: ", opCode);
      // console.log("Req Op Code: ", reqOpCode);
      const payload = ftpPayload.slice(12);
      // console.log("Payload: ", payload);
      if (opCode === RESPONSE_TYPE.NACK) {
        // console.log("RECEIVED NACK");
        const nackErrCode = payload[0];
        if (nackErrCode === NAK_ERROR_CODES.EOF) {
          // console.log("LAST CHUNK RECEIVED --> Closing Session.");
          this.downloadState = DOWNLOAD_STATE.TERMINATING_SESSION;
          this.downloadedFiles.push(this.data);
          this.sendFtpTerminateSessionMessage();
          this.resetState();
          return true;
        } else {
          this.resetState();
          throw new Error(NAK_ERROR_NAMES[nackErrCode]);
        }
      } else if (opCode === RESPONSE_TYPE.ACK) {
        // console.log("Download State: ", this.downloadState);
        // console.log("Req Op Code: ", reqOpCode);
        if (
          this.downloadState === DOWNLOAD_STATE.OPEN_REMOTE_FILE &&
          reqOpCode === FTP_OPCODES.OPEN_FILE_RO
        ) {
          // console.log("ACK for OPEN_FILE_RO received");
          // console.log("File Size: ", Buffer.from(payload).readUInt32LE(0));
          this.sessionId = sessionId;
          this.downloadState = DOWNLOAD_STATE.DOWNLOAD_FILE_CHUNKS;
          this.sendFtpReadFileMsg(this.bytesReceivedSoFar);
        } else if (
          this.downloadState === DOWNLOAD_STATE.DOWNLOAD_FILE_CHUNKS &&
          reqOpCode === FTP_OPCODES.READ_FILE
        ) {
          // console.log("ACK for READ_FILE received");
          const incomingDataLength = ftpPayload[4];
          const incomingData = Buffer.from(payload.slice(0, incomingDataLength));
          this.bytesReceivedSoFar += incomingDataLength;
          const totalLength = this.data.length + incomingData.length;
          this.data = Buffer.concat([this.data, incomingData], totalLength)

          // Request next chunk
          this.sendFtpReadFileMsg(this.bytesReceivedSoFar);
        }
      }
    }

    return false;
  }
}

export default DownloadFileTransaction;
