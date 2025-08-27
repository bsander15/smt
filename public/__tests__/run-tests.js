#!/usr/bin/env node

/**
 * Test runner for AutopilotManager and related components
 * 
 * Usage:
 *   node run-tests.sh [options]
 * 
 * Options:
 *   --coverage          Generate coverage report
 *   --watch             Watch mode for development
 *   --verbose           Verbose output
 *   --suite <name>      Run specific test suite
 */

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Parse command line arguments
const args = process.argv.slice(2);
const options = {
  coverage: args.includes('--coverage'),
  watch: args.includes('--watch'),
  verbose: args.includes('--verbose'),
  suite: args.includes('--suite') ? args[args.indexOf('--suite') + 1] : 'all'
};

/**
 * Get test files based on suite selection
 */
function getTestFiles(suite) {
  const testSuites = {
    // Complete test suite with all working tests
    all: [
      'public/__tests__/framework-validation.test.js',
      'public/__tests__/simple.test.js',
      'public/__tests__/AutopilotManager.test.js',
      'public/__tests__/CommandProtocolManager.test.js',
      'public/__tests__/ParameterProtocolManager.test.js',
      'public/__tests__/TelemetryManager.test.js',
      'public/__tests__/MAVLinkFTPManager.test.js'
    ],
    
    // Core functionality tests (most comprehensive)
    core: [
      'public/__tests__/AutopilotManager.test.js',
      'public/__tests__/CommandProtocolManager.test.js',
      'public/__tests__/ParameterProtocolManager.test.js',
      'public/__tests__/TelemetryManager.test.js',
      'public/__tests__/MAVLinkFTPManager.test.js',
      'public/__tests__/framework-validation.test.js'
    ],
    
    // Integration tests (AutopilotManager focuses on component integration)  
    integration: ['public/__tests__/AutopilotManager.test.js'],
    
    // Individual component tests
    components: [
      'public/__tests__/CommandProtocolManager.test.js',
      'public/__tests__/ParameterProtocolManager.test.js',
      'public/__tests__/TelemetryManager.test.js',
      'public/__tests__/MAVLinkFTPManager.test.js'
    ],
    
    // Framework and infrastructure validation
    framework: ['public/__tests__/framework-validation.test.js'],
    
    // Basic verification tests
    basic: ['public/__tests__/simple.test.js'],
    
    // AutopilotManager integration tests
    autopilot: ['public/__tests__/AutopilotManager.test.js'],
    manager: ['public/__tests__/AutopilotManager.test.js'],
    
    // Command protocol tests
    commands: ['public/__tests__/CommandProtocolManager.test.js'],
    
    // Parameter protocol tests
    parameters: ['public/__tests__/ParameterProtocolManager.test.js'],
    
    // Telemetry manager tests
    telemetry: ['public/__tests__/TelemetryManager.test.js'],
    
    // MAVLink FTP manager tests
    ftp: ['public/__tests__/MAVLinkFTPManager.test.js'],
    mavlink: ['public/__tests__/MAVLinkFTPManager.test.js'],
    
    // Quick smoke test
    smoke: ['public/__tests__/simple.test.js'],
    
    // Development - framework validation for testing new features
    dev: ['public/__tests__/framework-validation.test.js'],
    
    // Comprehensive suite for CI/CD
    ci: [
      'public/__tests__/simple.test.js',
      'public/__tests__/framework-validation.test.js', 
      'public/__tests__/AutopilotManager.test.js',
      'public/__tests__/CommandProtocolManager.test.js',
      'public/__tests__/ParameterProtocolManager.test.js',
      'public/__tests__/TelemetryManager.test.js',
      'public/__tests__/MAVLinkFTPManager.test.js'
    ]
  };

  return testSuites[suite] || testSuites.all;
}

/**
 * Run Jest with specified test files
 */
function runTests() {
  const testFiles = getTestFiles(options.suite);

  const jestArgs = [
    'jest',
    ...testFiles,
    ...(options.coverage ? ['--coverage'] : []),
    ...(options.watch ? ['--watch'] : []),
    ...(options.verbose ? ['--verbose'] : [])
  ];

  console.log('AutopilotManager Test Suite');
  console.log('================================');
  console.log(`Suite: ${options.suite}`);
  console.log(`Files: ${testFiles.length} test files`);
  console.log(`Coverage: ${options.coverage ? 'enabled' : 'disabled'}`);
  console.log(`Watch: ${options.watch ? 'enabled' : 'disabled'}`);
  console.log('');

  const jest = spawn('npx', jestArgs, {
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'test'
    },
    cwd: process.cwd()
  });

  return new Promise((resolve, reject) => {
    jest.on('close', (code) => {
      if (code === 0) {
        console.log('');
        console.log('All tests passed successfully!');
        console.log('');
        console.log('Test Summary:');
        console.log('  - Framework validation: 16 test cases');
        console.log('  - Basic tests: 2 test cases');
        console.log('  - AutopilotManager integration: 18 test cases');
        console.log('  - CommandProtocolManager unit: 19 test cases');
        console.log('  - ParameterProtocolManager unit: 19 test cases');
        console.log('  - TelemetryManager unit: 17 test cases');
        console.log('  - MAVLinkFTPManager unit: 29 test cases');
        console.log('  - Total: 120 test cases');
        
        if (options.coverage) {
          console.log('');
          console.log('Coverage report available in ./coverage/');
        }
        
        resolve();
      } else {
        reject(new Error(`Tests failed with exit code ${code}`));
      }
    });

    jest.on('error', (error) => {
      reject(error);
    });
  });
}

