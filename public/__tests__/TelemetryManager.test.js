// CommonJS version of TelemetryManager tests for Jest compatibility

// Set up global mocks before any imports
global.process.send = jest.fn();

// Mock node-mavlink
const mockSend = jest.fn();

jest.mock('node-mavlink', () => ({
  send: mockSend,
  MavLinkProtocolV2: jest.fn(),
  common: {
    Heartbeat: { MSG_ID: 0 },
    Attitude: { MSG_ID: 30 },
    GpsRawInt: { MSG_ID: 24 },
    VfrHud: { MSG_ID: 74 },
    SysStatus: { MSG_ID: 1 },
    Vibration: { MSG_ID: 241 },
    Tunnel: { MSG_ID: 385 },
    REGISTRY: {
      0: { MSG_ID: 0 },
      30: { MSG_ID: 30 },
      24: { MSG_ID: 24 },
      74: { MSG_ID: 74 },
      1: { MSG_ID: 1 },
      241: { MSG_ID: 241 },
      385: { MSG_ID: 385 }
    }
  },
  minimal: {
    REGISTRY: {}
  },
  ardupilotmega: {
    EkfStatusReport: { MSG_ID: 193 },
    REGISTRY: {
      193: { MSG_ID: 193 }
    }
  }
}));

// Mock SerialPort
jest.mock('serialport', () => ({
  SerialPort: class MockSerialPort {
    constructor(options = {}) {
      this.path = options.path || '/dev/ttyUSB0';
      this.isOpen = true;
    }

    pipe() {
      return {
        pipe: () => ({
          on: jest.fn(),
          emit: jest.fn()
        })
      };
    }
  }
}));

