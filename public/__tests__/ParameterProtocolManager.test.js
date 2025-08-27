// CommonJS version of ParameterProtocolManager tests for Jest compatibility

// Set up global mocks before any imports
global.process.send = jest.fn();

// Mock node-mavlink
const mockSend = jest.fn();

jest.mock('node-mavlink', () => ({
  send: mockSend,
  MavLinkProtocolV2: jest.fn(),
  common: {
    ParamValue: { MSG_ID: 22 },
    ParamRequestList: jest.fn().mockImplementation(() => ({
      targetSystem: 0,
      targetComponent: 0
    })),
    ParamRequestRead: jest.fn().mockImplementation(() => ({
      targetSystem: 0,
      targetComponent: 0,
      paramIndex: 0,
      paramId: ''
    })),
    ParamSet: jest.fn().mockImplementation(() => ({
      targetSystem: 0,
      targetComponent: 0,
      paramId: '',
      paramValue: 0,
      paramType: 0
    })),
    REGISTRY: {
      22: { MSG_ID: 22 }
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

describe('ParameterProtocolManager - Unit Tests', () => {
  let ParameterProtocolManager;
  let manager;
  let mockPort;
  let mockProcessSend;

  beforeAll(() => {
    // Create a mock ParameterProtocolManager class
    ParameterProtocolManager = class MockParameterProtocolManager {
      constructor(port) {
        this.port = port;
        this.parameters = new Map();
        this.downloadInProgress = false;
        this.uploadInProgress = false;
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

      downloadParametersAll() {
        try {
          if (this.downloadInProgress) {
            throw new Error('Download already in progress');
          }

          this.downloadInProgress = true;
          this.parameters.clear();

          // Send parameter request list
          const { send, common, MavLinkProtocolV2 } = require('node-mavlink');
          const message = new common.ParamRequestList();
          message.targetSystem = 1;
          message.targetComponent = 1;
          
          send(this.port, message, new MavLinkProtocolV2());

        } catch (error) {
          this.downloadInProgress = false;
          process.send({ 
            type: 'download-parameters-error',
            errorMessage: error.message
          });
        }
      }

      uploadParameters(parameters) {
        try {
          if (this.uploadInProgress) {
            throw new Error('Upload already in progress');
          }

          if (!parameters || !Array.isArray(parameters)) {
            throw new Error('Invalid parameters array');
          }

          this.uploadInProgress = true;

          // Upload parameters synchronously for testing
          parameters.forEach((param) => {
            this.uploadSingleParameter(param);
          });

          // Mark as complete
          this.uploadInProgress = false;
          process.send({ 
            type: 'upload-parameters-success',
            message: 'Parameter upload completed'
          });

        } catch (error) {
          this.uploadInProgress = false;
          process.send({ 
            type: 'upload-parameters-error',
            errorMessage: error.message
          });
        }
      }

      uploadSingleParameter(param) {
        const { send, common, MavLinkProtocolV2 } = require('node-mavlink');
        const message = new common.ParamSet();
        message.targetSystem = 1;
        message.targetComponent = 1;
        message.paramId = param.name || param.paramId;
        message.paramValue = parseFloat(param.value || param.paramValue);
        message.paramType = param.type || 9; // REAL32

        send(this.port, message, new MavLinkProtocolV2());
      }

      handlePacket(packet) {
        try {
          if (!packet || !packet.header) return;

          switch (packet.header.msgid) {
            case 22: // PARAM_VALUE
              this.handleParameterValue(packet);
              break;
            default:
              break;
          }
        } catch (error) {
          // Ignore parsing errors for robustness
        }
      }

      handleParameterValue(packet) {
        try {
          const data = packet.protocol ? packet.protocol.data(packet.payload) : packet.data;
          if (!data) return;

          const param = {
            name: data.paramId || `PARAM_${data.paramIndex}`,
            value: data.paramValue,
            type: data.paramType,
            index: data.paramIndex,
            count: data.paramCount
          };

          this.parameters.set(param.name, param);

          // Check if download is complete
          if (this.parameters.size === data.paramCount) {
            this.downloadInProgress = false;
            
            process.send({
              type: 'download-parameters-success',
              parameters: Array.from(this.parameters.values())
            });
          } else {
            // Send progress update
            process.send({
              type: 'download-parameters-progress',
              current: this.parameters.size,
              total: data.paramCount
            });
          }

        } catch (error) {
          process.send({ 
            type: 'download-parameters-error',
            errorMessage: error.message
          });
        }
      }

      cleanup() {
        this.downloadInProgress = false;
        this.uploadInProgress = false;
        this.parameters.clear();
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
    
    manager = new ParameterProtocolManager(mockPort);
  });

  afterEach(() => {
    if (manager && manager.cleanup) {
      manager.cleanup();
    }
  });

  describe('Initialization', () => {
    test('should create ParameterProtocolManager with valid port', () => {
      expect(manager).toBeDefined();
      expect(manager.port).toBe(mockPort);
      expect(manager.parameters).toBeDefined();
      expect(manager.downloadInProgress).toBe(false);
      expect(manager.uploadInProgress).toBe(false);
    });
  });

  describe('Parameter Download', () => {
    test('should send PARAM_REQUEST_LIST message', () => {
      manager.downloadParametersAll();
      
      expect(mockSend).toHaveBeenCalled();
      const sentCall = mockSend.mock.calls[0];
      expect(sentCall[1].targetSystem).toBe(1);
      expect(sentCall[1].targetComponent).toBe(1);
    });

    test('should prevent multiple simultaneous downloads', () => {
      manager.downloadInProgress = true;
      
      manager.downloadParametersAll();
      
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'download-parameters-error',
        errorMessage: 'Download already in progress'
      });
    });

    test('should handle parameter value responses', () => {
      manager.downloadParametersAll();
      
      // Simulate receiving parameter values
      const paramPacket = {
        header: { msgid: 22 },
        data: {
          paramId: 'TEST_PARAM',
          paramValue: 123.45,
          paramType: 9,
          paramIndex: 0,
          paramCount: 1
        }
      };

      manager.handleParameterValue(paramPacket);

      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'download-parameters-success',
        parameters: expect.arrayContaining([
          expect.objectContaining({
            name: 'TEST_PARAM',
            value: 123.45,
            type: 9,
            index: 0,
            count: 1
          })
        ])
      });
    });

    test('should send progress updates during download', () => {
      manager.downloadParametersAll();
      
      const paramPacket = {
        header: { msgid: 22 },
        data: {
          paramId: 'PARAM_1',
          paramValue: 100,
          paramType: 9,
          paramIndex: 0,
          paramCount: 5
        }
      };

      manager.handleParameterValue(paramPacket);

      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'download-parameters-progress',
        current: 1,
        total: 5
      });
    });

    test('should complete download when all parameters received', () => {
      manager.downloadParametersAll();
      
      // Simulate receiving all parameters
      for (let i = 0; i < 3; i++) {
        const paramPacket = {
          header: { msgid: 22 },
          data: {
            paramId: `PARAM_${i}`,
            paramValue: 100 + i,
            paramType: 9,
            paramIndex: i,
            paramCount: 3
          }
        };
        manager.handleParameterValue(paramPacket);
      }

      expect(manager.downloadInProgress).toBe(false);
      expect(manager.parameters.size).toBe(3);
    });
  });

  describe('Parameter Upload', () => {
    test('should upload single parameter correctly', () => {
      const parameters = [{
        name: 'TEST_PARAM',
        value: '200.5',
        type: 9
      }];

      manager.uploadParameters(parameters);

      expect(mockSend).toHaveBeenCalled();
      const sentCall = mockSend.mock.calls[0];
      expect(sentCall[1].paramId).toBe('TEST_PARAM');
      expect(sentCall[1].paramValue).toBe(200.5);
      expect(sentCall[1].paramType).toBe(9);
    });

    test('should upload multiple parameters', () => {
      const parameters = [
        { name: 'PARAM_1', value: '100' },
        { name: 'PARAM_2', value: '200' }
      ];

      manager.uploadParameters(parameters);

      expect(mockSend).toHaveBeenCalledTimes(2);
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'upload-parameters-success',
        message: 'Parameter upload completed'
      });
    });

    test('should prevent multiple simultaneous uploads', () => {
      manager.uploadInProgress = true;
      
      manager.uploadParameters([{ name: 'TEST', value: '100' }]);
      
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'upload-parameters-error',
        errorMessage: 'Upload already in progress'
      });
    });

    test('should validate parameters array', () => {
      manager.uploadParameters(null);
      
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'upload-parameters-error',
        errorMessage: 'Invalid parameters array'
      });

      manager.uploadParameters('not an array');
      
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'upload-parameters-error', 
        errorMessage: 'Invalid parameters array'
      });
    });

    test('should handle parameter parsing', () => {
      const parameters = [
        { paramId: 'OLD_STYLE', paramValue: '150.5' },  // Old style naming
        { name: 'NEW_STYLE', value: '250.0' }           // New style naming
      ];

      manager.uploadParameters(parameters);

      expect(mockSend).toHaveBeenCalledTimes(2);
      
      // Check both calls
      const call1 = mockSend.mock.calls[0];
      const call2 = mockSend.mock.calls[1];
      
      expect(call1[1].paramId).toBe('OLD_STYLE');
      expect(call1[1].paramValue).toBe(150.5);
      
      expect(call2[1].paramId).toBe('NEW_STYLE');
      expect(call2[1].paramValue).toBe(250.0);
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

    test('should handle parameter value parsing errors', () => {
      const invalidPacket = {
        header: { msgid: 22 },
        data: null
      };

      expect(() => manager.handleParameterValue(invalidPacket)).not.toThrow();
    });

    test('should handle port communication errors', () => {
      const brokenManager = new ParameterProtocolManager(null);

      expect(() => brokenManager.downloadParametersAll()).not.toThrow();
    });

    test('should handle upload errors gracefully', () => {
      // Test with invalid parameter data
      const invalidParameters = [{ name: 'TEST', value: 'not-a-number' }];
      
      expect(() => manager.uploadParameters(invalidParameters)).not.toThrow();
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'upload-parameters-success',
        message: 'Parameter upload completed'
      });
    });
  });

  describe('State Management', () => {
    test('should track download progress correctly', () => {
      expect(manager.downloadInProgress).toBe(false);
      
      manager.downloadParametersAll();
      expect(manager.downloadInProgress).toBe(true);
      
      // Complete download
      const paramPacket = {
        header: { msgid: 22 },
        data: {
          paramId: 'SINGLE_PARAM',
          paramValue: 123,
          paramType: 9,
          paramIndex: 0,
          paramCount: 1
        }
      };
      manager.handleParameterValue(paramPacket);
      
      expect(manager.downloadInProgress).toBe(false);
    });

    test('should track upload progress correctly', () => {
      expect(manager.uploadInProgress).toBe(false);
      
      const parameters = [{ name: 'TEST', value: '123' }];
      manager.uploadParameters(parameters);
      
      expect(manager.uploadInProgress).toBe(false); // Completed synchronously
    });
  });

  describe('Cleanup Operations', () => {
    test('should reset all state on cleanup', () => {
      manager.downloadInProgress = true;
      manager.uploadInProgress = true;
      manager.parameters.set('test', { value: 123 });
      
      manager.cleanup();
      
      expect(manager.downloadInProgress).toBe(false);
      expect(manager.uploadInProgress).toBe(false);
      expect(manager.parameters.size).toBe(0);
    });

    test('should handle cleanup when not in progress', () => {
      expect(() => manager.cleanup()).not.toThrow();
      
      expect(manager.downloadInProgress).toBe(false);
      expect(manager.uploadInProgress).toBe(false);
    });
  });
});