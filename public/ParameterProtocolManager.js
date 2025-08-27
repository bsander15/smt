import { common, send, MavLinkProtocolV2, MavLinkPacketSplitter, MavLinkPacketParser, minimal, ardupilotmega } from "node-mavlink";

const REGISTRY = {
  ...minimal.REGISTRY,
  ...common.REGISTRY,
  ...ardupilotmega.REGISTRY,
};

const MAV_PARAM_TYPES = {
  MAV_PARAM_TYPE_UINT8: 1, // 8-bit unsigned integer
  MAV_PARAM_TYPE_INT8: 2, // 8-bit signed integer
  MAV_PARAM_TYPE_UINT16: 3, // 16-bit unsigned integer
  MAV_PARAM_TYPE_INT16: 4, // 16-bit signed integer
  MAV_PARAM_TYPE_UINT32: 5, // 32-bit unsigned integer
  MAV_PARAM_TYPE_INT32: 6, // 32-bit signed integer
  MAV_PARAM_TYPE_UINT64: 7, // 64-bit unsigned integer
  MAV_PARAM_TYPE_INT64: 8, // 64-bit signed integer
  MAV_PARAM_TYPE_REAL32: 9, // 32-bit floating-point
  MAV_PARAM_TYPE_REAL64: 10, // 64-bit floating-point
};

export const MAV_PARAM_TYPE_NAMES = {
  1: "MAV_PARAM_TYPE_UINT8",
  2: "MAV_PARAM_TYPE_INT8",
  3: "MAV_PARAM_TYPE_UINT16",
  4: "MAV_PARAM_TYPE_INT16",
  5: "MAV_PARAM_TYPE_UINT32",
  6: "MAV_PARAM_TYPE_INT32",
  7: "MAV_PARAM_TYPE_UINT64",
  8: "MAV_PARAM_TYPE_INT64",
  9: "MAV_PARAM_TYPE_REAL32",
  10: "MAV_PARAM_TYPE_REAL64",
};
  

const SESSION_TYPES = {
  DOWNLOAD_ALL: "download_all",
  DOWNLOAD_IND: "download_ind",
  UPLOAD: "upload",
};

export default class ParameterProtocolManager {
  constructor(autopilotPort) {
    this.autopilotPort = autopilotPort;
    this.timeoutref = null;
    this.retries = 0;
    this.parameters = [];
    this.parameterToWriteIdx = 0;
    this.numParametersOnboard = 0;
    this.sessionType = null;
    this.failedToWrite = [];
    
    // Set up our own MAVLink reader
    this.setupReader();
  }

  setupReader() {
    const reader = this.autopilotPort
      .pipe(new MavLinkPacketSplitter())
      .pipe(new MavLinkPacketParser());

    reader.on("data", (packet) => {
      try {
        const msgId = packet.header.msgid;
        
        // Only handle PARAM_VALUE messages
        if (msgId === common.ParamValue.MSG_ID) {
          const clazz = REGISTRY[msgId];
          if (clazz) {
            const data = packet.protocol.data(packet.payload, clazz);
            this.handleTransaction(data);
          }
        }
      } catch (error) {
        console.error("ParameterProtocolManager: Error processing message:", error);
      }
    });

    reader.on("error", (error) => {
      console.error("ParameterProtocolManager: Reader error:", error);
    });
  }

  readParameters(paramRequestListMsg) {
    send(this.autopilotPort, paramRequestListMsg, new MavLinkProtocolV2());
    this.timeoutref = setTimeout(() => {
      if (this.retries <= 5) {
        this.retries++;
        this.readParameters(paramRequestListMsg);
      } else {
        process.send({
          type: "no-parameters-onboard",
        });
        this.sessionType = null;
        this.timeoutref = null;
        this.retries = 0;
      }
    }, 1500);
  }

  readParameter(paramRequestReadMsg) {
    send(this.autopilotPort, paramRequestReadMsg, new MavLinkProtocolV2());
    this.timeoutref = setTimeout(() => {
      if (this.retries <= 5) {
        this.retries++;
        this.readParameter(paramRequestReadMsg);
      } else {
        process.send({
          type: "download-parameters-error",
          errorMessage: "Failed to read parameter",
        });
        this.sessionType = null;
        this.timeoutref = null;
        this.retries = 0;
        this.parameters = [];
        this.numParametersOnboard = 0;
      }
    }, 1500);
  }

