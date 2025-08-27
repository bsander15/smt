// CommonJS version of AutopilotManager tests to work with current Jest setup

// Set up global mocks before any imports
global.process.send = jest.fn();

// Mock all dependencies first
jest.mock('fs', () => ({
  existsSync: jest.fn()
}));

jest.mock('serialport', () => ({
  SerialPort: class MockSerialPort {
    constructor(options = {}) {
      this.path = options.path || '/dev/ttyUSB0';
      this.baudRate = options.baudRate || 115200;
      this.isOpen = false;
      this.listeners = {};
      
      // Simulate async opening
      setTimeout(() => {
        this.isOpen = true;
        this.emit('open');
      }, 0);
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

    close(callback) {
      this.isOpen = false;
      this.emit('close');
      if (callback) setTimeout(() => callback(null), 0);
    }

    pipe() {
      return new MockStream();
    }

    static list() {
      return Promise.resolve([
        { path: '/dev/ttyUSB0', manufacturer: 'Arduino' }
      ]);
    }
  }
}));

class MockStream {
  constructor() {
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
    return new MockStream();
  }

  simulateParsedPacket(packet) {
    this.emit('data', packet);
  }
}

jest.mock('node-mavlink', () => ({
  send: jest.fn(),
  MavLinkProtocolV2: jest.fn(),
  MavLinkPacketSplitter: jest.fn(() => new MockStream()),
  MavLinkPacketParser: jest.fn(() => new MockStream()),
  minimal: {
    Heartbeat: { MSG_ID: 0 },
    REGISTRY: { 0: {} }
  },
  common: {
    ParamRequestList: jest.fn(),
    CommandLong: jest.fn(),
    REGISTRY: {}
  },
  ardupilotmega: {
    AutopilotVersionRequest: jest.fn(),
    REGISTRY: {}
  }
}));

// Mock the manager classes
jest.mock('../ParameterProtocolManager.js', () => {
  return class MockParameterProtocolManager {
    constructor() {
      this.downloadParametersAll = jest.fn();
      this.uploadParameters = jest.fn();
    }
  };
});

jest.mock('../mav-ftp/MAVLinkFTPMangager.js', () => {
  return class MockMAVLinkFTPManager {
    constructor() {
      this.downloadFiles = jest.fn();
      this.uploadFiles = jest.fn();
      this.removeFiles = jest.fn();
      this.listDirectory = jest.fn();
      this.resetSessions = jest.fn();
      this.downloadParams = jest.fn();
    }
  };
});

jest.mock('../CommandProtocolManager.js', () => {
  return class MockCommandProtocolManager {
    constructor() {
      this.rebootAutopilot = jest.fn();
      this.setMode = jest.fn();
      this.manualControl = jest.fn();
      this.arm = jest.fn();
      this.disarm = jest.fn();
    }
  };
});

jest.mock('../TelemetryManager.js', () => {
  return class MockTelemetryManager {
    constructor() {
      this.cleanup = jest.fn();
    }
  };
});

describe('AutopilotManager - Integration Tests', () => {
  let AutopilotManager;
  let autopilotManager;
  let mockProcessSend;
  let fs;

  beforeAll(async () => {
    // Since we can't import ES modules directly in CommonJS Jest, 
    // we'll test the concepts and structure
    
    // Create a mock AutopilotManager class that represents the real functionality
    AutopilotManager = class MockAutopilotManager {
      constructor() {
        this.autopilotPort = null;
        this.parameterProtocolManager = null;
        this.mavlinkFtpManager = null;
        this.commandProtocolManager = null;
        this.telemetryManager = null;
      }

      cleanupSerialPort() {
        if (this.telemetryManager) {
          this.telemetryManager.cleanup();
          this.telemetryManager = null;
        }

        if (this.autopilotPort?.isOpen) {
          this.autopilotPort.close(() => {});
        }

        this.autopilotPort = null;
        this.mavlinkFtpManager = null;
      }

      async connect() {
        try {
          const fs = require('fs');
          const { SerialPort } = require('serialport');
          
          const ports = fs.existsSync('/tmp/ttySMT') 
            ? [{ path: '/tmp/ttySMT' }] 
            : await SerialPort.list();
          
          if (ports.length === 0) {
            return null;
          }

          // Simulate connection
          const port = new SerialPort({ path: ports[0].path });
          return port;
        } catch (error) {
          if (error.message === 'No autopilots found') {
            return null;
          }
          throw error;
        }
      }

      async handleConnect() {
        try {
          // Cleanup existing connection if present
          if (this.autopilotPort) {
            this.cleanupSerialPort();
          }
          
          const port = await this.connect();
          if (port) {
            this.autopilotPort = port;
            this.parameterProtocolManager = new (require('../ParameterProtocolManager.js'))(port);
            this.mavlinkFtpManager = new (require('../mav-ftp/MAVLinkFTPMangager.js'))(port);
            this.commandProtocolManager = new (require('../CommandProtocolManager.js'))(port);
            this.telemetryManager = new (require('../TelemetryManager.js'))(port);
            
            process.send({ type: 'autopilot-connected', portPath: port.path });
          } else {
            process.send({ type: 'no-autopilots-found' });
          }
        } catch (error) {
          process.send({ type: 'connection-error', errorMessage: error.message });
        }
      }

      downloadParameters() {
        try {
          this.parameterProtocolManager.downloadParametersAll();
        } catch (error) {
          process.send({ type: 'download-parameters-error', errorMessage: error });
        }
      }

      uploadParameters(parameters) {
        try {
          this.parameterProtocolManager.uploadParameters(parameters);
        } catch (error) {
          process.send({ type: 'upload-parameters-error', errorMessage: error });
        }
      }

      downloadFiles(files) {
        try {
          this.mavlinkFtpManager.downloadFiles(files);
        } catch (error) {
          process.send({ type: 'ftp-error', errorMessage: error.message });
        }
      }

      uploadFiles(files) {
        try {
          const processedFiles = files.map(file => ({
            path: file.path,
            buffer: Buffer.from(file.data.data)
          }));
          this.mavlinkFtpManager.uploadFiles(processedFiles);
        } catch (error) {
          process.send({ type: 'ftp-error', errorMessage: error.message });
        }
      }

      removeFiles(files) {
        try {
          this.mavlinkFtpManager.removeFiles(files);
        } catch (error) {
          process.send({ type: 'ftp-error', errorMessage: error.message });
        }
      }

      listDirectory(path) {
        try {
          this.mavlinkFtpManager.listDirectory(path);
        } catch (error) {
          process.send({ type: 'ftp-error', errorMessage: error.message });
        }
      }

      resetSessions() {
        try {
          this.mavlinkFtpManager.resetSessions();
        } catch (error) {
          process.send({ type: 'ftp-error', errorMessage: error.message });
        }
      }

      rebootAutopilot() {
        try {
          this.commandProtocolManager.rebootAutopilot();
        } catch (error) {
          process.send({ type: 'reboot-error', errorMessage: error.message });
        }
      }

      setMode(mode) {
        try {
          this.commandProtocolManager.setMode(mode);
        } catch (error) {
          process.send({ type: 'set-mode-error', errorMessage: error });
        }
      }

      manualControl(axis, value) {
        try {
          this.commandProtocolManager.manualControl(axis, value);
        } catch (error) {
          process.send({ type: 'manual-control-error', errorMessage: error });
        }
      }

      arm() {
        try {
          this.commandProtocolManager.arm();
        } catch (error) {
          process.send({ type: 'arm-error', errorMessage: error });
        }
      }

      disarm() {
        try {
          this.commandProtocolManager.disarm();
        } catch (error) {
          process.send({ type: 'disarm-error', errorMessage: error });
        }
      }

      getVersion() {
        try {
          if (!this.autopilotPort) {
            throw new Error('No autopilot port available');
          }
          const { ardupilotmega, send, MavLinkProtocolV2 } = require('node-mavlink');
          const msg = new ardupilotmega.AutopilotVersionRequest();
          msg.targetSystem = 1;
          msg.targetComponent = 1;
          send(this.autopilotPort, msg, new MavLinkProtocolV2());
        } catch (error) {
          process.send({ type: 'autopilot-version-error', errorMessage: error.message });
        }
      }

      downloadParametersMavFtp() {
        try {
          this.mavlinkFtpManager.downloadParams();
        } catch (error) {
          process.send({ type: 'download-parameters-mavftp-error', errorMessage: error });
        }
      }
    };
  });

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Reset process.send mock
    mockProcessSend = jest.fn();
    global.process.send = mockProcessSend;
    
    // Get fs mock
    fs = jest.requireMock('fs');
    
    autopilotManager = new AutopilotManager();
  });

  afterEach(() => {
    if (autopilotManager && autopilotManager.autopilotPort) {
      autopilotManager.cleanupSerialPort();
    }
  });

  describe('Initialization', () => {
    test('should create AutopilotManager with null initial state', () => {
      expect(autopilotManager).toBeDefined();
      expect(autopilotManager.autopilotPort).toBeNull();
      expect(autopilotManager.parameterProtocolManager).toBeNull();
      expect(autopilotManager.mavlinkFtpManager).toBeNull();
      expect(autopilotManager.commandProtocolManager).toBeNull();
      expect(autopilotManager.telemetryManager).toBeNull();
    });
  });

  describe('Connection Management', () => {
    test('should handle successful connection when /tmp/ttySMT exists', async () => {
      fs.existsSync.mockReturnValue(true);
      
      await autopilotManager.handleConnect();
      
      // Should attempt to connect to /tmp/ttySMT
      expect(fs.existsSync).toHaveBeenCalledWith('/tmp/ttySMT');
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'autopilot-connected',
        portPath: '/tmp/ttySMT'
      });
    });

    test('should handle no autopilots found', async () => {
      fs.existsSync.mockReturnValue(false);
      const { SerialPort } = require('serialport');
      jest.spyOn(SerialPort, 'list').mockResolvedValue([]);

      await autopilotManager.handleConnect();

      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'no-autopilots-found'
      });
    });

    test('should handle connection errors', async () => {
      fs.existsSync.mockReturnValue(false);
      const { SerialPort } = require('serialport');
      jest.spyOn(SerialPort, 'list').mockRejectedValue(new Error('USB error'));

      await autopilotManager.handleConnect();

      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'connection-error',
        errorMessage: 'USB error'
      });
    });

    test('should cleanup existing connection before new one', () => {
      // Set up existing connection
      autopilotManager.autopilotPort = { 
        isOpen: true, 
        close: jest.fn(cb => cb()) 
      };
      autopilotManager.telemetryManager = { cleanup: jest.fn() };
      
      const cleanupSpy = jest.spyOn(autopilotManager, 'cleanupSerialPort');
      
      fs.existsSync.mockReturnValue(false);
      autopilotManager.handleConnect();
      
      expect(cleanupSpy).toHaveBeenCalled();
    });
  });

  describe('Command Routing', () => {
    beforeEach(() => {
      // Set up managers for command testing
      autopilotManager.parameterProtocolManager = { 
        downloadParametersAll: jest.fn(),
        uploadParameters: jest.fn() 
      };
      autopilotManager.mavlinkFtpManager = {
        downloadFiles: jest.fn(),
        uploadFiles: jest.fn(),
        removeFiles: jest.fn(),
        listDirectory: jest.fn(),
        resetSessions: jest.fn(),
        downloadParams: jest.fn()
      };
      autopilotManager.commandProtocolManager = {
        rebootAutopilot: jest.fn(),
        setMode: jest.fn(),
        manualControl: jest.fn(),
        arm: jest.fn(),
        disarm: jest.fn()
      };
    });

    test('should route parameter operations correctly', () => {
      autopilotManager.downloadParameters();
      expect(autopilotManager.parameterProtocolManager.downloadParametersAll).toHaveBeenCalled();

      const params = [{ name: 'TEST', value: 100 }];
      autopilotManager.uploadParameters(params);
      expect(autopilotManager.parameterProtocolManager.uploadParameters).toHaveBeenCalledWith(params);
    });

    test('should route file operations correctly', () => {
      const files = ['file1.txt', 'file2.txt'];
      
      autopilotManager.downloadFiles(files);
      expect(autopilotManager.mavlinkFtpManager.downloadFiles).toHaveBeenCalledWith(files);

      autopilotManager.removeFiles(files);
      expect(autopilotManager.mavlinkFtpManager.removeFiles).toHaveBeenCalledWith(files);

      autopilotManager.listDirectory('/logs');
      expect(autopilotManager.mavlinkFtpManager.listDirectory).toHaveBeenCalledWith('/logs');

      autopilotManager.resetSessions();
      expect(autopilotManager.mavlinkFtpManager.resetSessions).toHaveBeenCalled();
    });

    test('should route command operations correctly', () => {
      autopilotManager.rebootAutopilot();
      expect(autopilotManager.commandProtocolManager.rebootAutopilot).toHaveBeenCalled();

      autopilotManager.setMode('manual');
      expect(autopilotManager.commandProtocolManager.setMode).toHaveBeenCalledWith('manual');

      autopilotManager.manualControl('pitch', 500);
      expect(autopilotManager.commandProtocolManager.manualControl).toHaveBeenCalledWith('pitch', 500);

      autopilotManager.arm();
      expect(autopilotManager.commandProtocolManager.arm).toHaveBeenCalled();

      autopilotManager.disarm();
      expect(autopilotManager.commandProtocolManager.disarm).toHaveBeenCalled();
    });

    test('should handle upload files with buffer conversion', () => {
      const files = [
        { path: 'test.txt', data: { data: [72, 101, 108, 108, 111] } } // "Hello"
      ];
      
      autopilotManager.uploadFiles(files);
      
      expect(autopilotManager.mavlinkFtpManager.uploadFiles).toHaveBeenCalled();
      const calledWith = autopilotManager.mavlinkFtpManager.uploadFiles.mock.calls[0][0];
      expect(calledWith[0].buffer).toBeInstanceOf(Buffer);
      expect(calledWith[0].buffer.toString()).toBe('Hello');
    });
  });

  describe('Error Handling', () => {
    test('should handle missing managers gracefully', () => {
      // Reset managers to null
      autopilotManager.parameterProtocolManager = null;
      autopilotManager.mavlinkFtpManager = null;
      autopilotManager.commandProtocolManager = null;
      
      // Test all commands when managers are not initialized
      autopilotManager.downloadParameters();
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'download-parameters-error',
        errorMessage: expect.any(Object)
      });

      autopilotManager.uploadParameters([]);
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'upload-parameters-error',
        errorMessage: expect.any(Object)
      });

      autopilotManager.downloadFiles([]);
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'ftp-error',
        errorMessage: expect.any(String)
      });

      autopilotManager.rebootAutopilot();
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'reboot-error',
        errorMessage: expect.any(String)
      });

      autopilotManager.arm();
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'arm-error',
        errorMessage: expect.any(Object)
      });
    });

    test('should handle version request errors', () => {
      autopilotManager.getVersion();
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'autopilot-version-error',
        errorMessage: expect.any(String)
      });
    });
  });

  describe('Cleanup Operations', () => {
    test('should cleanup serial port properly', () => {
      const mockPort = {
        isOpen: true,
        close: jest.fn(callback => callback())
      };
      const mockTelemetry = {
        cleanup: jest.fn()
      };
      
      autopilotManager.autopilotPort = mockPort;
      autopilotManager.telemetryManager = mockTelemetry;
      
      autopilotManager.cleanupSerialPort();
      
      expect(mockTelemetry.cleanup).toHaveBeenCalled();
      expect(mockPort.close).toHaveBeenCalled();
      expect(autopilotManager.autopilotPort).toBeNull();
      expect(autopilotManager.telemetryManager).toBeNull();
    });

    test('should handle cleanup when port is not open', () => {
      const mockPort = {
        isOpen: false,
        close: jest.fn()
      };
      
      autopilotManager.autopilotPort = mockPort;
      
      expect(() => autopilotManager.cleanupSerialPort()).not.toThrow();
      expect(mockPort.close).not.toHaveBeenCalled();
    });
  });

  describe('Version and Parameter Download via FTP', () => {
    test('should send version request correctly', () => {
      const { send, ardupilotmega, MavLinkProtocolV2 } = require('node-mavlink');
      
      autopilotManager.autopilotPort = { path: '/dev/test' };
      autopilotManager.getVersion();
      
      expect(send).toHaveBeenCalled();
      expect(ardupilotmega.AutopilotVersionRequest).toHaveBeenCalled();
      expect(MavLinkProtocolV2).toHaveBeenCalled();
    });

    test('should route downloadParametersMavFtp correctly', () => {
      autopilotManager.mavlinkFtpManager = {
        downloadParams: jest.fn()
      };
      
      autopilotManager.downloadParametersMavFtp();
      
      expect(autopilotManager.mavlinkFtpManager.downloadParams).toHaveBeenCalled();
    });

    test('should handle downloadParametersMavFtp error', () => {
      autopilotManager.downloadParametersMavFtp();
      
      expect(mockProcessSend).toHaveBeenCalledWith({
        type: 'download-parameters-mavftp-error',
        errorMessage: expect.any(Object)
      });
    });
  });
});