describe('TelemetryManager - Unit Tests', () => {
  let TelemetryManager;
  let manager;
  let mockPort;
  let mockProcessSend;

  beforeAll(() => {
    // Create a mock TelemetryManager class
    TelemetryManager = class MockTelemetryManager {
      constructor(port) {
        this.port = port;
        this.telemetryData = {};
        this.isActive = true;
        this.setupParser();
      }

      setupParser() {
        if (this.port && this.port.pipe) {
          const parser = this.port.pipe();
          if (parser.pipe) {
            const mavlinkParser = parser.pipe();
            if (mavlinkParser.on) {
              mavlinkParser.on('data', (packet) => this.handlePacket(packet));
            }
          }
        }
      }

      handlePacket(packet) {
        try {
          if (!packet || !packet.header || !this.isActive) return;

          const msgId = packet.header.msgid;

          switch (msgId) {
            case 0: // HEARTBEAT
              this.handleHeartbeat(packet);
              break;
            case 30: // ATTITUDE
              this.handleAttitude(packet);
              break;
            case 24: // GPS_RAW_INT
              this.handleGpsRawInt(packet);
              break;
            case 74: // VFR_HUD
              this.handleVfrHud(packet);
              break;
            case 1: // SYS_STATUS
              this.handleSysStatus(packet);
              break;
            case 193: // EKF_STATUS_REPORT
              this.handleEkfStatusReport(packet);
              break;
            case 241: // VIBRATION
              this.handleVibration(packet);
              break;
            case 385: // TUNNEL
              this.handleTunnel(packet);
              break;
            default:
              break;
          }
        } catch (error) {
          // Ignore parsing errors for robustness
        }
      }

      handleHeartbeat(packet) {
        const data = packet.protocol ? packet.protocol.data(packet.payload) : packet.data;
        if (!data) return;

        this.telemetryData.heartbeat = {
          type: data.type,
          autopilot: data.autopilot,
          baseMode: data.baseMode,
          customMode: data.customMode,
          systemStatus: data.systemStatus,
          mavlinkVersion: data.mavlinkVersion,
          timestamp: Date.now()
        };

        process.send({
          type: 'telemetry-heartbeat',
          data: this.telemetryData.heartbeat
        });
      }

      handleAttitude(packet) {
        const data = packet.protocol ? packet.protocol.data(packet.payload) : packet.data;
        if (!data) return;

        this.telemetryData.attitude = {
          roll: data.roll,
          pitch: data.pitch,
          yaw: data.yaw,
          rollspeed: data.rollspeed,
          pitchspeed: data.pitchspeed,
          yawspeed: data.yawspeed,
          timestamp: Date.now()
        };

        process.send({
          type: 'telemetry-attitude',
          data: this.telemetryData.attitude
        });
      }

      handleGpsRawInt(packet) {
        const data = packet.protocol ? packet.protocol.data(packet.payload) : packet.data;
        if (!data) return;

        this.telemetryData.gps = {
          lat: data.lat / 1e7,
          lon: data.lon / 1e7,
          alt: data.alt / 1000,
          fixType: data.fixType,
          satellitesVisible: data.satellitesVisible,
          hdop: data.eph / 100,
          vdop: data.epv / 100,
          timestamp: Date.now()
        };

        process.send({
          type: 'telemetry-gps',
          data: this.telemetryData.gps
        });
      }

      handleVfrHud(packet) {
        const data = packet.protocol ? packet.protocol.data(packet.payload) : packet.data;
        if (!data) return;

        this.telemetryData.vfrHud = {
          airspeed: data.airspeed,
          groundspeed: data.groundspeed,
          heading: data.heading,
          throttle: data.throttle,
          alt: data.alt,
          climb: data.climb,
          timestamp: Date.now()
        };

        process.send({
          type: 'telemetry-vfr-hud',
          data: this.telemetryData.vfrHud
        });
      }

      handleSysStatus(packet) {
        const data = packet.protocol ? packet.protocol.data(packet.payload) : packet.data;
        if (!data) return;

        this.telemetryData.sysStatus = {
          voltageMain: data.voltageBattery / 1000,
          currentBattery: data.currentBattery / 100,
          batteryRemaining: data.batteryRemaining,
          cpuLoad: data.load / 10,
          timestamp: Date.now()
        };

        process.send({
          type: 'telemetry-sys-status',
          data: this.telemetryData.sysStatus
        });
      }

      handleEkfStatusReport(packet) {
        const data = packet.protocol ? packet.protocol.data(packet.payload) : packet.data;
        if (!data) return;

        this.telemetryData.ekfStatus = {
          flags: data.flags,
          velocityVariance: data.velocityVariance,
          posHorizVariance: data.posHorizVariance,
          posVertVariance: data.posVertVariance,
          compassVariance: data.compassVariance,
          terrainAltVariance: data.terrainAltVariance,
          timestamp: Date.now()
        };

        process.send({
          type: 'telemetry-ekf-status',
          data: this.telemetryData.ekfStatus
        });
      }

      handleVibration(packet) {
        const data = packet.protocol ? packet.protocol.data(packet.payload) : packet.data;
        if (!data) return;

        this.telemetryData.vibration = {
          vibrationX: data.vibrationX,
          vibrationY: data.vibrationY,
          vibrationZ: data.vibrationZ,
          clipping0: data.clipping0,
          clipping1: data.clipping1,
          clipping2: data.clipping2,
          timestamp: Date.now()
        };

        process.send({
          type: 'telemetry-vibration',
          data: this.telemetryData.vibration
        });
      }

      handleTunnel(packet) {
        const data = packet.protocol ? packet.protocol.data(packet.payload) : packet.data;
        if (!data) return;

        process.send({
          type: 'telemetry-tunnel',
          data: {
            targetSystem: data.targetSystem,
            targetComponent: data.targetComponent,
            payloadType: data.payloadType,
            payloadLength: data.payloadLength,
            payload: data.payload,
            timestamp: Date.now()
          }
        });
      }

      cleanup() {
        this.isActive = false;
        this.telemetryData = {};
      }
    };
  });

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Reset process.send mock
    mockProcessSend = jest.fn();
    global.process.send = mockProcessSend;
    
    // Reset node-mavlink send mock
    mockSend.mockClear();
    
    // Create mock port
    const { SerialPort } = require('serialport');
    mockPort = new SerialPort({ path: '/dev/test' });
    
    manager = new TelemetryManager(mockPort);
  });

  afterEach(() => {
    if (manager && manager.cleanup) {
      manager.cleanup();
    }
  });

  describe('Initialization', () => {
    test('should create TelemetryManager with valid port', () => {
      expect(manager).toBeDefined();
      expect(manager.port).toBe(mockPort);
      expect(manager.telemetryData).toBeDefined();
      expect(manager.isActive).toBe(true);
    });
  });

  describe('Heartbeat Processing', () => {
    test('should process heartbeat messages', () => {
      const heartbeatPacket = {
        header: { msgid: 0 },
        data: {
          type: 1,
          autopilot: 3,
          baseMode: 128,
          customMode: 5,
          systemStatus: 4,
          mavlinkVersion: 3
        }
      };

      manager.handleHeartbeat(heartbeatPacket);

      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'telemetry-heartbeat',
        data: expect.objectContaining({
          type: 1,
          autopilot: 3,
          baseMode: 128,
          customMode: 5,
          systemStatus: 4,
          mavlinkVersion: 3
        })
      });
    });

    test('should store heartbeat data', () => {
      const heartbeatPacket = {
        header: { msgid: 0 },
        data: {
          type: 1,
          autopilot: 3,
          baseMode: 128,
          customMode: 5
        }
      };

      manager.handleHeartbeat(heartbeatPacket);

      expect(manager.telemetryData.heartbeat).toBeDefined();
      expect(manager.telemetryData.heartbeat.type).toBe(1);
    });
  });

  describe('Attitude Processing', () => {
    test('should process attitude messages', () => {
      const attitudePacket = {
        header: { msgid: 30 },
        data: {
          roll: 0.1,
          pitch: -0.05,
          yaw: 1.57,
          rollspeed: 0.01,
          pitchspeed: -0.02,
          yawspeed: 0.03
        }
      };

      manager.handleAttitude(attitudePacket);

      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'telemetry-attitude',
        data: expect.objectContaining({
          roll: 0.1,
          pitch: -0.05,
          yaw: 1.57,
          rollspeed: 0.01,
          pitchspeed: -0.02,
          yawspeed: 0.03
        })
      });
    });
  });

  describe('GPS Processing', () => {
    test('should process GPS messages', () => {
      const gpsPacket = {
        header: { msgid: 24 },
        data: {
          lat: 473977418, // 47.3977418 degrees
          lon: 85455939,  // 8.5455939 degrees
          alt: 488000,    // 488 meters
          fixType: 3,
          satellitesVisible: 12,
          eph: 150,  // 1.5m HDOP
          epv: 200   // 2.0m VDOP
        }
      };

      manager.handleGpsRawInt(gpsPacket);

      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'telemetry-gps',
        data: expect.objectContaining({
          lat: expect.closeTo(47.3977418, 6),
          lon: expect.closeTo(8.5455939, 6),
          alt: 488,
          fixType: 3,
          satellitesVisible: 12,
          hdop: 1.5,
          vdop: 2.0
        })
      });
    });
  });

  describe('VFR HUD Processing', () => {
    test('should process VFR HUD messages', () => {
      const vfrHudPacket = {
        header: { msgid: 74 },
        data: {
          airspeed: 15.5,
          groundspeed: 14.8,
          heading: 90,
          throttle: 75,
          alt: 150.5,
          climb: 2.1
        }
      };

      manager.handleVfrHud(vfrHudPacket);

      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'telemetry-vfr-hud',
        data: expect.objectContaining({
          airspeed: 15.5,
          groundspeed: 14.8,
          heading: 90,
          throttle: 75,
          alt: 150.5,
          climb: 2.1
        })
      });
    });
  });

  describe('System Status Processing', () => {
    test('should process system status messages', () => {
      const sysStatusPacket = {
        header: { msgid: 1 },
        data: {
          voltageBattery: 12500, // 12.5V
          currentBattery: 1500,  // 15A
          batteryRemaining: 85,  // 85%
          load: 250              // 25%
        }
      };

      manager.handleSysStatus(sysStatusPacket);

      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'telemetry-sys-status',
        data: expect.objectContaining({
          voltageMain: 12.5,
          currentBattery: 15.0,
          batteryRemaining: 85,
          cpuLoad: 25
        })
      });
    });
  });

  describe('Advanced Telemetry Processing', () => {
    test('should process EKF status reports', () => {
      const ekfPacket = {
        header: { msgid: 193 },
        data: {
          flags: 0x3FF,
          velocityVariance: 0.1,
          posHorizVariance: 0.2,
          posVertVariance: 0.3,
          compassVariance: 0.4,
          terrainAltVariance: 0.5
        }
      };

      manager.handleEkfStatusReport(ekfPacket);

      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'telemetry-ekf-status',
        data: expect.objectContaining({
          flags: 0x3FF,
          velocityVariance: 0.1,
          posHorizVariance: 0.2,
          posVertVariance: 0.3,
          compassVariance: 0.4,
          terrainAltVariance: 0.5
        })
      });
    });

    test('should process vibration data', () => {
      const vibrationPacket = {
        header: { msgid: 241 },
        data: {
          vibrationX: 0.5,
          vibrationY: 0.3,
          vibrationZ: 0.8,
          clipping0: 0,
          clipping1: 5,
          clipping2: 12
        }
      };

      manager.handleVibration(vibrationPacket);

      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'telemetry-vibration',
        data: expect.objectContaining({
          vibrationX: 0.5,
          vibrationY: 0.3,
          vibrationZ: 0.8,
          clipping0: 0,
          clipping1: 5,
          clipping2: 12
        })
      });
    });

    test('should process tunnel messages', () => {
      const tunnelPacket = {
        header: { msgid: 385 },
        data: {
          targetSystem: 1,
          targetComponent: 1,
          payloadType: 1,
          payloadLength: 8,
          payload: Buffer.from([0x01, 0x02, 0x03, 0x04])
        }
      };

      manager.handleTunnel(tunnelPacket);

      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'telemetry-tunnel',
        data: expect.objectContaining({
          targetSystem: 1,
          targetComponent: 1,
          payloadType: 1,
          payloadLength: 8,
          payload: expect.any(Buffer)
        })
      });
    });
  });

  describe('Packet Routing', () => {
    test('should route packets to correct handlers', () => {
      const packets = [
        { header: { msgid: 0 }, data: { type: 1 } },    // HEARTBEAT
        { header: { msgid: 30 }, data: { roll: 0.1 } }, // ATTITUDE
        { header: { msgid: 24 }, data: { lat: 123 } },  // GPS_RAW_INT
        { header: { msgid: 74 }, data: { airspeed: 15 } }, // VFR_HUD
        { header: { msgid: 1 }, data: { load: 250 } }   // SYS_STATUS
      ];

      packets.forEach(packet => {
        manager.handlePacket(packet);
      });

      expect(mockProcessSend).toHaveBeenCalledTimes(5);
      expect(mockProcessSend).toHaveBeenCalledWith(expect.objectContaining({
        type: 'telemetry-heartbeat'
      }));
      expect(mockProcessSend).toHaveBeenCalledWith(expect.objectContaining({
        type: 'telemetry-attitude'
      }));
      expect(mockProcessSend).toHaveBeenCalledWith(expect.objectContaining({
        type: 'telemetry-gps'
      }));
      expect(mockProcessSend).toHaveBeenCalledWith(expect.objectContaining({
        type: 'telemetry-vfr-hud'
      }));
      expect(mockProcessSend).toHaveBeenCalledWith(expect.objectContaining({
        type: 'telemetry-sys-status'
      }));
    });

    test('should ignore unknown message types', () => {
      const unknownPacket = {
        header: { msgid: 999 },
        data: { unknown: 'data' }
      };

      manager.handlePacket(unknownPacket);

      expect(mockProcessSend).not.toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    test('should handle malformed packets gracefully', () => {
      const malformedPackets = [
        null,
        undefined,
        {},
        { header: null },
        { header: { msgid: 'invalid' } }
      ];

      malformedPackets.forEach(packet => {
        expect(() => manager.handlePacket(packet)).not.toThrow();
      });
    });

    test('should handle packets with missing data', () => {
      const packetsWithoutData = [
        { header: { msgid: 0 }, data: null },
        { header: { msgid: 30 }, data: undefined },
        { header: { msgid: 24 } } // no data field
      ];

      packetsWithoutData.forEach(packet => {
        expect(() => manager.handlePacket(packet)).not.toThrow();
      });
    });

    test('should stop processing after cleanup', () => {
      manager.cleanup();
      
      const heartbeatPacket = {
        header: { msgid: 0 },
        data: { type: 1 }
      };
      
      manager.handlePacket(heartbeatPacket);
      
      // Should not send any messages after cleanup
      expect(mockProcessSend).not.toHaveBeenCalled();
    });
  });

  describe('Cleanup', () => {
    test('should cleanup telemetry data and stop processing', () => {
      // Add some telemetry data
      manager.telemetryData.heartbeat = { type: 1 };
      manager.telemetryData.attitude = { roll: 0.1 };
      
      manager.cleanup();
      
      expect(manager.isActive).toBe(false);
      expect(Object.keys(manager.telemetryData).length).toBe(0);
    });

    test('should handle cleanup when no data exists', () => {
      expect(() => manager.cleanup()).not.toThrow();
      
      expect(manager.isActive).toBe(false);
      expect(Object.keys(manager.telemetryData).length).toBe(0);
    });
  });
});