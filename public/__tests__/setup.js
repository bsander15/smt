// Test setup and configuration
import '@testing-library/jest-dom';

// Global test configuration
global.console = {
  ...console,
  // Suppress console logs during tests unless explicitly enabled
  log: process.env.VERBOSE_TESTS ? console.log : jest.fn(),
  warn: process.env.VERBOSE_TESTS ? console.warn : jest.fn(),
  error: process.env.VERBOSE_TESTS ? console.error : jest.fn(),
};

// Mock timers by default for consistent testing
jest.useFakeTimers = jest.fn();

// Global beforeEach for all tests
beforeEach(() => {
  // Clear all timers before each test
  jest.clearAllTimers();
  
  // Reset all modules to ensure clean state
  jest.resetModules();
});

// Global afterEach for all tests
afterEach(() => {
  // Clear all timers after each test
  jest.clearAllTimers();
  
  // Restore real timers if they were mocked
  if (jest.isMockFunction(setTimeout)) {
    jest.useRealTimers();
  }
});

// Mock process.send globally since we're testing IPC communication
if (!global.process.send) {
  global.process.send = jest.fn();
}

// Increase timeout for integration tests
jest.setTimeout(10000);

// Configure Jest to handle ES modules properly
export default {};