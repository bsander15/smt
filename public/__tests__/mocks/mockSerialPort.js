import { EventEmitter } from 'events';

export class MockSerialPort extends EventEmitter {
  constructor(options = {}) {
    super();
    this.path = options.path || '/dev/ttyUSB0';
    this.baudRate = options.baudRate || 115200;
    this.isOpen = false;
    this.writeBuffer = [];
    this.readBuffer = [];
    
    // Simulate async port opening
    setTimeout(() => {
      this.isOpen = true;
      this.emit('open');
    }, 0);
  }

  write(data, callback) {
    this.writeBuffer.push(data);
    if (callback) {
      setTimeout(() => callback(null), 0);
    }
    return true;
  }

  close(callback) {
    this.isOpen = false;
    this.emit('close');
    if (callback) {
      setTimeout(() => callback(null), 0);
    }
  }

  pipe(stream) {
    // Return a mock stream that can be piped
    return new MockStream(this);
  }

  // Helper method for tests to simulate incoming data
  simulateData(data) {
    this.emit('data', data);
  }

  // Helper method to get written data
  getWrittenData() {
    return this.writeBuffer;
  }

  // Helper to clear buffers
  clearBuffers() {
    this.writeBuffer = [];
    this.readBuffer = [];
  }

  static list() {
    return Promise.resolve([
      { path: '/dev/ttyUSB0', manufacturer: 'Arduino', serialNumber: '12345' },
      { path: '/dev/ttyUSB1', manufacturer: 'FTDI', serialNumber: '67890' }
    ]);
  }
}

export class MockStream extends EventEmitter {
  constructor(port) {
    super();
    this.port = port;
  }

  pipe(nextStream) {
    // Chain streams for mavlink packet processing
    this.nextStream = nextStream;
    return nextStream;
  }

  write(data) {
    if (this.nextStream) {
      this.nextStream.emit('data', data);
    }
  }

  // Helper to simulate parsed packet
  simulateParsedPacket(packet) {
    this.emit('data', packet);
  }
}

export class MockMavLinkPacketSplitter extends MockStream {
  constructor() {
    super();
  }
}

export class MockMavLinkPacketParser extends MockStream {
  constructor() {
    super();
  }
}

// Mock SerialPort module
export const SerialPort = MockSerialPort;