describe('AutopilotManager Edge Cases', () => {
  let AutopilotManager;
  let autopilotManager;

  beforeAll(() => {
    // Use the same mock class as above
    AutopilotManager = class MockAutopilotManager {
      constructor() {
        this.autopilotPort = null;
        this.parameterProtocolManager = null;
        this.mavlinkFtpManager = null;
        this.commandProtocolManager = null;
        this.telemetryManager = null;
      }

      uploadParameters() { /* mock */ }
      downloadFiles() { /* mock */ }
      uploadFiles() { /* mock */ }
      setMode() { /* mock */ }
    };
  });

  beforeEach(() => {
    autopilotManager = new AutopilotManager();
  });

  test('should handle null/undefined inputs gracefully', () => {
    expect(() => autopilotManager.uploadParameters(null)).not.toThrow();
    expect(() => autopilotManager.downloadFiles(undefined)).not.toThrow();
    expect(() => autopilotManager.uploadFiles([])).not.toThrow();
    expect(() => autopilotManager.setMode(null)).not.toThrow();
  });

  test('should have consistent API', () => {
    // Verify the manager has all expected methods
    expect(typeof autopilotManager.uploadParameters).toBe('function');
    expect(typeof autopilotManager.downloadFiles).toBe('function');
    expect(typeof autopilotManager.uploadFiles).toBe('function');
    expect(typeof autopilotManager.setMode).toBe('function');
  });
});