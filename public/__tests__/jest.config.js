export default {
  // Test environment
  testEnvironment: 'node',
  
  // Setup files
  setupFilesAfterEnv: ['<rootDir>/setup.js'],
  
  // Enable ES modules
  preset: null,
  extensionsToTreatAsEsm: ['.js'],
  globals: {
    'ts-jest': {
      useESM: true
    }
  },
  
  // Module file extensions
  moduleFileExtensions: ['js', 'mjs'],
  
  // Transform configuration for ES modules
  transform: {
    '^.+\\.m?js$': ['babel-jest', {
      presets: [
        ['@babel/preset-env', {
          targets: { node: 'current' },
          modules: false // Keep ES modules
        }]
      ]
    }]
  },
  
  // Module name mapping for cleaner imports
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/../$1',
    '^@mocks/(.*)$': '<rootDir>/mocks/$1'
  },
  
  // Test file patterns
  testMatch: [
    '<rootDir>/**/*.test.js',
    '<rootDir>/**/*.spec.js'
  ],
  
  // Files to ignore
  testPathIgnorePatterns: [
    '/node_modules/',
    '/build/',
    '/dist/'
  ],
  
  // Coverage configuration
  collectCoverage: true,
  coverageDirectory: '<rootDir>/coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  
  // Files to include in coverage
  collectCoverageFrom: [
    '<rootDir>/../*.js',
    '<rootDir>/../**/*.js',
    '!<rootDir>/../node_modules/**',
    '!<rootDir>/../build/**',
    '!<rootDir>/../dist/**',
    '!<rootDir>/**',
    '!**/*.config.js',
    '!**/electron.js'
  ],
  
  // Coverage thresholds
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70
    }
  },
  
  // Verbose output
  verbose: true,
  
  // Clear mocks between tests
  clearMocks: true,
  
  // Restore mocks after each test
  restoreMocks: true,
  
  // Module directories
  moduleDirectories: ['node_modules', '<rootDir>'],
  
  // Timeout for tests
  testTimeout: 10000,
  
  // Detect open handles
  detectOpenHandles: true,
  
  // Force exit after tests complete
  forceExit: true
};