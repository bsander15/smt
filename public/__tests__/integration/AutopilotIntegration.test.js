import AutopilotManager from '../../AutopilotManager.js';
import { MockSerialPort } from '../mocks/mockSerialPort.js';
import * as mockMavlink from '../mocks/mockMavlink.js';
import mockProcessSend from '../mocks/mockProcess.js';
import {
  generateHeartbeat,
  generateParameter,
  generateCommandAck,
  generateFtpMessage,
  FTP_OPCODES
} from '../mocks/testDataGenerators.js';

// Mock dependencies
jest.mock('fs', () => ({
  existsSync: jest.fn()
}));

jest.mock('serialport', () => ({
  SerialPort: MockSerialPort
}));

jest.mock('node-mavlink', () => mockMavlink);

// Replace process.send with mock
global.process.send = mockProcessSend;

describe('AutopilotManager Integration Tests', () => {
  let autopilotManager;
  let fs;

  beforeEach(() => {
    jest.clearAllMocks();
    mockProcessSend.reset();
    mockMavlink.send.reset();
    autopilotManager = new AutopilotManager();
    fs = require('fs');
  });

  afterEach(() => {
    jest.clearAllTimers();
    if (autopilotManager.autopilotPort) {
      autopilotManager.cleanupSerialPort();
    }
  });

  describe('End-to-End Connection and Parameter Operations', () => {
    test('Connect → Download Parameters → Upload Parameters', async () => {
      jest.useFakeTimers();
      
      // Setup connection
      fs.existsSync.mockReturnValue(true);
      
      // Start connection
      const connectionPromise = autopilotManager.handleConnect();
      
      // Simulate autopilot responding with heartbeat
      setTimeout(() => {
        if (autopilotManager.autopilotPort) {
          const reader = autopilotManager.autopilotPort.pipe().pipe();
          reader.simulateParsedPacket(
            mockMavlink.createMockPacket(
              mockMavlink.MSG_IDS.HEARTBEAT,
              generateHeartbeat()
            )
          );
        }
      }, 10);
      
      await connectionPromise;
      
      // Verify connection established
      expect(mockProcessSend.wasTypeSent('autopilot-connected')).toBe(true);
      expect(autopilotManager.parameterProtocolManager).toBeDefined();
      
      // Start parameter download
      autopilotManager.downloadParameters();
      
      // Simulate parameter responses
      const params = [
        { ...generateParameter(0), paramCount: 3 },
        { ...generateParameter(1), paramCount: 3 },
        { ...generateParameter(2), paramCount: 3 }
      ];
      
      // Simulate receiving all parameters
      params.forEach(param => {
        autopilotManager.parameterProtocolManager.handleTransaction(param);
      });
      
      // Complete download
      jest.advanceTimersByTime(1500);
      
      expect(mockProcessSend.wasTypeSent('download-parameters-success')).toBe(true);
      const downloadMessage = mockProcessSend.getMessagesByType('download-parameters-success')[0];
      expect(downloadMessage.parameters).toHaveLength(3);
      
      // Now upload modified parameters
      const modifiedParams = downloadMessage.parameters.map(p => ({
        ...p,
        value: parseFloat(p.value) + 10
      }));
      
      autopilotManager.uploadParameters(modifiedParams);
      
      // Simulate parameter acknowledgments
      modifiedParams.forEach(param => {
        autopilotManager.parameterProtocolManager.handleTransaction({
          paramId: param.name
        });
      });
      
      expect(mockProcessSend.wasTypeSent('upload-parameters-success')).toBe(true);
    });

    test('Connect → Download Files → Process Results', async () => {
      jest.useFakeTimers();
      
      // Setup connection
      fs.existsSync.mockReturnValue(true);
      
      await autopilotManager.handleConnect();
      
      // Simulate heartbeat for connection
      setTimeout(() => {
        if (autopilotManager.autopilotPort) {
          const reader = autopilotManager.autopilotPort.pipe().pipe();
          reader.simulateParsedPacket(
            mockMavlink.createMockPacket(
              mockMavlink.MSG_IDS.HEARTBEAT,
              generateHeartbeat()
            )
          );
        }
      }, 10);
      
      jest.advanceTimersByTime(50);
      
      // Start file download
      const files = ['config.txt', 'log.txt'];
      autopilotManager.downloadFiles(files);
      
      // Simulate file download completion
      const ftpManager = autopilotManager.mavlinkFtpManager;
      ftpManager.downloadedFiles.push(Buffer.from('Config content'));
      ftpManager.downloadedFiles.push(Buffer.from('Log content'));
      
      // Simulate FTP messages for file completion
      const ftpMessage = generateFtpMessage(FTP_OPCODES.Ack, 0);
      const packet = mockMavlink.createMockPacket(
        mockMavlink.MSG_IDS.FILE_TRANSFER_PROTOCOL,
        ftpMessage
      );
      
      // Simulate completion of both files
      ftpManager.handleTransaction(ftpMessage);
      ftpManager.handleTransaction(ftpMessage);
      
      expect(mockProcessSend.wasTypeSent('files-downloaded')).toBe(true);
    });

    test('Connect → Arm → Change Mode → Disarm', async () => {
      jest.useFakeTimers();
      
      // Setup connection
      fs.existsSync.mockReturnValue(true);
      
      await autopilotManager.handleConnect();
      
      // Simulate heartbeat for connection
      setTimeout(() => {
        if (autopilotManager.autopilotPort) {
          const reader = autopilotManager.autopilotPort.pipe().pipe();
          reader.simulateParsedPacket(
            mockMavlink.createMockPacket(
              mockMavlink.MSG_IDS.HEARTBEAT,
              generateHeartbeat()
            )
          );
        }
      }, 10);
      
      jest.advanceTimersByTime(50);
      
      // Arm the autopilot
      autopilotManager.arm();
      
      // Simulate arm ACK
      const armAck = generateCommandAck(mockMavlink.MAV_CMD.COMPONENT_ARM_DISARM, 0);
      autopilotManager.commandProtocolManager.handleAck(armAck);
      
      expect(mockProcessSend.wasTypeSent('armed')).toBe(true);
      
      // Change mode
      autopilotManager.setMode('manual');
      
      // Simulate mode change ACK
      const modeAck = generateCommandAck(mockMavlink.MAV_CMD.DO_SET_MODE, 0);
      autopilotManager.commandProtocolManager.handleAck(modeAck);
      
      expect(mockProcessSend.wasTypeSent('mode-set')).toBe(true);
      
      // Disarm
      autopilotManager.disarm();
      
      // Simulate disarm ACK
      const disarmAck = generateCommandAck(mockMavlink.MAV_CMD.COMPONENT_ARM_DISARM, 0);
      autopilotManager.commandProtocolManager.handleAck(disarmAck);
      
      expect(mockProcessSend.wasTypeSent('disarmed')).toBe(true);
    });
  });

  describe('Connection Loss and Recovery', () => {
    test('should handle connection timeout and retry', async () => {
      jest.useFakeTimers();
      
      fs.existsSync.mockReturnValue(false);
      jest.spyOn(MockSerialPort, 'list').mockResolvedValue([
        { path: '/dev/ttyUSB0' }
      ]);
      
      // Start connection (will timeout)
      const connectionPromise = autopilotManager.handleConnect();
      
      // Don't send heartbeat, let it timeout
      jest.advanceTimersByTime(3000);
      
      await connectionPromise;
      
      expect(mockProcessSend.wasTypeSent('no-autopilots-found')).toBe(true);
    });

    test('should cleanup and reconnect after connection loss', async () => {
      jest.useFakeTimers();
      
      // First connection
      fs.existsSync.mockReturnValue(true);
      
      await autopilotManager.handleConnect();
      
      setTimeout(() => {
        if (autopilotManager.autopilotPort) {
          const reader = autopilotManager.autopilotPort.pipe().pipe();
          reader.simulateParsedPacket(
            mockMavlink.createMockPacket(
              mockMavlink.MSG_IDS.HEARTBEAT,
              generateHeartbeat()
            )
          );
        }
      }, 10);
      
      jest.advanceTimersByTime(50);
      
      expect(autopilotManager.autopilotPort).toBeDefined();
      
      // Simulate connection loss (autopilot stops sending heartbeat)
      const telemetryManager = autopilotManager.telemetryManager;
      jest.advanceTimersByTime(5000); // Trigger heartbeat timeout
      
      // Verify timeout was called
      expect(mockProcessSend.wasTypeSent('autopilot-timeout')).toBe(true);
      
      // Attempt reconnection
      await autopilotManager.handleConnect();
      
      setTimeout(() => {
        if (autopilotManager.autopilotPort) {
          const reader = autopilotManager.autopilotPort.pipe().pipe();
          reader.simulateParsedPacket(
            mockMavlink.createMockPacket(
              mockMavlink.MSG_IDS.HEARTBEAT,
              generateHeartbeat()
            )
          );
        }
      }, 10);
      
      jest.advanceTimersByTime(50);
      
      // Should reconnect successfully
      expect(mockProcessSend.getMessagesByType('autopilot-connected')).toHaveLength(2);
    });
  });

  describe('Multiple Concurrent Operations', () => {
    test('should handle parameter download while telemetry is active', async () => {
      jest.useFakeTimers();
      
      // Setup connection
      fs.existsSync.mockReturnValue(true);
      
      await autopilotManager.handleConnect();
      
      let reader;
      setTimeout(() => {
        if (autopilotManager.autopilotPort) {
          reader = autopilotManager.autopilotPort.pipe().pipe();
          reader.simulateParsedPacket(
            mockMavlink.createMockPacket(
              mockMavlink.MSG_IDS.HEARTBEAT,
              generateHeartbeat()
            )
          );
        }
      }, 10);
      
      jest.advanceTimersByTime(50);
      
      // Start parameter download
      autopilotManager.downloadParameters();
      
      // Continue sending heartbeats (telemetry)
      const heartbeatInterval = setInterval(() => {
        if (reader) {
          reader.simulateParsedPacket(
            mockMavlink.createMockPacket(
              mockMavlink.MSG_IDS.HEARTBEAT,
              generateHeartbeat()
            )
          );
        }
      }, 1000);
      
      // Send parameter data
      const param = { ...generateParameter(0), paramCount: 1 };
      autopilotManager.parameterProtocolManager.handleTransaction(param);
      
      jest.advanceTimersByTime(1500);
      
      // Both telemetry and parameter download should work
      expect(mockProcessSend.wasTypeSent('heartbeat-data')).toBe(true);
      expect(mockProcessSend.wasTypeSent('download-parameters-success')).toBe(true);
      
      clearInterval(heartbeatInterval);
    });

    test('should handle FTP operations with command execution', async () => {
      jest.useFakeTimers();
      
      // Setup connection
      fs.existsSync.mockReturnValue(true);
      
      await autopilotManager.handleConnect();
      
      setTimeout(() => {
        if (autopilotManager.autopilotPort) {
          const reader = autopilotManager.autopilotPort.pipe().pipe();
          reader.simulateParsedPacket(
            mockMavlink.createMockPacket(
              mockMavlink.MSG_IDS.HEARTBEAT,
              generateHeartbeat()
            )
          );
        }
      }, 10);
      
      jest.advanceTimersByTime(50);
      
      // Start file download
      autopilotManager.downloadFiles(['test.txt']);
      
      // Execute command while FTP is active
      autopilotManager.getVersion();
      
      // Both operations should be sent
      expect(mockMavlink.send).toHaveBeenCalled();
      
      // Simulate FTP completion
      const ftpManager = autopilotManager.mavlinkFtpManager;
      ftpManager.downloadedFiles.push(Buffer.from('File content'));
      
      const ftpMessage = generateFtpMessage(FTP_OPCODES.Ack, 0);
      ftpManager.handleTransaction(ftpMessage);
      
      expect(mockProcessSend.wasTypeSent('files-downloaded')).toBe(true);
    });
  });

  describe('Error Recovery', () => {
    test('should recover from parameter download failure', async () => {
      jest.useFakeTimers();
      
      // Setup connection
      fs.existsSync.mockReturnValue(true);
      
      await autopilotManager.handleConnect();
      
      setTimeout(() => {
        if (autopilotManager.autopilotPort) {
          const reader = autopilotManager.autopilotPort.pipe().pipe();
          reader.simulateParsedPacket(
            mockMavlink.createMockPacket(
              mockMavlink.MSG_IDS.HEARTBEAT,
              generateHeartbeat()
            )
          );
        }
      }, 10);
      
      jest.advanceTimersByTime(50);
      
      // Start parameter download and let it timeout
      autopilotManager.downloadParameters();
      
      // Let it timeout completely
      for (let i = 0; i <= 5; i++) {
        jest.advanceTimersByTime(1500);
      }
      
      expect(mockProcessSend.wasTypeSent('no-parameters-onboard')).toBe(true);
      
      // Should be able to start new operations
      autopilotManager.arm();
      
      const armAck = generateCommandAck(mockMavlink.MAV_CMD.COMPONENT_ARM_DISARM, 0);
      autopilotManager.commandProtocolManager.handleAck(armAck);
      
      expect(mockProcessSend.wasTypeSent('armed')).toBe(true);
    });

    test('should handle FTP errors and continue operations', async () => {
      jest.useFakeTimers();
      
      // Setup connection
      fs.existsSync.mockReturnValue(true);
      
      await autopilotManager.handleConnect();
      
      setTimeout(() => {
        if (autopilotManager.autopilotPort) {
          const reader = autopilotManager.autopilotPort.pipe().pipe();
          reader.simulateParsedPacket(
            mockMavlink.createMockPacket(
              mockMavlink.MSG_IDS.HEARTBEAT,
              generateHeartbeat()
            )
          );
        }
      }, 10);
      
      jest.advanceTimersByTime(50);
      
      // Start file download that will error
      autopilotManager.downloadFiles(['nonexistent.txt']);
      
      // Simulate FTP error
      try {
        autopilotManager.mavlinkFtpManager.handleTransaction({ payload: null });
      } catch (error) {
        // Expected
      }
      
      expect(mockProcessSend.wasTypeSent('ftp-error')).toBe(true);
      
      // Should still be able to execute other commands
      autopilotManager.setMode('manual');
      
      const modeAck = generateCommandAck(mockMavlink.MAV_CMD.DO_SET_MODE, 0);
      autopilotManager.commandProtocolManager.handleAck(modeAck);
      
      expect(mockProcessSend.wasTypeSent('mode-set')).toBe(true);
    });
  });

  describe('State Consistency', () => {
    test('should maintain consistent state across operations', async () => {
      jest.useFakeTimers();
      
      // Setup connection
      fs.existsSync.mockReturnValue(true);
      
      await autopilotManager.handleConnect();
      
      setTimeout(() => {
        if (autopilotManager.autopilotPort) {
          const reader = autopilotManager.autopilotPort.pipe().pipe();
          reader.simulateParsedPacket(
            mockMavlink.createMockPacket(
              mockMavlink.MSG_IDS.HEARTBEAT,
              generateHeartbeat()
            )
          );
        }
      }, 10);
      
      jest.advanceTimersByTime(50);
      
      // Verify all managers are initialized
      expect(autopilotManager.parameterProtocolManager).toBeDefined();
      expect(autopilotManager.mavlinkFtpManager).toBeDefined();
      expect(autopilotManager.commandProtocolManager).toBeDefined();
      expect(autopilotManager.telemetryManager).toBeDefined();
      
      // Perform multiple operations
      autopilotManager.downloadParameters();
      autopilotManager.downloadFiles(['test.txt']);
      autopilotManager.arm();
      
      // All should be active without interfering
      expect(mockMavlink.send).toHaveBeenCalled();
      
      // Cleanup should reset everything
      autopilotManager.cleanupSerialPort();
      
      expect(autopilotManager.autopilotPort).toBeNull();
      expect(autopilotManager.mavlinkFtpManager).toBeNull();
    });
  });

  describe('Real-world Scenarios', () => {
    test('should handle complete flight computer interaction', async () => {
      jest.useFakeTimers();
      
      // 1. Connect to autopilot
      fs.existsSync.mockReturnValue(true);
      
      await autopilotManager.handleConnect();
      
      setTimeout(() => {
        if (autopilotManager.autopilotPort) {
          const reader = autopilotManager.autopilotPort.pipe().pipe();
          reader.simulateParsedPacket(
            mockMavlink.createMockPacket(
              mockMavlink.MSG_IDS.HEARTBEAT,
              generateHeartbeat()
            )
          );
        }
      }, 10);
      
      jest.advanceTimersByTime(50);
      
      // 2. Get autopilot version
      autopilotManager.getVersion();
      
      // 3. Download parameters
      autopilotManager.downloadParameters();
      const param = { ...generateParameter(0), paramCount: 1 };
      autopilotManager.parameterProtocolManager.handleTransaction(param);
      jest.advanceTimersByTime(1500);
      
      // 4. Upload configuration files
      const files = [{ path: 'config.txt', buffer: Buffer.from('config') }];
      autopilotManager.uploadFiles(files);
      
      // 5. List directory
      autopilotManager.listDirectory('/logs');
      
      // 6. Arm and change mode
      autopilotManager.arm();
      const armAck = generateCommandAck(mockMavlink.MAV_CMD.COMPONENT_ARM_DISARM, 0);
      autopilotManager.commandProtocolManager.handleAck(armAck);
      
      autopilotManager.setMode('auto');
      const modeAck = generateCommandAck(mockMavlink.MAV_CMD.DO_SET_MODE, 0);
      autopilotManager.commandProtocolManager.handleAck(modeAck);
      
      // 7. Monitor telemetry (heartbeat continues)
      setTimeout(() => {
        if (autopilotManager.autopilotPort) {
          const reader = autopilotManager.autopilotPort.pipe().pipe();
          reader.simulateParsedPacket(
            mockMavlink.createMockPacket(
              mockMavlink.MSG_IDS.HEARTBEAT,
              generateHeartbeat(10, true) // Auto mode, armed
            )
          );
        }
      }, 100);
      
      jest.advanceTimersByTime(200);
      
      // 8. Disarm
      autopilotManager.disarm();
      const disarmAck = generateCommandAck(mockMavlink.MAV_CMD.COMPONENT_ARM_DISARM, 0);
      autopilotManager.commandProtocolManager.handleAck(disarmAck);
      
      // Verify all operations completed successfully
      expect(mockProcessSend.wasTypeSent('autopilot-connected')).toBe(true);
      expect(mockProcessSend.wasTypeSent('download-parameters-success')).toBe(true);
      expect(mockProcessSend.wasTypeSent('armed')).toBe(true);
      expect(mockProcessSend.wasTypeSent('mode-set')).toBe(true);
      expect(mockProcessSend.wasTypeSent('heartbeat-data')).toBe(true);
      expect(mockProcessSend.wasTypeSent('disarmed')).toBe(true);
    });
  });
});