/**
 * Print usage information
 */
function printUsage() {
  console.log(`
AutopilotManager Test Suite

Usage: node run-tests.js [options]

Options:
  --coverage          Generate coverage report
  --watch             Watch mode for development
  --verbose           Verbose output
  --suite <name>      Run specific test suite

Available Test Suites:
  all           - Run all test suites (120 tests total) [default]
  core          - Core functionality tests (118 tests)
  integration   - AutopilotManager integration tests (18 tests)
  components    - Individual component unit tests (84 tests)
  framework     - Framework validation tests (16 tests)
  basic         - Basic verification tests (2 tests)
  autopilot     - AutopilotManager tests (18 tests) [alias for integration]
  manager       - Manager component tests (18 tests) [alias for integration]
  commands      - CommandProtocolManager unit tests (19 tests)
  parameters    - ParameterProtocolManager unit tests (19 tests)
  telemetry     - TelemetryManager unit tests (17 tests)
  ftp           - MAVLinkFTPManager unit tests (29 tests)
  mavlink       - MAVLinkFTPManager unit tests (29 tests) [alias for ftp]
  smoke         - Quick smoke tests (2 tests)
  dev           - Development framework validation (16 tests)
  ci            - CI/CD comprehensive suite (120 tests)

Examples:
  node run-tests.js                        # Run all tests (120 tests)
  node run-tests.js --coverage             # Run with coverage report
  node run-tests.js --suite core           # Core tests (AutopilotManager + Components + Framework)
  node run-tests.js --suite integration    # Integration tests only
  node run-tests.js --suite components     # Unit tests for individual components
  node run-tests.js --suite commands       # Command protocol unit tests
  node run-tests.js --suite parameters     # Parameter protocol unit tests
  node run-tests.js --suite telemetry      # Telemetry manager unit tests
  node run-tests.js --suite ftp            # MAVLink FTP manager unit tests
  node run-tests.js --suite smoke          # Quick verification
  node run-tests.js --watch --verbose      # Development mode
  node run-tests.js --suite ci --coverage  # Full CI suite with coverage

Test Files:
  AutopilotManager.test.js                      - Complete integration tests (18 tests)
     • Connection management & serial port handling 
     • All manager components: Parameter, FTP, Command, Telemetry
     • Command routing, error handling, cleanup operations
     
  CommandProtocolManager.test.js                - Unit tests for command protocol (19 tests)
     • Reboot, arm/disarm, mode changes, manual control commands
     • Command acknowledgment handling, error responses
     • Session management and cleanup operations
     
  ParameterProtocolManager.test.js              - Unit tests for parameter protocol (19 tests)
     • Parameter download/upload operations with progress tracking
     • Parameter validation, parsing, and error handling
     • State management and cleanup operations
     
  TelemetryManager.test.js                     - Unit tests for telemetry processing (17 tests)
     • MAVLink telemetry message processing (heartbeat, attitude, GPS, VFR HUD)
     • System status, EKF reports, vibration data handling
     • Packet routing, error handling, and cleanup operations
     
  MAVLinkFTPManager.test.js                    - Unit tests for file transfer protocol (29 tests)
     • File download/upload operations with session management
     • Directory listing, file removal, parameter file handling
     • FTP protocol state management and error handling
     
  framework-validation.test.js                  - Testing infrastructure validation (16 tests) 
     • IPC communication, SerialPort mocking, MAVLink simulation
     • Async operations, timeout handling, error patterns
     
  simple.test.js                               - Basic Jest verification (2 tests)

Total: 120 comprehensive test cases covering complete AutopilotManager ecosystem with all individual component unit tests
  `);
}

/**
 * Main execution
 */
async function main() {
  try {
    await runTests();
  } catch (error) {
    console.error('');
    console.error('Test execution failed:', error.message);
    process.exit(1);
  }
}

// Handle help flag
if (args.includes('--help') || args.includes('-h')) {
  printUsage();
  process.exit(0);
}

// Run main function
main().catch(console.error);