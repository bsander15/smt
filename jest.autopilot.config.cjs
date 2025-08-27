/**
 * Jest configuration specifically for AutopilotManager and related component tests
 * Supports ES modules while maintaining compatibility with the project structure
 */

module.exports = {
  // Use Node environment for autopilot tests (not browser/jsdom)
  testEnvironment: 'node',
  
  // Transform ES modules to CommonJS for Jest
  transform: {
    '^.+\\.js$': ['babel-jest', {
      presets: [['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }]]
    }]
  },
  
  // Ignore node_modules except for specific packages that need transformation  
  transformIgnorePatterns: [
    'node_modules/(?!(node-mavlink)/)'
  ],
  
  // Setup files
  setupFilesAfterEnv: ['<rootDir>/public/__tests__/setup.js'],
  
  // Test file patterns - only autopilot related tests
  testMatch: [
    '<rootDir>/public/__tests__/**/*.test.js'
  ],
  
  // Coverage configuration
  collectCoverageFrom: [
    'public/*.js',
    'public/mav-ftp/*.js',
    '!public/electron.js',
    '!public/__tests__/**',
    '!**/node_modules/**'
  ],
  
  // Coverage thresholds
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 80,
      lines: 80,
      statements: 80
    }
  },
  
  // Clear mocks between tests
  clearMocks: true,
  
  // Timeout for tests
  testTimeout: 10000,
  
  // Module file extensions
  moduleFileExtensions: ['js', 'json'],
  
  // Mock problematic modules  
  moduleNameMapper: {
    '^serialport$': '<rootDir>/public/__tests__/mocks/mockSerialPort.js'
    // node-mavlink is mocked in individual test files with jest.mock()
  }
};