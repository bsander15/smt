export const createMockPacket = (msgId, data = {}) => {
  return {
    header: {
      msgid: msgId,
      sysid: 1,
      compid: 1,
      seq: 0
    },
    payload: Buffer.from([]),
    protocol: {
      data: (payload, clazz) => data
    }
  };
};

// Mock MAVLink message IDs
export const MSG_IDS = {
  HEARTBEAT: 0,
  PARAM_VALUE: 22,
  COMMAND_ACK: 77,
  FILE_TRANSFER_PROTOCOL: 110,
  ATTITUDE: 30,
  GPS_RAW_INT: 24,
  VFR_HUD: 74,
  SYS_STATUS: 1,
  EKF_STATUS_REPORT: 193,
  VIBRATION: 241,
  TUNNEL: 385,
  AUTOPILOT_VERSION: 148
};

// Mock MAVLink commands
export const MAV_CMD = {
  PREFLIGHT_REBOOT_SHUTDOWN: 246,
  DO_SET_MODE: 176,
  COMPONENT_ARM_DISARM: 400
};

// Mock message classes
export const minimal = {
  Heartbeat: {
    MSG_ID: MSG_IDS.HEARTBEAT
  },
  REGISTRY: {
    [MSG_IDS.HEARTBEAT]: {
      MSG_ID: MSG_IDS.HEARTBEAT
    }
  }
};

export const common = {
  ParamValue: {
    MSG_ID: MSG_IDS.PARAM_VALUE
  },
  ParamRequestList: class {
    constructor() {
      this.targetSystem = 0;
      this.targetComponent = 0;
    }
  },
  ParamRequestRead: class {
    constructor() {
      this.targetSystem = 0;
      this.targetComponent = 0;
      this.paramIndex = 0;
    }
  },
  ParamSet: class {
    constructor() {
      this.targetSystem = 0;
      this.targetComponent = 0;
      this.paramId = '';
      this.paramValue = 0;
      this.paramType = 0;
    }
  },
  CommandAck: {
    MSG_ID: MSG_IDS.COMMAND_ACK
  },
  CommandLong: class {
    constructor() {
      this.targetSystem = 0;
      this.targetComponent = 0;
      this.command = 0;
      this.confirmation = 0;
      this._param1 = 0;
      this._param2 = 0;
    }
  },
  FileTransferProtocol: {
    MSG_ID: MSG_IDS.FILE_TRANSFER_PROTOCOL
  },
  ManualControl: class {
    constructor() {
      this.target = 0;
      this.x = 0;
      this.y = 0;
      this.z = 0;
      this.r = 0;
    }
  },
  Attitude: {
    MSG_ID: MSG_IDS.ATTITUDE
  },
  GpsRawInt: {
    MSG_ID: MSG_IDS.GPS_RAW_INT
  },
  VfrHud: {
    MSG_ID: MSG_IDS.VFR_HUD
  },
  SysStatus: {
    MSG_ID: MSG_IDS.SYS_STATUS
  },
  Vibration: {
    MSG_ID: MSG_IDS.VIBRATION
  },
  Tunnel: {
    MSG_ID: MSG_IDS.TUNNEL
  },
  AutopilotVersion: {
    MSG_ID: MSG_IDS.AUTOPILOT_VERSION
  },
  MavCmd: MAV_CMD,
  REGISTRY: {
    [MSG_IDS.PARAM_VALUE]: {
      MSG_ID: MSG_IDS.PARAM_VALUE
    },
    [MSG_IDS.COMMAND_ACK]: {
      MSG_ID: MSG_IDS.COMMAND_ACK
    },
    [MSG_IDS.FILE_TRANSFER_PROTOCOL]: {
      MSG_ID: MSG_IDS.FILE_TRANSFER_PROTOCOL
    },
    [MSG_IDS.ATTITUDE]: {
      MSG_ID: MSG_IDS.ATTITUDE
    },
    [MSG_IDS.GPS_RAW_INT]: {
      MSG_ID: MSG_IDS.GPS_RAW_INT
    },
    [MSG_IDS.VFR_HUD]: {
      MSG_ID: MSG_IDS.VFR_HUD
    },
    [MSG_IDS.SYS_STATUS]: {
      MSG_ID: MSG_IDS.SYS_STATUS
    },
    [MSG_IDS.VIBRATION]: {
      MSG_ID: MSG_IDS.VIBRATION
    },
    [MSG_IDS.TUNNEL]: {
      MSG_ID: MSG_IDS.TUNNEL
    },
    [MSG_IDS.AUTOPILOT_VERSION]: {
      MSG_ID: MSG_IDS.AUTOPILOT_VERSION
    }
  }
};

export const ardupilotmega = {
  EkfStatusReport: {
    MSG_ID: MSG_IDS.EKF_STATUS_REPORT
  },
  AutopilotVersionRequest: class {
    constructor() {
      this.targetSystem = 0;
      this.targetComponent = 0;
    }
  },
  REGISTRY: {
    [MSG_IDS.EKF_STATUS_REPORT]: {
      MSG_ID: MSG_IDS.EKF_STATUS_REPORT
    }
  }
};

export const REGISTRY = {
  [MSG_IDS.HEARTBEAT]: minimal.Heartbeat,
  [MSG_IDS.PARAM_VALUE]: common.ParamValue,
  [MSG_IDS.COMMAND_ACK]: common.CommandAck,
  [MSG_IDS.FILE_TRANSFER_PROTOCOL]: common.FileTransferProtocol,
  [MSG_IDS.ATTITUDE]: common.Attitude,
  [MSG_IDS.GPS_RAW_INT]: common.GpsRawInt,
  [MSG_IDS.VFR_HUD]: common.VfrHud,
  [MSG_IDS.SYS_STATUS]: common.SysStatus,
  [MSG_IDS.EKF_STATUS_REPORT]: ardupilotmega.EkfStatusReport,
  [MSG_IDS.VIBRATION]: common.Vibration,
  [MSG_IDS.TUNNEL]: common.Tunnel,
  [MSG_IDS.AUTOPILOT_VERSION]: common.AutopilotVersion
};

export class MavLinkProtocolV2 {
  constructor(systemId = 1) {
    this.systemId = systemId;
  }
}

export class MavLinkPacketSplitter {
  constructor() {
    return new (require('./mockSerialPort').MockMavLinkPacketSplitter)();
  }
}

export class MavLinkPacketParser {
  constructor() {
    return new (require('./mockSerialPort').MockMavLinkPacketParser)();
  }
}

// Mock send function
export const send = jest.fn((port, message, protocol) => {
  // Store sent messages for assertions
  if (!send.sentMessages) {
    send.sentMessages = [];
  }
  send.sentMessages.push({ port, message, protocol });
});

// Helper to reset sent messages
send.reset = () => {
  send.mockClear();
  send.sentMessages = [];
};

// Helper to get sent messages
send.getSentMessages = () => send.sentMessages || [];