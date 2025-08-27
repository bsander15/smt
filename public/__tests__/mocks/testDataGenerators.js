// Test data generators for various MAVLink messages and data structures

export const generateParameter = (index = 0) => ({
  paramId: `PARAM_${index}`,
  paramValue: 100 + index,
  paramType: 9, // MAV_PARAM_TYPE_REAL32
  paramCount: 100,
  paramIndex: index
});

export const generateParameterSet = (count = 10) => {
  return Array.from({ length: count }, (_, i) => generateParameter(i));
};

export const generateHeartbeat = (customMode = 0, isArmed = false) => ({
  type: 1, // MAV_TYPE_FIXED_WING
  autopilot: 3, // MAV_AUTOPILOT_ARDUPILOTMEGA
  baseMode: isArmed ? 0b10000000 : 0, // Armed bit is bit 7
  customMode: customMode,
  systemStatus: 4, // MAV_STATE_ACTIVE
  mavlinkVersion: 3
});

export const generateCommandAck = (command, result = 0) => ({
  command: command,
  result: result, // 0 = MAV_RESULT_ACCEPTED
  progress: 0,
  resultParam2: 0,
  targetSystem: 1,
  targetComponent: 1
});

export const generateAttitude = () => ({
  timeBootMs: BigInt(Date.now()),
  roll: 0.1,
  pitch: 0.2,
  yaw: 0.3,
  rollspeed: 0.01,
  pitchspeed: 0.02,
  yawspeed: 0.03
});

export const generateGpsRawInt = () => ({
  timeUsec: BigInt(Date.now() * 1000),
  fixType: 3, // 3D fix
  lat: 374000000, // 37.4 degrees
  lon: -1220000000, // -122 degrees
  alt: 10000, // 10 meters
  eph: 100,
  epv: 150,
  vel: 500, // 5 m/s
  cog: 9000, // 90 degrees
  satellitesVisible: 10,
  altEllipsoid: 10500,
  hAcc: 1000,
  vAcc: 1500,
  velAcc: 100,
  hdgAcc: 500,
  yaw: 9000
});

export const generateVfrHud = () => ({
  airspeed: 15.5,
  groundspeed: 14.2,
  heading: 90,
  throttle: 75,
  alt: 100.5,
  climb: 2.1
});

export const generateSysStatus = () => ({
  voltageBattery: 12400, // 12.4V in millivolts
  currentBattery: 5000, // 5A in centiamps
  batteryRemaining: 80
});

export const generateEkfStatus = () => ({
  velocityVariance: 0.01,
  posHorizVariance: 0.02,
  posVertVariance: 0.03,
  compassVariance: 0.04,
  terrainAltVariance: 0.05
});

export const generateVibration = () => ({
  timeUsec: BigInt(Date.now() * 1000),
  vibrationX: 0.1,
  vibrationY: 0.2,
  vibrationZ: 0.3,
  clipping0: 0,
  clipping1: 0,
  clipping2: 0
});

export const generateAutopilotVersion = () => ({
  capabilities: BigInt(0),
  flightSwVersion: 0x040300ff,
  middlewareSwVersion: 0,
  osSwVersion: 0,
  boardVersion: 0x00890001, // CubeOrange
  flightCustomVersion: Buffer.from('1234567890abcdef'),
  middlewareCustomVersion: Buffer.from([0, 0, 0, 0, 0, 0, 0, 0]),
  osCustomVersion: Buffer.from([0, 0, 0, 0, 0, 0, 0, 0]),
  vendorId: 0,
  productId: 0,
  uid: BigInt(0),
  uid2: [0x12, 0x34, 0x56, 0x78, 0x9a, 0xbc, 0xde, 0xf0,
        0x11, 0x22, 0x33, 0x44, 0x55, 0x66, 0x77, 0x88]
});

export const generateTunnelMessage = (payloadType = 700, module = 'ardupilot', version = '1.0.0') => {
  const payloadBuffer = Buffer.alloc(68);
  
  // Write module name (16 bytes)
  payloadBuffer.write(module, 0, 16, 'utf8');
  
  // Write version (16 bytes at offset 32 for new format)
  payloadBuffer.write(version, 32, 48, 'utf8');
  
  // Write hash (4 bytes at offset 64)
  payloadBuffer.writeUInt32LE(0xdeadbeef, 64);

  return {
    targetSystem: 255,
    targetComponent: 0,
    payloadType: payloadType,
    payloadLength: payloadBuffer.length,
    payload: Array.from(payloadBuffer)
  };
};

export const generateFtpMessage = (opcode, session, data = Buffer.alloc(0)) => {
  const payload = Buffer.alloc(251);
  payload.writeUInt16LE(session, 0);
  payload.writeUInt8(opcode, 2);
  payload.writeUInt8(data.length, 3);
  payload.writeUInt8(0, 4); // req_opcode
  payload.writeUInt8(0, 5); // burst_complete
  payload.writeUInt8(0, 6); // padding
  payload.writeUInt32LE(0, 7); // offset
  if (data.length > 0) {
    data.copy(payload, 11);
  }
  
  return {
    targetNetwork: 0,
    targetSystem: 1,
    targetComponent: 1,
    payload: Array.from(payload)
  };
};

// FTP opcodes
export const FTP_OPCODES = {
  None: 0,
  TerminateSession: 1,
  ResetSessions: 2,
  ListDirectory: 3,
  OpenFileRO: 4,
  ReadFile: 5,
  CreateFile: 6,
  WriteFile: 7,
  RemoveFile: 8,
  CreateDirectory: 9,
  RemoveDirectory: 10,
  OpenFileWO: 11,
  TruncateFile: 12,
  Rename: 13,
  CalcFileCRC32: 14,
  BurstReadFile: 15,
  Ack: 128,
  Nak: 129
};

export const generateFileList = () => [
  'config.txt',
  'logs/flight1.log',
  'logs/flight2.log',
  'params.pck'
];

export const generateFileContent = (size = 100) => {
  return Buffer.from(Array.from({ length: size }, (_, i) => i % 256));
};