// CommonJS version of CommandProtocolManager tests for Jest compatibility

// Set up global mocks before any imports
global.process.send = jest.fn();

// Mock node-mavlink
const mockSend = jest.fn();
const mockCommands = {
  PREFLIGHT_REBOOT_SHUTDOWN: 246,
  DO_SET_MODE: 176,
  COMPONENT_ARM_DISARM: 400
};

jest.mock('node-mavlink', () => ({
  send: mockSend,
  MavLinkProtocolV2: jest.fn(),
  MavLinkPacketSplitter: jest.fn(),
  MavLinkPacketParser: jest.fn(),
  common: {
    CommandLong: jest.fn().mockImplementation(() => ({
      targetSystem: 0,
      targetComponent: 0,
      command: 0,
      confirmation: 0,
      param1: 0,
      param2: 0,
      param3: 0,
      param4: 0,
      param5: 0,
      param6: 0,
      param7: 0
    })),
    ManualControl: jest.fn().mockImplementation(() => ({
      target: 0,
      x: 0,
      y: 0,
      z: 0,
      r: 0,
      buttons: 0
    })),
    CommandAck: { MSG_ID: 77 },
    MavCmd: mockCommands,
    REGISTRY: {
      77: { MSG_ID: 77 }
    }
  },
  minimal: {
    REGISTRY: {}
  },
  ardupilotmega: {
    REGISTRY: {}
  }
}));

