# Software Maintenance Tool (SMT)

A comprehensive Electron-based desktop application for managing software and firmware on UAS.

## Overview

The Software Maintenance Tool is an integrated platform that allows users to:
- Manage autopilot firmware and avionics software
- Configure aircraft parameters and settings
- Perform Acceptance Test Procedures (ATP)
- Handle parameter files and version control
- Upload and manage Lua scripts
- Interface with various aircraft subsystems

## Architecture

### Technology Stack
- **Frontend**: React 18 with Redux Toolkit for state management
- **Desktop Framework**: Electron 28
- **UI Framework**: Material-UI (MUI) with Tailwind CSS
- **3D Visualization**: Three.js with React Three Fiber
- **Communication**: MAVLink protocol via node-mavlink
- **Version Control**: Git integration for parameter management
- **Testing**: Jest with custom test suites

### Key Components

#### Main Application Structure
- **Main Process**: `public/electron.js` - Handles system-level operations, IPC communication, and autopilot process management
- **Renderer Process**: `src/App.js` - Main React application with navigation and component routing
- **Autopilot Handler**: `public/autopilotHandlerProcess.js` - Dedicated process for MAVLink communication

#### Core Modules
1. **Firmware Management** (`src/components/firmware/`)
   - Package uploading and installation
   - MetaPackage handling for firmware releases
   - Support for multiple board types (autopilot, STM32-based modules)

2. **Parameter Management** (`src/components/parameters/`)
   - Parameter file editing and validation
   - Git-based version control integration
   - Merge request creation and management

3. **Configuration** (`src/components/configure/`)
   - Aircraft configuration and metadata management
   - Lua script management
   - Real-time parameter adjustment

4. **ATP (Acceptance Test Procedures)** (`src/components/atp/`)
   - Automated testing workflows
   - 3D aircraft visualization
   - Sensor calibration and validation
   - PDF report generation

#### Communication Layer
- **MAVLink Protocol**: Real-time communication with autopilot systems
- **Serial Port**: Direct hardware communication
- **FTP over MAVLink**: File transfer capabilities
- **GitLab Integration**: Automated parameter repository management

## Features

### Aircraft Management
- Multi-aircraft support with configurable metadata
- Automatic detection of connected autopilot systems
- Real-time telemetry monitoring (attitude, GPS, system status)
- Module version detection and compatibility checking

### Firmware Operations
- **Autopilot Firmware**: ArduPilot-based firmware upload with progress tracking
- **STM32 Modules**: Support for Air Data Module, VMS Controller, and Power Controller
- **Lua Scripts**: Upload, management, and deletion of custom scripts
- **Package Management**: Integrated package system with version control

### Parameter Management
- **File-based Configuration**: Structured parameter files by aircraft type and configuration
- **Git Integration**: Automatic synchronization with parameter repository
- **Merge Requests**: Built-in code review workflow
- **Parameter Validation**: Type inference and validation for MAVLink parameters

### Testing and Validation
- **ATP Workflows**: Step-by-step acceptance testing procedures
- **Surface Testing**: Manual control surface validation
- **Sensor Calibration**: IMU, compass, and other sensor setup
- **3D Visualization**: Real-time aircraft orientation display
- **PDF Reports**: Automated test report generation

### Development Tools
- **Hot Reload**: Development server with live reloading
- **Test Suites**: Comprehensive testing framework with coverage reports
- **Build System**: Cross-platform builds for Linux, Windows, and macOS
- **Auto-Update**: Integrated update mechanism with GitLab releases

## Installation

### Prerequisites
- Node.js 16+ 
- npm or yarn
- Git (for parameter management)
- VPN access GitLab (for online features)

### Development Setup
```bash
# Clone the repository
git clone <repository-url>
cd software-maintenance-tool

# Install dependencies
npm install

# Start development server
npm run dev
```

### Production Build
```bash
# Build for current platform
npm run build:linux    # Linux AppImage
npm run build:windows  # Windows NSIS installer

# The built application will be in the dist/ directory
```

## Usage

### First Run
1. Launch the application
2. Connect to aircraft via USB/serial
3. Configure aircraft metadata (type, configuration, serial number)
4. Application will automatically sync parameter repository (VPN required)

### Main Workflows

#### Firmware Update
1. Navigate to "Firmware" tab
2. Select target firmware package
3. Follow upload progress
4. System automatically reconnects post-update

#### Parameter Configuration
1. Connect to aircraft
2. Navigate to "Configure" tab  
3. Download current parameters
4. Modify as needed
5. Upload back to aircraft or save to file

#### ATP Execution
1. Ensure aircraft is connected and configured
2. Navigate to "ATP" tab
3. Follow guided test procedures
4. Generate PDF report upon completion

### Parameter Files
The application manages parameter files in a structured format:
```
params/
├── rf102/          # Aircraft type
│   └── 100/        # Configuration number
│       └── autopilot/
│           ├── bootstrap.param
│           └── vehicles/
│               └── sn1001.param
```

## Scripts

### Development
- `npm run dev` - Start development server with hot reload
- `npm start` - Start React development server only
- `npm run electron` - Start Electron in development mode

### Testing
- `npm run test:autopilot` - Run core autopilot tests

### Building
- `npm run build:linux` - Build Linux AppImage
- `npm run build:windows` - Build Windows installer

## Configuration

### Environment Variables
- `NODE_ENV` - Development/production mode
- GitLab authentication tokens (managed automatically)

### Aircraft Types Supported
- RF102, RF103, RF205, RF300, RF303, RF305
- Various configuration numbers per aircraft type
- Extensible metadata system for new aircraft

### Hardware Compatibility
- **Autopilot**: ArduPilot-compatible flight controllers
- **Debuggers**: ST-Link for STM32 programming
- **Communication**: USB serial, MAVLink over serial/UDP

## Troubleshooting

### Common Issues
1. **VPN Connection**: Many features require VPN access to GitLab
2. **Driver Issues**: Ensure ST-Link drivers are installed for STM32 programming
3. **Permission Issues**: On Linux, ensure user is in dialout group for serial access
4. **Autopilot Detection**: Try unplugging/reconnecting USB if not detected

