import DownloadFileTransaction from "./DownloadFileTransaction.js"; // Import the new transaction
import UploadFileTransaction from "./UploadFileTransaction.js";
import RemoveFileTransaction from "./RemoveFileTransaction.js";
import ListDirectoryTransaction from "./ListDirectoryTransaction.js";
import ResetSessionsTransaction from "./ResetSessionsTransaction.js";
import { unpackParamPck } from "./utils.js";
import { MavLinkPacketSplitter, MavLinkPacketParser, minimal, ardupilotmega, common } from "node-mavlink";

const REGISTRY = {
  ...minimal.REGISTRY,
  ...common.REGISTRY,
  ...ardupilotmega.REGISTRY,
};

export const MAVLINK_FTP_PARAM_FILE = "@PARAM/param.pck?withdefaults=1";

class MAVLinkFTPManager {
  constructor(port) {
    this.port = port;
    this.sessionId = 0;

    this.filesToDownload = [];
    this.downloadedFiles = [];
    this.downloadingParams = false;
    this.downloadFileHandler = new DownloadFileTransaction(
      port,
      this.downloadedFiles
    );

    this.filesToUpload = [];
    this.uploadFileHandler = new UploadFileTransaction(port);

    this.filesToRemove = [];
    this.removeFileHandler = new RemoveFileTransaction(port);

    this.filesInDirectory = [];
    this.listDirectoryHandler = new ListDirectoryTransaction(
      port,
      this.filesInDirectory
    );
    this.resetSessionsHandler = new ResetSessionsTransaction(port, this.sessionId);
    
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
        
        // Only handle FILE_TRANSFER_PROTOCOL messages
        if (msgId === common.FileTransferProtocol.MSG_ID) {
          const clazz = REGISTRY[msgId];
          if (clazz) {
            const data = packet.protocol.data(packet.payload, clazz);
            this.handleTransaction(data);
          }
        }
      } catch (error) {
        console.error("MAVLinkFTPManager: Error processing message:", error);
      }
    });

    reader.on("error", (error) => {
      console.error("MAVLinkFTPManager: Reader error:", error);
    });
  }

  downloadParams() {
    this.downloadingParams = true;
    this.downloadFileHandler.start(this.sessionId, MAVLINK_FTP_PARAM_FILE);
  }

  downloadFiles(files) {
    this.filesToDownload = files;
    this.downloadFileHandler.start(this.sessionId, this.filesToDownload.pop());
  }

  uploadFiles(files) {
    this.filesToUpload = files;
    this.uploadFileHandler.start(this.sessionId, this.filesToUpload.pop());
  }

  removeFiles(files) {
    this.filesToRemove = files;
    this.removeFileHandler.start(this.sessionId, this.filesToRemove.pop());
  }

  listDirectory(path) {
    this.listDirectoryHandler.start(this.sessionId, path);
  }

  resetSessions() {
    console.log("resetSessions");
    this.resetSessionsHandler.start();
  }

  resetManager() {
    this.filesToDownload = [];
    this.downloadedFiles.length = 0;
    this.downloadingParams = false;
    this.filesToUpload = [];
    this.filesToRemove = [];
    this.filesInDirectory.length = 0;
  }

  handleTransaction(data) {
    try {
      if (this.downloadFileHandler.onFtpResponse(data.payload)) {
        console.log("FINISHED HANDLING DOWNLOAD FILE FTP RESPONSE");
        if (this.downloadingParams) {
          const parameters = unpackParamPck(this.downloadedFiles[0]);
          process.send({
            type: "download-parameters-success",
            parameters,
          });
          this.downloadingParams = false;
        } else {
          this.sessionId++;
          if (this.filesToDownload.length > 0) {
            this.downloadFileHandler.start(
              this.sessionId,
              this.filesToDownload.pop()
            );
          } else {
            const files = this.downloadedFiles.map((content) => content.toString("utf-8"));
            process.send({
              type: "files-downloaded",
              files,
            });
          }
        }
        this.downloadedFiles.length = 0;
      } else if (this.uploadFileHandler.onFtpResponse(data.payload)) {
        console.log("FINISHED HANDLING UPLOAD FILE FTP RESPONSE");
        this.sessionId++;
        if (this.filesToUpload.length > 0) {
          this.uploadFileHandler.start(
            this.sessionId,
            this.filesToUpload.pop()
          );
        } else {
          console.log("SENDING FILES UPLOADED RESPONSE");
          process.send({ type: "files-uploaded" });
        }
      } else if (this.removeFileHandler.onFtpResponse(data.payload)) {
        console.log("FINISHED DELETING FILE");
        this.sessionId++;
        if (this.filesToRemove.length > 0) {
          this.removeFileHandler.start(
            this.sessionId,
            this.filesToRemove.pop()
          );
        } else {
          process.send({ type: "files-removed" });
        }
      } else if (this.listDirectoryHandler.onFtpResponse(data.payload)) {
        console.log("FINISHED HANDLING LIST DIRECTORY FTP RESPONSE...");
        this.sessionId++;
        process.send({
          type: "directory-listed",
          files: this.filesInDirectory,
        });
        this.filesInDirectory.length = 0;
      } else if (this.resetSessionsHandler.onFtpResponse(data.payload)) {
        console.log("FINISHED HANDLING RESET SESSIONS FTP RESPONSE");
        this.sessionId = 0;
        process.send({ type: "sessions-reset" });
      }
    } catch (error) {
      console.log("ERROR OCCURRED HANDLING FTP message!!!");
      console.log(error.message);
      if (this.downloadingParams) {
        process.send({
          type: "download-parameters-mavftp-error",
          errorMessage: error.message,
        });
      } else {
        process.send({ type: "ftp-error", errorMessage: error.message });
      }
      this.resetSessionsHandler.start();
      this.resetManager();
    }
  }
}

export default MAVLinkFTPManager;