  writeParameter(parameter) {
    const paramSetMsg = new common.ParamSet();
    paramSetMsg.targetSystem = 1;
    paramSetMsg.targetComponent = 1;
    paramSetMsg.paramId = parameter.name;
    paramSetMsg.paramValue = parameter.value;
    paramSetMsg.paramType = MAV_PARAM_TYPES[parameter.type] || parameter.type;
    send(this.autopilotPort, paramSetMsg, new MavLinkProtocolV2());
    this.timeoutref = setTimeout(() => {
      if (this.retries < 2) {
        this.retries++;
        this.writeParameter(parameter);
      } else {
        // console.log(parameter)
        // process.send({
        //   type: "upload-parameters-error",
        //   errorMessage: "Failed to write parameter",
        // });
        // this.timeoutref = null;
        // this.retries = 0;
        // this.parameters = [];
        // this.parameterToWrite = {};
        console.log(`Failed to write parameter: ${parameter.name}`);
        this.failedToWrite.push(parameter);
        this.handleTransaction({ ...parameter, paramId: parameter.name }); // Proceed with upload, inject paramId to mimic structure received from autopilot
      }
    }, 1500);
  }

  downloadParametersAll() {
    this.sessionType = SESSION_TYPES.DOWNLOAD_ALL;
    const paramRequestListMsg = new common.ParamRequestList();
    paramRequestListMsg.targetSystem = 1;
    paramRequestListMsg.targetComponent = 1;
    this.readParameters(paramRequestListMsg);
  }

  donwloadParametersInd() {
    this.sessionType = SESSION_TYPES.DOWNLOAD_IND;
    const paramRequestReadMsg = new common.ParamRequestRead();
    paramRequestReadMsg.targetSystem = 1;
    paramRequestReadMsg.targetComponent = 1;
    paramRequestReadMsg.paramIndex = this.parameters.length;
    this.readParameter(paramRequestReadMsg);
  }

  uploadParameters(parameters) {
    this.sessionType = SESSION_TYPES.UPLOAD;
    this.parameters = parameters;
    // this.parameterToWrite = this.parameters.shift();
    // this.writeParameter(this.parameterToWrite);
    this.writeParameter(this.parameters[this.parameterToWriteIdx]);
  }

  handleTransaction(parameter) {
    try {
      switch (this.sessionType) {
        case SESSION_TYPES.DOWNLOAD_ALL:
          clearTimeout(this.timeoutref);
          this.numParametersOnboard = parameter.paramCount;
          this.parameters.push({
            name: parameter.paramId,
            value: `${parameter.paramValue}`,
            type: MAV_PARAM_TYPE_NAMES[parameter.paramType],
          });
          this.timeoutref = setTimeout(() => {
            if (this.parameters.length < this.numParametersOnboard) {
              this.donwloadParametersInd();
            } else {
              process.send({
                type: "download-parameters-success",
                parameters: this.parameters,
              });
              this.parameters = [];
              this.numParametersOnboard = 0;
              this.sessionType = null;
              this.timeoutref = null;
              this.retries = 0;
            }
          }, 1500);
          break;
        case SESSION_TYPES.DOWNLOAD_IND:
          clearTimeout(this.timeoutref);
          this.timeoutref = null;
          this.retries = 0;
          this.parameters.push({
            name: parameter.paramId,
            value: parameter.paramValue,
            type: MAV_PARAM_TYPE_NAMES[parameter.paramType],
          });
          if (this.parameters.length < this.numParametersOnboard) {
            this.donwloadParametersInd();
          } else {
            process.send({
              type: "download-parameters-success",
              parameters: this.parameters,
            });
            this.parameters = [];
            this.numParametersOnboard = 0;
            this.sessionType = null;
          }
          break;
        case SESSION_TYPES.UPLOAD:
          console.log(
            `Param to write: ${this.parameters[this.parameterToWriteIdx].name} | Param set: ${parameter}`
          );
          if (this.parameters[this.parameterToWriteIdx].name === parameter.paramId) {
            clearTimeout(this.timeoutref);
            this.timeoutref = null;
            this.retries = 0;
            this.parameterToWriteIdx++;
            process.send({
              type: "upload-parameters-progress",
              progress: this.parameterToWriteIdx / this.parameters.length,
              currentParameter: this.parameters[this.parameterToWriteIdx],
            });
            if (this.parameterToWriteIdx < this.parameters.length) {
              // this.parameterToWrite = this.parameters.shift();
              // this.writeParameter(this.parameterToWrite);
              this.writeParameter(this.parameters[this.parameterToWriteIdx]);
            } else {
              console.log("Parameter upload complete")
              process.send({
                type: "upload-parameters-success",
                failedToWrite: this.failedToWrite,
              });
              this.parameters = [];
              // this.parameterToWrite = {};
              this.parameterToWriteIdx = 0;
              this.sessionType = null;
              this.failedToWrite = [];
            }
          }
          break;
        default:
          break;
      }
    } catch (error) {
      process.send({
        type:
          this.sessionType === SESSION_TYPES.DOWNLOAD_ALL
            ? "download-parameters-error"
            : "upload-parameters-error",
        errorMessage: error.message,
      });
    }
  }
}
