import { common, send, MavLinkProtocolV2 } from "node-mavlink";
import {
  RESPONSE_TYPE,
  NAK_ERROR_CODES,
  NAK_ERROR_NAMES,
  FTP_OPCODES,
} from "./mappings.js";

const UPLOAD_STATE = {
  IDLE: 0,
  CREATE_REMOTE_FILE: 1,
  UPLOAD_FILE_CHUNKS: 2,
  TERMINATING_SESSION: 3,
  ERROR: 4,
};

class UploadFileTransaction {
  constructor(port) {
    this.port = port;
    this.resetState();
  }

  resetState() {
    this.isActive = false;
    this.uploadState = UPLOAD_STATE.IDLE;
    this.remotePath = null;
    this.sessionId = null;
    this.sequenceNumber = 0;
    this.bufferToSend = null;
    this.totalBytesToSend = 0;
    this.bytesSentSoFar = 0;
    this.lastChunkSizeSent = 0;
    this.retryTimeoutId = null;
  }

  start(sessionId, file) {
    console.log("==================STARTING UPOAD FILE================");
    this.sessionId = sessionId;
    this.remotePath = file.path;
    this.isActive = true;
    this.uploadState = UPLOAD_STATE.CREATE_REMOTE_FILE;
    this.bufferToSend = file.buffer;
    this.totalBytesToSend = file.buffer.length;
    this.sendCreateFileMessage();
  }

  sendCreateFileMessage() {
    console.log(
      "UploadFile -- Initiating FTP Message for Remote Path:",
      this.remotePath
    );

    const msg = new common.FileTransferProtocol();
    msg.targetComponent = 1;
    msg.targetSystem = 1;
    const payload = Buffer.alloc(251);
    payload.writeUInt16LE(this.sequenceNumber, 0);
    // payload[2] = this.sessionId;
    payload[3] = FTP_OPCODES.CREATE_FILE;
    payload[4] = this.remotePath.length;
    payload.writeUInt32LE(this.offset, 8);
    payload.write(this.remotePath, 12, "utf8");
    msg.payload = payload;
    send(this.port, msg, new MavLinkProtocolV2());
    this.retryTimeoutId = setTimeout(() => {
      this.sendCreateFileMessage();
    }, 50);
  }

  advanceSequenceNumber() {
    this.sequenceNumber += 1;
    if (this.sequenceNumber > 255) {
      this.sequenceNumber = 0;
    }
  }

  sendFtpWriteFileMsg(chunkToSend, chunkOffset, isRetry) {
    if (!isRetry) {
      this.advanceSequenceNumber();
    } else {
      console.log("RETRYING CHUNK...");
    }
    // update state
    this.lastChunkSizeSent = chunkToSend.length;

    const msg = new common.FileTransferProtocol();
    msg.targetComponent = 1;
    msg.targetSystem = 1;
    const payload = Buffer.alloc(251);
    payload.writeUInt16LE(this.sequenceNumber, 0);
    // payload[2] = this.sessionId;
    payload[3] = FTP_OPCODES.WRITE_FILE;
    console.log("Total buffer Length: ", this.bufferToSend.length);
    const contentSize = chunkToSend.length;
    console.log("Content Size: ", contentSize);
    console.log("Content Offset: ", chunkOffset);
    payload[4] = contentSize;
    payload.writeUInt32LE(chunkOffset, 8);
    chunkToSend.copy(payload, 12, 0, contentSize);
    msg.payload = payload;
    send(this.port, msg, new MavLinkProtocolV2());
    this.retryTimeoutId = setTimeout(() => {
      this.sendFtpWriteFileMsg(chunkToSend, chunkOffset, true);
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
      // console.log("UploadFile:  onFtpResponse()...");
      clearTimeout(this.retryTimeoutId);
      const opCode = ftpPayload[3];
      const payloadSize = ftpPayload[4];
      const reqOpCode = ftpPayload[5];
      const payload = ftpPayload.slice(12);

      if (opCode === RESPONSE_TYPE.NACK) {
        // console.log("RECEIVED NACK");
        this.resetState();
        const nackErrCode = payload[0];
        throw new Error(NAK_ERROR_NAMES[nackErrCode]);
      } else if (opCode === RESPONSE_TYPE.ACK) {
        if (
          this.uploadState === UPLOAD_STATE.CREATE_REMOTE_FILE &&
          reqOpCode === FTP_OPCODES.CREATE_FILE
        ) {
          // console.log("REQUESTED OPCODE: CREATE FILE...");

          // console.log("UPLOAD FILE -- RECEIVED ACK");
          if (payloadSize === 0) {
            // console.log(
            //   "REMOTE FILE ",
            //   this.remotePath + " CREATED SUCCESSFULLY."
            // );
            this.uploadState = UPLOAD_STATE.UPLOAD_FILE_CHUNKS;

            // grab the first chunk to send
            const num_bytes_to_send = Math.min(this.bufferToSend.length, 239);
            const chunk_to_send = Buffer.from(
              this.bufferToSend.slice(0, num_bytes_to_send)
            );
            this.sendFtpWriteFileMsg(chunk_to_send, 0);
          } else {
            // console.log("UNEXPECTED PAYLOAD SIZE FOR ACK:", payloadSize);
            this.resetState();
            const nackErrCode = payload[0];
            throw new Error(NAK_ERROR_CODES[nackErrCode]);
          }
        } else if (
          this.uploadState === UPLOAD_STATE.UPLOAD_FILE_CHUNKS &&
          reqOpCode === FTP_OPCODES.WRITE_FILE
        ) {
          // console.log("REQUESTED OPCODE: WRITE FILE...");

          if (payloadSize === 0) {
            this.bytesSentSoFar += this.lastChunkSizeSent;
            // console.log("VERIFIED ACK PAYLOAD SIZE IS 0...");
            if (this.bytesSentSoFar === this.totalBytesToSend) {
              // console.log("LAST CHUNK ACK'ED --> Closing Session.");
              this.uploadState = UPLOAD_STATE.TERMINATING_SESSION;
              this.sendFtpTerminateSessionMessage();
              this.resetState();
              return true;
            } else {
              const num_bytes_remaining =
                this.totalBytesToSend - this.bytesSentSoFar;
              const num_bytes_to_send = Math.min(num_bytes_remaining, 239);
              const chunk_to_send = Buffer.from(
                this.bufferToSend.slice(
                  this.bytesSentSoFar,
                  this.bytesSentSoFar + num_bytes_to_send
                )
              );
              // console.log("Num bytes remaining", num_bytes_remaining);
              // console.log("Num bytes to send", num_bytes_to_send);
              // console.log("Num bytes sent so far", this.bytesSentSoFar);
              this.sendFtpWriteFileMsg(chunk_to_send, this.bytesSentSoFar);
            }
          } else {
            // console.log("UNEXPECTED PAYLOAD SIZE FOR ACK:", payloadSize);
            const nackErrCode = payload[0];
            throw new Error(NAK_ERROR_CODES[nackErrCode]);
          }
        }
      }
    }

    return false;
  }
}

export default UploadFileTransaction;