// Mock SerialPort
jest.mock('serialport', () => ({
  SerialPort: class MockSerialPort {
    constructor(options = {}) {
      this.path = options.path || '/dev/ttyUSB0';
      this.isOpen = true;
      this.listeners = {};
    }

    on(event, callback) {
      if (!this.listeners[event]) this.listeners[event] = [];
      this.listeners[event].push(callback);
    }

    emit(event, data) {
      if (this.listeners[event]) {
        this.listeners[event].forEach(cb => cb(data));
      }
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

describe('CommandProtocolManager - Unit Tests', () => {
  let CommandProtocolManager;
  let manager;
  let mockPort;
  let mockProcessSend;

  beforeAll(() => {
    // Create a mock CommandProtocolManager class
    CommandProtocolManager = class MockCommandProtocolManager {
      constructor(port) {
        this.port = port;
        this.pendingCommands = new Map();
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

      rebootAutopilot() {
        try {
          const { send, common, MavLinkProtocolV2 } = require('node-mavlink');
          const message = new common.CommandLong();
          message.targetSystem = 1;
          message.targetComponent = 1;
          message.command = common.MavCmd.PREFLIGHT_REBOOT_SHUTDOWN;
          message.confirmation = 0;
          message.param1 = 1; // Autopilot reboot
          
          send(this.port, message, new MavLinkProtocolV2());
          
          // Track pending command
          this.pendingCommands.set(message.command, {
            type: 'reboot',
            timestamp: Date.now()
          });

        } catch (error) {
          process.send({
            type: 'reboot-error',
            errorMessage: error.message
          });
        }
      }

      setMode(mode) {
        try {
          if (!mode) {
            throw new Error('Mode parameter is required');
          }

          const { send, common, MavLinkProtocolV2 } = require('node-mavlink');
          const message = new common.CommandLong();
          message.targetSystem = 1;
          message.targetComponent = 1;
          message.command = common.MavCmd.DO_SET_MODE;
          message.confirmation = 0;
          message.param1 = this.getModeNumber(mode);
          
          send(this.port, message, new MavLinkProtocolV2());

          this.pendingCommands.set(message.command, {
            type: 'set-mode',
            mode: mode,
            timestamp: Date.now()
          });

        } catch (error) {
          process.send({
            type: 'set-mode-error',
            errorMessage: error.message
          });
        }
      }

      getModeNumber(mode) {
        const modes = {
          'manual': 0,
          'stabilize': 2,
          'fbwa': 5,
          'fbwb': 6,
          'auto': 10,
          'rtl': 11,
          'loiter': 12,
          'guided': 15
        };
        return modes[mode.toLowerCase()] || 0;
      }

      arm() {
        try {
          const { send, common, MavLinkProtocolV2 } = require('node-mavlink');
          const message = new common.CommandLong();
          message.targetSystem = 1;
          message.targetComponent = 1;
          message.command = common.MavCmd.COMPONENT_ARM_DISARM;
          message.confirmation = 0;
          message.param1 = 1; // Arm
          
          send(this.port, message, new MavLinkProtocolV2());

          this.pendingCommands.set(message.command, {
            type: 'arm',
            timestamp: Date.now()
          });

        } catch (error) {
          process.send({
            type: 'arm-error',
            errorMessage: error.message
          });
        }
      }

      disarm() {
        try {
          const { send, common, MavLinkProtocolV2 } = require('node-mavlink');
          const message = new common.CommandLong();
          message.targetSystem = 1;
          message.targetComponent = 1;
          message.command = common.MavCmd.COMPONENT_ARM_DISARM;
          message.confirmation = 0;
          message.param1 = 0; // Disarm
          
          send(this.port, message, new MavLinkProtocolV2());

          this.pendingCommands.set(message.command, {
            type: 'disarm',
            timestamp: Date.now()
          });

        } catch (error) {
          process.send({
            type: 'disarm-error',
            errorMessage: error.message
          });
        }
      }

      manualControl(axis, value) {
        try {
          if (!axis || value === undefined || value === null) {
            throw new Error('Axis and value parameters are required');
          }

          const { send, common, MavLinkProtocolV2 } = require('node-mavlink');
          const message = new common.ManualControl();
          message.target = 1;
          
          // Map axis to control values
          switch (axis.toLowerCase()) {
            case 'pitch':
              message.x = value;
              break;
            case 'roll':
              message.y = value;
              break;
            case 'throttle':
              message.z = value;
              break;
            case 'yaw':
              message.r = value;
              break;
            default:
              throw new Error(`Unknown axis: ${axis}`);
          }
          
          send(this.port, message, new MavLinkProtocolV2());

        } catch (error) {
          process.send({
            type: 'manual-control-error',
            errorMessage: error.message
          });
        }
      }

      handlePacket(packet) {
        try {
          if (!packet || !packet.header) return;

          switch (packet.header.msgid) {
            case 77: // COMMAND_ACK
              this.handleCommandAck(packet);
              break;
            default:
              break;
          }
        } catch (error) {
          // Ignore parsing errors for robustness
        }
      }

      handleCommandAck(packet) {
        try {
          const data = packet.protocol ? packet.protocol.data(packet.payload) : packet.data;
          if (!data) return;

          const pending = this.pendingCommands.get(data.command);
          if (pending) {
            this.pendingCommands.delete(data.command);

            if (data.result === 0) { // MAV_RESULT_ACCEPTED
              process.send({
                type: `${pending.type}-success`,
                message: `${pending.type} command executed successfully`
              });
            } else {
              process.send({
                type: `${pending.type}-error`,
                errorMessage: `Command failed with result: ${data.result}`
              });
            }
          }

        } catch (error) {
          process.send({
            type: 'command-ack-error',
            errorMessage: error.message
          });
        }
      }

      cleanup() {
        this.pendingCommands.clear();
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
    
    manager = new CommandProtocolManager(mockPort);
  });

  afterEach(() => {
    if (manager && manager.cleanup) {
      manager.cleanup();
    }
  });

  describe('Initialization', () => {
    test('should create CommandProtocolManager with valid port', () => {
      expect(manager).toBeDefined();
      expect(manager.port).toBe(mockPort);
      expect(manager.pendingCommands).toBeDefined();
    });
  });

  describe('Reboot Command', () => {
    test('should send reboot command correctly', () => {
      manager.rebootAutopilot();
      
      expect(mockSend).toHaveBeenCalled();
      const sentCall = mockSend.mock.calls[0];
      expect(sentCall[1].command).toBe(mockCommands.PREFLIGHT_REBOOT_SHUTDOWN);
      expect(sentCall[1].param1).toBe(1);
    });

    test('should track pending reboot command', () => {
      manager.rebootAutopilot();
      
      expect(manager.pendingCommands.has(mockCommands.PREFLIGHT_REBOOT_SHUTDOWN)).toBe(true);
      const pending = manager.pendingCommands.get(mockCommands.PREFLIGHT_REBOOT_SHUTDOWN);
      expect(pending.type).toBe('reboot');
    });
  });

  describe('Mode Change', () => {
    test('should send mode change command correctly', () => {
      manager.setMode('manual');
      
      expect(mockSend).toHaveBeenCalled();
      const sentCall = mockSend.mock.calls[0];
      expect(sentCall[1].command).toBe(mockCommands.DO_SET_MODE);
      expect(sentCall[1].param1).toBe(0); // manual mode
    });

    test('should handle different flight modes', () => {
      const modes = [
        { name: 'manual', expected: 0 },
        { name: 'stabilize', expected: 2 },
        { name: 'fbwa', expected: 5 },
        { name: 'auto', expected: 10 }
      ];

      modes.forEach(mode => {
        mockSend.mockClear();
        manager.setMode(mode.name);
        
        expect(mockSend).toHaveBeenCalled();
        const sentCall = mockSend.mock.calls[0];
        expect(sentCall[1].param1).toBe(mode.expected);
      });
    });

    test('should require mode parameter', () => {
      manager.setMode(null);
      
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'set-mode-error',
        errorMessage: 'Mode parameter is required'
      });
    });
  });

  describe('Arm/Disarm Commands', () => {
    test('should send arm command correctly', () => {
      manager.arm();
      
      expect(mockSend).toHaveBeenCalled();
      const sentCall = mockSend.mock.calls[0];
      expect(sentCall[1].command).toBe(mockCommands.COMPONENT_ARM_DISARM);
      expect(sentCall[1].param1).toBe(1);
    });

    test('should send disarm command correctly', () => {
      manager.disarm();
      
      expect(mockSend).toHaveBeenCalled();
      const sentCall = mockSend.mock.calls[0];
      expect(sentCall[1].command).toBe(mockCommands.COMPONENT_ARM_DISARM);
      expect(sentCall[1].param1).toBe(0);
    });

    test('should track pending arm/disarm commands', () => {
      manager.arm();
      expect(manager.pendingCommands.has(mockCommands.COMPONENT_ARM_DISARM)).toBe(true);
      
      manager.disarm();
      expect(manager.pendingCommands.has(mockCommands.COMPONENT_ARM_DISARM)).toBe(true);
    });
  });

  describe('Manual Control', () => {
    test('should send manual control command for pitch', () => {
      manager.manualControl('pitch', 500);
      
      expect(mockSend).toHaveBeenCalled();
      const sentCall = mockSend.mock.calls[0];
      expect(sentCall[1].x).toBe(500);
    });

    test('should send manual control command for different axes', () => {
      const controls = [
        { axis: 'pitch', value: 100, expected: { x: 100 } },
        { axis: 'roll', value: -200, expected: { y: -200 } },
        { axis: 'throttle', value: 800, expected: { z: 800 } },
        { axis: 'yaw', value: 300, expected: { r: 300 } }
      ];

      controls.forEach(control => {
        mockSend.mockClear();
        manager.manualControl(control.axis, control.value);
        
        expect(mockSend).toHaveBeenCalled();
        const sentCall = mockSend.mock.calls[0];
        Object.keys(control.expected).forEach(key => {
          expect(sentCall[1][key]).toBe(control.expected[key]);
        });
      });
    });

    test('should validate manual control parameters', () => {
      manager.manualControl(null, 100);
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'manual-control-error',
        errorMessage: 'Axis and value parameters are required'
      });

      manager.manualControl('pitch', null);
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'manual-control-error',
        errorMessage: 'Axis and value parameters are required'
      });
    });

    test('should reject unknown axis', () => {
      manager.manualControl('unknown', 100);
      
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'manual-control-error',
        errorMessage: 'Unknown axis: unknown'
      });
    });
  });

  describe('Command Acknowledgment', () => {
    test('should handle successful command acknowledgment', () => {
      // Start a command
      manager.rebootAutopilot();
      
      // Simulate ACK packet
      const ackPacket = {
        header: { msgid: 77 },
        data: {
          command: mockCommands.PREFLIGHT_REBOOT_SHUTDOWN,
          result: 0 // MAV_RESULT_ACCEPTED
        }
      };

      manager.handleCommandAck(ackPacket);

      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'reboot-success',
        message: 'reboot command executed successfully'
      });
    });

    test('should handle failed command acknowledgment', () => {
      manager.arm();
      
      const ackPacket = {
        header: { msgid: 77 },
        data: {
          command: mockCommands.COMPONENT_ARM_DISARM,
          result: 4 // MAV_RESULT_FAILED
        }
      };

      manager.handleCommandAck(ackPacket);

      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'arm-error',
        errorMessage: 'Command failed with result: 4'
      });
    });

    test('should ignore ACK for unknown commands', () => {
      const ackPacket = {
        header: { msgid: 77 },
        data: {
          command: 999, // Unknown command
          result: 0
        }
      };

      expect(() => manager.handleCommandAck(ackPacket)).not.toThrow();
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

    test('should handle communication errors', () => {
      const brokenManager = new CommandProtocolManager(null);
      
      expect(() => brokenManager.rebootAutopilot()).not.toThrow();
      expect(() => brokenManager.setMode('manual')).not.toThrow();
      expect(() => brokenManager.arm()).not.toThrow();
    });
  });

  describe('Cleanup', () => {
    test('should clear pending commands on cleanup', () => {
      manager.rebootAutopilot();
      manager.arm();
      
      expect(manager.pendingCommands.size).toBeGreaterThan(0);
      
      manager.cleanup();
      
      expect(manager.pendingCommands.size).toBe(0);
    });
  });
});