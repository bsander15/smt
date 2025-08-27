import React, { useState, useEffect } from "react";
import { 
  HiExclamation, 
  HiInformationCircle, 
  HiQuestionMarkCircle,
  HiX,
  HiCheck
} from "react-icons/hi";
import { FiBarChart2 } from "react-icons/fi";
import { GiVibratingBall } from "react-icons/gi";
import { BsBattery, BsCompass } from "react-icons/bs";
import { PiEngineBold } from "react-icons/pi";
import {
  BatteryWarningDialog,
  ArmConfirmationDialog,
  MotorTestConfirmationDialog,
  PostMotorTestDisarmDialog,
  ESCTemperatureCheckDialog,
  PropDirectionConfirmationDialog,
  SafetyConfirmationDialog,
  MotorHelpDialog
} from "../dialogs/index.js";

// Motor test phase constants
const MOTOR_TEST_PHASE = {
  IDLE: null,
  INITIAL: 'initial',
  RAMPING: 'ramping', 
  HOLD: 'hold',
  COMPLETE: 'complete',
  AWAITING_DISARM: 'awaiting_disarm',
};

export default function Motor({ onPass, onFail, onDataCollection }) {
  const [showHelp, setShowHelp] = useState(false);
  const [isTestingMotor, setIsTestingMotor] = useState(false);
  const [isArming, setIsArming] = useState(false);
  const [isDisarming, setIsDisarming] = useState(false);
  
  // Safety confirmation state
  const [showSafetyDialog, setShowSafetyDialog] = useState(true);
  const [safetyConfirmed, setSafetyConfirmed] = useState(false);
  
  // Arm confirmation state
  const [showArmConfirmation, setShowArmConfirmation] = useState(false);
  
  // Motor test confirmation state
  const [showMotorTestConfirmation, setShowMotorTestConfirmation] = useState(false);
  
  // Prop direction confirmation state
  const [showPropDirectionDialog, setShowPropDirectionDialog] = useState(false);
  
  // Post motor test disarm dialog state
  const [showPostMotorTestDisarmDialog, setShowPostMotorTestDisarmDialog] = useState(false);
  
  // ESC temperature check state
  const [showESCTemperatureDialog, setShowESCTemperatureDialog] = useState(false);
  const [escTemperatureCheckComplete, setEscTemperatureCheckComplete] = useState(false);
  const [escTemperatureCheckFailed, setEscTemperatureCheckFailed] = useState(false);
  
  // Motor test phases state
  const [motorTestPhase, setMotorTestPhase] = useState(MOTOR_TEST_PHASE.IDLE);
  const [motorTestTimer, setMotorTestTimer] = useState(null);
  const [currentThrottleValue, setCurrentThrottleValue] = useState(0);
  
  // Motor test averages (calculated after test completion)
  const [motorTestAverages, setMotorTestAverages] = useState(null);
  
  // Battery warning state
  const [showBatteryWarning, setShowBatteryWarning] = useState(false);
  const [batteryCheckComplete, setBatteryCheckComplete] = useState(false);

  // Telemetry monitoring state
  const [ekfData, setEkfData] = useState({
    velocityVariance: null,
    horizontalPositionVariance: null,
    verticalPositionVariance: null,
    compassVariance: null,
  });
  const [vibrationData, setVibrationData] = useState({
    x: null,
    y: null,
    z: null,
  });
  const [batteryVoltage, setBatteryVoltage] = useState(null);
  const [compassHeading, setCompassHeading] = useState(null);
  const [isArmed, setIsArmed] = useState(false);

  // Flight mode state
  const [flightMode, setFlightMode] = useState(null);

  // Motor test data for verification
  const [motorData, setMotorData] = useState({
    maxRPM: null,
    responseTime: null,
    directionTest: null,
  });

  // Motor test monitoring state
  const [baselineCompassHeading, setBaselineCompassHeading] = useState(null);
  const [testFailures, setTestFailures] = useState({
    ekf: {
      velocityVariance: false,
      horizontalPositionVariance: false,
      verticalPositionVariance: false,
      compassVariance: false,
    },
    vibration: {
      x: false,
      y: false,
      z: false,
    },
    compassHeading: false,
    batteryVoltage: false,
  });


  // Listen for EKF variance reports
  useEffect(() => {
    const handleEkfStatusReport = (_, data) => {
      setEkfData({
        velocityVariance: data.velocityVariance,
        horizontalPositionVariance: data.horizontalPositionVariance,
        verticalPositionVariance: data.verticalPositionVariance,
        compassVariance: data.compassVariance,
      });
    };

    window.electronAPI.onEkfStatusReport(handleEkfStatusReport);

    // Cleanup on unmount
    return () => {
      window.electronAPI.offEkfStatusReport(handleEkfStatusReport);
      setEkfData({
        velocityVariance: null,
        horizontalPositionVariance: null,
        verticalPositionVariance: null,
        compassVariance: null,
      });
    };
  }, []);

  // Listen for vibration data
  useEffect(() => {
    const handleVibration = (_, data) => {
      setVibrationData({
        x: data.x,
        y: data.y,
        z: data.z,
      });
    };

    window.electronAPI.onVibration(handleVibration);

    // Cleanup on unmount
    return () => {
      window.electronAPI.offVibration(handleVibration);
      setVibrationData({
        x: null,
        y: null,
        z: null,
      });
    };
  }, []);

  // Listen for battery voltage from sys-status
  useEffect(() => {
    const handleSysStatus = (_, data) => {
      setBatteryVoltage(data.voltageBattery);
    };

    window.electronAPI.onSysStatus(handleSysStatus);

    // Cleanup on unmount
    return () => {
      window.electronAPI.offSysStatus(handleSysStatus);
      setBatteryVoltage(null);
    };
  }, []);

  // Listen for compass heading from VFR HUD
  useEffect(() => {
    const handleVfrHud = (_, data) => {
      setCompassHeading(data.heading);
    };

    window.electronAPI.onVfrHud(handleVfrHud);

    // Cleanup on unmount
    return () => {
      window.electronAPI.offVfrHud(handleVfrHud);
      setCompassHeading(null);
    };
  }, []);

  // Listen for armed status from heartbeat data
  useEffect(() => {
    const handleHeartbeatData = (_, data) => {
      const armed = data.isArmed || false;
      
      if (isArming && armed) {
        setIsArming(false);
        console.log("setting isArming to false");
      }
      if (isDisarming && !armed) {
        setIsDisarming(false);
      }
      console.log("setting isArmed to", armed);
      setIsArmed(armed);

      // Also handle flight mode updates
      if (data.mode) {
        setFlightMode(data.mode);
      }
    };

    window.electronAPI.onHeartbeatData(handleHeartbeatData);

    // Cleanup on unmount
    return () => {
      window.electronAPI.offHeartbeatData(handleHeartbeatData);
      setIsArmed(false);
      setFlightMode(null);
    };
  }, [isArming, isDisarming]);

  // Effect to show disarm dialog when motor test completes
  useEffect(() => {
    if (motorTestPhase === MOTOR_TEST_PHASE.AWAITING_DISARM && isArmed) {
      setShowPostMotorTestDisarmDialog(true);
    }
  }, [motorTestPhase, isArmed]);

  // Separate effect to handle disarm detection after dialog-initiated disarm
  useEffect(() => {
    if (showPostMotorTestDisarmDialog && !isArmed) {
      setShowPostMotorTestDisarmDialog(false);
      setMotorTestPhase(MOTOR_TEST_PHASE.IDLE);
      setTimeout(() => {
        setShowESCTemperatureDialog(true);
      }, 1000);
    } else if (motorTestPhase && motorTestPhase !== MOTOR_TEST_PHASE.AWAITING_DISARM && !isArmed) {
      // Motor test was interrupted - clean up but don't complete
      setIsTestingMotor(false);
      setMotorTestPhase(MOTOR_TEST_PHASE.IDLE);
      setCurrentThrottleValue(0);
      if (motorTestTimer) {
        clearInterval(motorTestTimer);
        setMotorTestTimer(null);
      }
    }
  }, [isArmed, motorTestPhase, motorTestTimer, showPostMotorTestDisarmDialog]);

  // Monitor EKF values during motor testing
  useEffect(() => {
    if (isTestingMotor && ekfData) {
      const failures = { ...testFailures };
      let hasNewFailures = false;

      // Check velocity variance
      if (ekfData.velocityVariance !== null && ekfData.velocityVariance > 0.5) {
        if (!failures.ekf.velocityVariance) {
          failures.ekf.velocityVariance = true;
          hasNewFailures = true;
        }
      }

      // Check horizontal position variance
      if (ekfData.horizontalPositionVariance !== null && ekfData.horizontalPositionVariance > 0.5) {
        if (!failures.ekf.horizontalPositionVariance) {
          failures.ekf.horizontalPositionVariance = true;
          hasNewFailures = true;
        }
      }

      // Check vertical position variance
      if (ekfData.verticalPositionVariance !== null && ekfData.verticalPositionVariance > 0.5) {
        if (!failures.ekf.verticalPositionVariance) {
          failures.ekf.verticalPositionVariance = true;
          hasNewFailures = true;
        }
      }

      // Check compass variance
      if (ekfData.compassVariance !== null && ekfData.compassVariance > 0.5) {
        if (!failures.ekf.compassVariance) {
          failures.ekf.compassVariance = true;
          hasNewFailures = true;
        }
      }

      if (hasNewFailures) {
        setTestFailures(failures);
      }
    }
  }, [isTestingMotor, ekfData, testFailures]);

  // Monitor vibration values during motor testing
  useEffect(() => {
    if (isTestingMotor && vibrationData) {
      const failures = { ...testFailures };
      let hasNewFailures = false;

      // Check X-axis vibration
      if (vibrationData.x !== null && Math.abs(vibrationData.x) > 30) {
        if (!failures.vibration.x) {
          failures.vibration.x = true;
          hasNewFailures = true;
        }
      }

      // Check Y-axis vibration
      if (vibrationData.y !== null && Math.abs(vibrationData.y) > 30) {
        if (!failures.vibration.y) {
          failures.vibration.y = true;
          hasNewFailures = true;
        }
      }

      // Check Z-axis vibration
      if (vibrationData.z !== null && Math.abs(vibrationData.z) > 30) {
        if (!failures.vibration.z) {
          failures.vibration.z = true;
          hasNewFailures = true;
        }
      }

      if (hasNewFailures) {
        setTestFailures(failures);
      }
    }
  }, [isTestingMotor, vibrationData, testFailures]);

  // Monitor compass heading during motor testing
  useEffect(() => {
    if (isTestingMotor && baselineCompassHeading !== null && compassHeading !== null) {
      const headingDifference = Math.abs(compassHeading - baselineCompassHeading);
      // Handle wrap-around at 0/360 degrees - find the shortest angular distance
      const adjustedDifference = Math.min(headingDifference, 360 - headingDifference);
      
      if (adjustedDifference > 5 && !testFailures.compassHeading) {
        setTestFailures(prev => ({
          ...prev,
          compassHeading: true
        }));
      }
    }
  }, [isTestingMotor, baselineCompassHeading, compassHeading, testFailures.compassHeading]);

  // Monitor battery voltage during motor testing
  useEffect(() => {
    if (isTestingMotor && batteryVoltage !== null) {
      if (batteryVoltage < 50000 && !testFailures.batteryVoltage) { // 50V in millivolts
        setTestFailures(prev => ({
          ...prev,
          batteryVoltage: true
        }));
      }
    }
  }, [isTestingMotor, batteryVoltage, testFailures.batteryVoltage]);

  const updateMotorData = (data) => {
    const updatedData = { ...motorData, ...data };
    
    setMotorData(updatedData);
    if (onDataCollection) {
      // Only send averages and maximums data for verification
      const verificationData = {};
      
      // Include averages and maximums if they exist (this is what we need)
      if (updatedData.averages) {
        verificationData.averages = updatedData.averages;
      }
      
      if (updatedData.maximums) {
        verificationData.maximums = updatedData.maximums;
      }
      
      // Only send verification data if we have meaningful motor test data
      if (verificationData.averages || verificationData.maximums) {
        onDataCollection(verificationData);
      }
    }
  };

  // Check battery voltage after safety confirmation
  useEffect(() => {
    if (safetyConfirmed && !batteryCheckComplete) {
      // Check battery voltage once safety is confirmed
      if (batteryVoltage !== null) {
        if (batteryVoltage < 50000) { // 50V in millivolts
          setShowBatteryWarning(true);
        } else {
          setBatteryCheckComplete(true);
        }
      }
    }
  }, [safetyConfirmed, batteryVoltage, batteryCheckComplete]);

  // Monitor battery voltage continuously after safety confirmation
  useEffect(() => {
    if (safetyConfirmed && batteryVoltage !== null && batteryVoltage >= 50000) {
      setBatteryCheckComplete(true);
      setShowBatteryWarning(false);
    }
  }, [safetyConfirmed, batteryVoltage]);

  // Safety confirmation handlers
  const handleSafetyConfirm = () => {
    setSafetyConfirmed(true);
    setShowSafetyDialog(false);
  };

  const handleSafetyCancel = () => {
    setShowSafetyDialog(false);
    // Go back to previous step or exit motor testing
    onFail();
  };

  // Battery warning handlers
  const handleBatteryWarningClose = () => {
    setShowBatteryWarning(false);
  };

  // Arm confirmation handlers
  const handleArmRequest = () => {
    setShowArmConfirmation(true);
  };

  const handleArmConfirm = async () => {
    setShowArmConfirmation(false);
    await armAircraft();
  };

  const handleArmCancel = () => {
    setShowArmConfirmation(false);
  };

  // Motor test confirmation handlers
  const handleMotorTestRequest = () => {
    setShowMotorTestConfirmation(true);
  };

  const handleMotorTestConfirm = () => {
    setShowMotorTestConfirmation(false);
    testMotor();
  };

  const handleMotorTestCancel = () => {
    setShowMotorTestConfirmation(false);
  };

  const armAircraft = async () => {
    setIsArming(true);
    try {
      await window.electronAPI.arm();
      
      // Timeout fallback in case heartbeat doesn't confirm
      setTimeout(() => {
        setIsArming(false);
      }, 5000); // 5 second timeout
    } catch (error) {
      console.error("Failed to send arm command:", error);
      // Only clear loading state on error
      setIsArming(false);
    }
  };

  const disarmAircraft = async () => {
    setIsDisarming(true);
    try {
      await window.electronAPI.disarm();
      
      // Timeout fallback in case heartbeat doesn't confirm
      setTimeout(() => {
        setIsDisarming(false);
      }, 5000); // 5 second timeout
    } catch (error) {
      console.error("Failed to send disarm command:", error);
      // Only clear loading state on error
      setIsDisarming(false);
    }
  };

  const testMotor = async () => {
    // Record baseline compass heading before starting test
    if (compassHeading !== null) {
      setBaselineCompassHeading(compassHeading);
    }

    // Reset test failures for new test
    setTestFailures({
      ekf: {
        velocityVariance: false,
        horizontalPositionVariance: false,
        verticalPositionVariance: false,
        compassVariance: false,
      },
      vibration: {
        x: false,
        y: false,
        z: false,
      },
      compassHeading: false,
      batteryVoltage: false,
    });


    // Reset motor test averages
    setMotorTestAverages(null);

    // Reset dialog states
    setShowPostMotorTestDisarmDialog(false);
    setEscTemperatureCheckComplete(false);
    setEscTemperatureCheckFailed(false);

    setIsTestingMotor(true);
    setMotorTestPhase(MOTOR_TEST_PHASE.INITIAL);
    setCurrentThrottleValue(70);
    
    try {
      // Start initial phase - send throttle 10 every second
      const initialTimer = setInterval(async () => {
        try {
          await window.electronAPI.manualControl('throttle', 70);
        } catch (error) {
          console.error("Failed to send manual control:", error);
        }
      }, 1000);
      
      setMotorTestTimer(initialTimer);
      
      // Show prop direction dialog after a brief delay
      setTimeout(() => {
        setShowPropDirectionDialog(true);
      }, 2000);
      
    } catch (error) {
      console.error("Motor test failed:", error);
      setIsTestingMotor(false);
      setMotorTestPhase(MOTOR_TEST_PHASE.IDLE);
    }
  };

  const handlePropDirectionConfirm = async () => {
    setShowPropDirectionDialog(false);
    
    // Clear initial timer
    if (motorTestTimer) {
      clearInterval(motorTestTimer);
    }
    
    // Start ramping phase
    setMotorTestPhase(MOTOR_TEST_PHASE.RAMPING);
    
    try {
      // Ramp from 10 to 1000 over 1 second (99 steps, ~10ms each)
      const rampSteps = 99;
      const rampDuration = 1000; // 1 second
      const stepInterval = rampDuration / rampSteps;
      const throttleIncrement = (1000 - 70) / rampSteps;
      
      let currentStep = 0;
      let currentThrottle = 70;
      
      const rampTimer = setInterval(async () => {
        currentStep++;
        currentThrottle = 70 + (throttleIncrement * currentStep);
        
        try {
          await window.electronAPI.manualControl('throttle', Math.round(currentThrottle));
          setCurrentThrottleValue(Math.round(currentThrottle));
        } catch (error) {
          console.error("Failed to send manual control during ramp:", error);
        }
        
        if (currentStep >= rampSteps) {
          clearInterval(rampTimer);
          startHoldPhase();
        }
      }, stepInterval);
      
      setMotorTestTimer(rampTimer);
      
    } catch (error) {
      console.error("Failed during ramp phase:", error);
      stopMotorTest();
    }
  };

  const startHoldPhase = (holdValue = 1000) => {
    setMotorTestPhase(MOTOR_TEST_PHASE.HOLD);
    setCurrentThrottleValue(holdValue);
    
    // Send throttle 1000 every 100ms during hold phase for consistent control
    const holdTimer = setInterval(async () => {
      try {
        await window.electronAPI.manualControl('throttle', holdValue);
      } catch (error) {
        console.error("Failed to send manual control during hold:", error);
      }
    }, 100);
    
    setMotorTestTimer(holdTimer);
    
    // Hold for 5 seconds, then complete test
    setTimeout(() => {
      completeMotorTest();
    }, 5000);
  };

  const completeMotorTest = async () => {
    setMotorTestPhase(MOTOR_TEST_PHASE.COMPLETE);
    
    // Clear timer
    if (motorTestTimer) {
      clearInterval(motorTestTimer);
      setMotorTestTimer(null);
    }

    // Ramp down throttle from 1000 to 0 over 1 second
    const rampDownSteps = 10; // 10 steps over 1 second = 100ms per step
    const stepSize = 1000 / rampDownSteps; // 100 throttle units per step
    const stepInterval = 1000 / rampDownSteps; // 100ms per step
    
    for (let i = rampDownSteps; i >= 0; i--) {
      const throttleValue = Math.round(i * stepSize);
      setCurrentThrottleValue(throttleValue);
      
      try {
        await window.electronAPI.manualControl('throttle', throttleValue);
      } catch (error) {
        console.error("Failed to send ramp down throttle:", error);
      }
      
      // Wait for next step (except on last iteration)
      if (i > 0) {
        await new Promise(resolve => setTimeout(resolve, stepInterval));
      }
    }
    
    setIsTestingMotor(false);
    setMotorTestPhase(MOTOR_TEST_PHASE.AWAITING_DISARM);
    setCurrentThrottleValue(0);
  };

  const handlePropDirectionCancel = () => {
    setShowPropDirectionDialog(false);
    stopMotorTest();
    
    // Update test results with direction failure
    const updateData = {
      directionTest: "failed",
      testCompleted: true,
      testResult: "failed",
      failureReason: "Incorrect propeller rotation direction"
    };
    
    updateMotorData(updateData);
    
    // Don't show averages for failed direction test
    setMotorTestAverages(null);
  };

  // Post motor test disarm dialog handlers
  const handlePostMotorTestDisarm = async () => {
    await disarmAircraft();
    // The disarm confirmation will be handled by the useEffect that watches for !isArmed
  };



  // ESC temperature check handlers
  const handleESCTemperatureOK = () => {
    setShowESCTemperatureDialog(false);
    
    // Mark ESC temperature check as complete
    setEscTemperatureCheckComplete(true);
  };

  const handleESCTemperatureOverheated = () => {
    setShowESCTemperatureDialog(false);
    
    // Mark ESC temperature check as complete and failed
    setEscTemperatureCheckComplete(true);
    setEscTemperatureCheckFailed(true);
  };

  const stopMotorTest = async () => {
    // Stop motor
    try {
      await window.electronAPI.manualControl('throttle', 0);
    } catch (error) {
      console.error("Failed to stop motor:", error);
    }
    
    // Clear timer
    if (motorTestTimer) {
      clearInterval(motorTestTimer);
      setMotorTestTimer(null);
    }
    
    // Reset test state (but don't calculate averages since test was stopped)
    setIsTestingMotor(false);
    setMotorTestPhase(MOTOR_TEST_PHASE.IDLE);
    setCurrentThrottleValue(0);
    setMotorTestAverages(null);
  };

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (motorTestTimer) {
        clearInterval(motorTestTimer);
      }
    };
  }, [motorTestTimer]);



  return (
    <div className="flex flex-col h-full bg-gray-900 text-white relative">
      {/* Header */}
      <div className="border-b border-gray-800 px-8 py-4 flex-shrink-0">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">
              Motor Verification
            </h1>
            <p className="text-gray-400 text-sm">
              Test motor response, speed control, and directional functionality
            </p>
          </div>
          <button
            onClick={() => setShowHelp(true)}
            className="flex items-center space-x-2 px-3 py-2 bg-gray-700/50 hover:bg-gray-600/50 border border-gray-600 hover:border-gray-500 rounded-lg text-gray-300 hover:text-white transition-all duration-200"
          >
            <HiQuestionMarkCircle className="w-4 h-4" />
            <span className="text-sm font-medium">Help</span>
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col px-8 py-4 pb-20 min-h-0 overflow-y-auto">
        {/* Safety Notice - Only show when safety not confirmed */}
        {!safetyConfirmed && (
          <div className="bg-yellow-900/20 border border-yellow-500/40 rounded-xl p-4 mb-6">
            <div className="flex items-start space-x-3">
              <HiExclamation className="w-5 h-5 text-yellow-400 mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="font-semibold text-yellow-300 mb-1">Safety Confirmation Required</h3>
                <p className="text-yellow-100 text-sm">
                  Motor testing controls are disabled until you confirm all critical safety requirements have been met. 
                  Complete the safety checklist in the dialog to proceed with motor verification.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Battery Notice - Show when safety confirmed but battery too low */}
        {safetyConfirmed && !batteryCheckComplete && (
          <div className="bg-red-900/20 border border-red-500/40 rounded-xl p-4 mb-6">
            <div className="flex items-start space-x-3">
              <BsBattery className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="font-semibold text-red-300 mb-1">⚠️ INSUFFICIENT BATTERY VOLTAGE</h3>
                <p className="text-red-100 text-sm">
                  Current battery voltage is <strong>{batteryVoltage ? (batteryVoltage / 1000).toFixed(1) : '--'}V</strong>. 
                  Motor testing requires minimum <strong>50V</strong> battery voltage for safe operation. 
                  Please charge the battery before proceeding with motor verification.
                </p>
              </div>
            </div>
          </div>
        )}
        
        <div className="space-y-8">
          {/* Aircraft Control & Status */}
          <div className="bg-gray-800/30 border border-gray-700/50 rounded-xl p-6">
            <div className="flex flex-col gap-6">
              {/* Top Row: Arm/Disarm Control & Status Indicators */}
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
                {/* Arm/Disarm Control */}
                <div className="flex items-center space-x-4">
                                  <button
                  onClick={isArmed ? disarmAircraft : handleArmRequest}
                  disabled={isArming || isDisarming || !safetyConfirmed}
                  className={`px-6 py-3 rounded-lg text-xl font-bold tracking-wider transition-all duration-300 border ${
                    isArming || isDisarming || !safetyConfirmed
                      ? "border-gray-700/50 bg-gray-800/20 opacity-50 text-gray-500 cursor-not-allowed"
                      : isArmed 
                      ? "border-green-500/40 bg-green-500/5 text-green-400 hover:border-green-500/60 hover:bg-green-500/10 hover:text-green-300 hover:shadow-lg hover:shadow-green-500/20"
                      : "border-red-500/40 bg-red-500/5 text-red-400 hover:border-red-500/60 hover:bg-red-500/10 hover:text-red-300 hover:shadow-lg hover:shadow-red-500/20"
                  }`}
                >
                  {isArming ? (
                    <div className="flex items-center space-x-2">
                      <div className="w-4 h-4 border-2 border-amber-400/30 border-t-amber-400 rounded-full animate-spin"></div>
                      <span>Arming...</span>
                    </div>
                  ) : isDisarming ? (
                    <div className="flex items-center space-x-2">
                      <div className="w-4 h-4 border-2 border-blue-400/30 border-t-blue-400 rounded-full animate-spin"></div>
                      <span>Disarming...</span>
                    </div>
                  ) : isArmed ? (
                    <span>ARMED</span>
                  ) : (
                    <span>DISARMED</span>
                  )}
                </button>
                
                {/* Flight Mode Display */}
                <div className={`text-center px-3 py-2 rounded border text-sm font-bold tracking-wider ${
                  flightMode === "MANUAL" 
                    ? "bg-green-500/20 border-green-500/50 text-green-300"
                    : flightMode 
                    ? "bg-red-500/20 border-red-500/50 text-red-300"
                    : "bg-gray-700/30 border-gray-600/50 text-gray-400"
                }`}>
                  {flightMode || "UNKNOWN"}
                </div>
                </div>
                
                {/* Status Indicators */}
                <div className="flex items-center gap-8">
                                      <div className="text-center">
                      <div className="flex items-center justify-center space-x-2 mb-2">
                        <BsBattery className="w-4 h-4 text-rf-orange" />
                        <span className="text-xs text-gray-400 uppercase tracking-wide">Battery</span>
                      </div>
                    <div className={`text-2xl font-bold ${
                      testFailures.batteryVoltage ? "text-red-400" :
                      batteryVoltage !== null ? 
                      (batteryVoltage / 1000 > 50 ? "text-green-400" : "text-yellow-400") 
                      : "text-gray-500"
                    }`}>
                      {batteryVoltage !== null ? (batteryVoltage / 1000).toFixed(1) : "--"}V
                    </div>
                    <div className={`text-xs font-medium ${
                      testFailures.batteryVoltage ? "text-red-400" :
                      batteryVoltage !== null ? 
                      (batteryVoltage / 1000 > 50 ? "text-green-400" : "text-yellow-400") 
                      : "text-gray-500"
                    }`}>
                      {batteryVoltage !== null ? 
                        (batteryVoltage / 1000 > 50 ? "Good" : "Low") 
                        : "No Data"}
                    </div>
                  </div>
                  
                                      <div className="text-center">
                      <div className="flex items-center justify-center space-x-2 mb-2">
                        <BsCompass className="w-4 h-4 text-rf-orange" />
                        <span className="text-xs text-gray-400 uppercase tracking-wide">Heading</span>
                      </div>
                    <div className={`text-2xl font-bold ${
                      testFailures.compassHeading ? "text-red-400" :
                      compassHeading !== null ? "text-green-400" : "text-gray-500"
                    }`}>
                      {compassHeading !== null ? Math.floor(compassHeading).toString().padStart(3, "0") : "---"}°
                    </div>
                    <div className={`text-xs font-medium ${
                      testFailures.compassHeading ? "text-red-400" :
                      compassHeading !== null ? "text-green-400" : "text-gray-500"
                    }`}>
                      {baselineCompassHeading !== null ? (() => {
                        const headingDifference = Math.abs(compassHeading - baselineCompassHeading);
                        const adjustedDifference = Math.min(headingDifference, 360 - headingDifference);
                        return `±${Math.floor(adjustedDifference)}° drift`;
                      })() : compassHeading !== null ? (
                        "Stable"
                      ) : (
                        "No Data"
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Divider */}
              <div className="border-t border-gray-700/50"></div>

              {/* Bottom Row: Motor Test Control */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center space-x-3">
                  <PiEngineBold className="w-5 h-5 text-rf-orange" />
                  <div>
                    <h3 className="text-lg font-semibold text-white">
                      {motorTestAverages ? "Motor Test Results" : "Motor Test"}
                    </h3>
                    <p className="text-sm text-gray-400">
                      {motorTestAverages 
                        ? "High throttle phase statistics from completed test"
                        : "Test motor response and functionality"
                      }
                    </p>
                  </div>
                </div>

{motorTestAverages ? (
                  // Show test results when completed
                  <div className="space-y-4">
                    {/* Averages Row */}
                    <div>
                      <div className="text-sm text-gray-400 mb-2 font-medium">Averages</div>
                      <div className="grid grid-cols-2 md:grid-cols-7 gap-3">
                        {/* EKF Averages */}
                        <div className={`p-3 rounded-lg ${
                          motorTestAverages.averages?.ekf.velocityVariance !== null ?
                          (motorTestAverages.averages.ekf.velocityVariance < 0.5 ? "bg-green-500/10 border border-green-500/30" : "bg-red-500/10 border border-red-500/30") :
                          "bg-gray-700/30"
                        }`}>
                          <div className={`text-xs mb-1 ${
                            motorTestAverages.averages?.ekf.velocityVariance !== null ?
                            (motorTestAverages.averages.ekf.velocityVariance < 0.5 ? "text-green-400" : "text-red-400") :
                            "text-gray-400"
                          }`}>Velocity Var.</div>
                          <div className={`font-semibold ${
                            motorTestAverages.averages?.ekf.velocityVariance !== null ?
                            (motorTestAverages.averages.ekf.velocityVariance < 0.5 ? "text-green-200" : "text-red-200") :
                            "text-white"
                          }`}>
                            {motorTestAverages.averages?.ekf.velocityVariance?.toFixed(3) || '--'}
                          </div>
                        </div>
                        <div className={`p-3 rounded-lg ${
                          motorTestAverages.averages?.ekf.horizontalPositionVariance !== null ?
                          (motorTestAverages.averages.ekf.horizontalPositionVariance < 0.5 ? "bg-green-500/10 border border-green-500/30" : "bg-red-500/10 border border-red-500/30") :
                          "bg-gray-700/30"
                        }`}>
                          <div className={`text-xs mb-1 ${
                            motorTestAverages.averages?.ekf.horizontalPositionVariance !== null ?
                            (motorTestAverages.averages.ekf.horizontalPositionVariance < 0.5 ? "text-green-400" : "text-red-400") :
                            "text-gray-400"
                          }`}>H-Pos Var.</div>
                          <div className={`font-semibold ${
                            motorTestAverages.averages?.ekf.horizontalPositionVariance !== null ?
                            (motorTestAverages.averages.ekf.horizontalPositionVariance < 0.5 ? "text-green-200" : "text-red-200") :
                            "text-white"
                          }`}>
                            {motorTestAverages.averages?.ekf.horizontalPositionVariance?.toFixed(3) || '--'}
                          </div>
                        </div>
                        <div className={`p-3 rounded-lg ${
                          motorTestAverages.averages?.ekf.verticalPositionVariance !== null ?
                          (motorTestAverages.averages.ekf.verticalPositionVariance < 0.5 ? "bg-green-500/10 border border-green-500/30" : "bg-red-500/10 border border-red-500/30") :
                          "bg-gray-700/30"
                        }`}>
                          <div className={`text-xs mb-1 ${
                            motorTestAverages.averages?.ekf.verticalPositionVariance !== null ?
                            (motorTestAverages.averages.ekf.verticalPositionVariance < 0.5 ? "text-green-400" : "text-red-400") :
                            "text-gray-400"
                          }`}>V-Pos Var.</div>
                          <div className={`font-semibold ${
                            motorTestAverages.averages?.ekf.verticalPositionVariance !== null ?
                            (motorTestAverages.averages.ekf.verticalPositionVariance < 0.5 ? "text-green-200" : "text-red-200") :
                            "text-white"
                          }`}>
                            {motorTestAverages.averages?.ekf.verticalPositionVariance?.toFixed(3) || '--'}
                          </div>
                        </div>
                        <div className={`p-3 rounded-lg ${
                          motorTestAverages.averages?.ekf.compassVariance !== null ?
                          (motorTestAverages.averages.ekf.compassVariance < 0.5 ? "bg-green-500/10 border border-green-500/30" : "bg-red-500/10 border border-red-500/30") :
                          "bg-gray-700/30"
                        }`}>
                          <div className={`text-xs mb-1 ${
                            motorTestAverages.averages?.ekf.compassVariance !== null ?
                            (motorTestAverages.averages.ekf.compassVariance < 0.5 ? "text-green-400" : "text-red-400") :
                            "text-gray-400"
                          }`}>Compass Var.</div>
                          <div className={`font-semibold ${
                            motorTestAverages.averages?.ekf.compassVariance !== null ?
                            (motorTestAverages.averages.ekf.compassVariance < 0.5 ? "text-green-200" : "text-red-200") :
                            "text-white"
                          }`}>
                            {motorTestAverages.averages?.ekf.compassVariance?.toFixed(3) || '--'}
                          </div>
                        </div>
                        
                        {/* Vibration Averages */}
                        <div className={`p-3 rounded-lg ${
                          motorTestAverages.averages?.vibration.x !== null ?
                          (Math.abs(motorTestAverages.averages.vibration.x) < 30 ? "bg-green-500/10 border border-green-500/30" : "bg-red-500/10 border border-red-500/30") :
                          "bg-gray-700/30"
                        }`}>
                          <div className={`text-xs mb-1 ${
                            motorTestAverages.averages?.vibration.x !== null ?
                            (Math.abs(motorTestAverages.averages.vibration.x) < 30 ? "text-green-400" : "text-red-400") :
                            "text-gray-400"
                          }`}>Vib X-Axis</div>
                          <div className={`font-semibold ${
                            motorTestAverages.averages?.vibration.x !== null ?
                            (Math.abs(motorTestAverages.averages.vibration.x) < 30 ? "text-green-200" : "text-red-200") :
                            "text-white"
                          }`}>
                            {motorTestAverages.averages?.vibration.x?.toFixed(1) || '--'} m/s²
                          </div>
                        </div>
                        <div className={`p-3 rounded-lg ${
                          motorTestAverages.averages?.vibration.y !== null ?
                          (Math.abs(motorTestAverages.averages.vibration.y) < 30 ? "bg-green-500/10 border border-green-500/30" : "bg-red-500/10 border border-red-500/30") :
                          "bg-gray-700/30"
                        }`}>
                          <div className={`text-xs mb-1 ${
                            motorTestAverages.averages?.vibration.y !== null ?
                            (Math.abs(motorTestAverages.averages.vibration.y) < 30 ? "text-green-400" : "text-red-400") :
                            "text-gray-400"
                          }`}>Vib Y-Axis</div>
                          <div className={`font-semibold ${
                            motorTestAverages.averages?.vibration.y !== null ?
                            (Math.abs(motorTestAverages.averages.vibration.y) < 30 ? "text-green-200" : "text-red-200") :
                            "text-white"
                          }`}>
                            {motorTestAverages.averages?.vibration.y?.toFixed(1) || '--'} m/s²
                          </div>
                        </div>
                        <div className={`p-3 rounded-lg ${
                          motorTestAverages.averages?.vibration.z !== null ?
                          (Math.abs(motorTestAverages.averages.vibration.z) < 30 ? "bg-green-500/10 border border-green-500/30" : "bg-red-500/10 border border-red-500/30") :
                          "bg-gray-700/30"
                        }`}>
                          <div className={`text-xs mb-1 ${
                            motorTestAverages.averages?.vibration.z !== null ?
                            (Math.abs(motorTestAverages.averages.vibration.z) < 30 ? "text-green-400" : "text-red-400") :
                            "text-gray-400"
                          }`}>Vib Z-Axis</div>
                          <div className={`font-semibold ${
                            motorTestAverages.averages?.vibration.z !== null ?
                            (Math.abs(motorTestAverages.averages.vibration.z) < 30 ? "text-green-200" : "text-red-200") :
                            "text-white"
                          }`}>
                            {motorTestAverages.averages?.vibration.z?.toFixed(1) || '--'} m/s²
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Maximums Row */}
                    <div>
                      <div className="text-sm text-gray-400 mb-2 font-medium">Maximums</div>
                      <div className="grid grid-cols-2 md:grid-cols-7 gap-3">
                        {/* EKF Maximums */}
                        <div className={`p-3 rounded-lg border ${
                          motorTestAverages.maximums?.ekf.velocityVariance !== null ?
                          (motorTestAverages.maximums.ekf.velocityVariance < 0.5 ? "bg-green-500/10 border-green-500/30" : "bg-red-500/10 border-red-500/30") :
                          "bg-gray-700/30 border-gray-600/30"
                        }`}>
                          <div className={`text-xs mb-1 ${
                            motorTestAverages.maximums?.ekf.velocityVariance !== null ?
                            (motorTestAverages.maximums.ekf.velocityVariance < 0.5 ? "text-green-400" : "text-red-400") :
                            "text-gray-400"
                          }`}>Velocity Var.</div>
                          <div className={`font-semibold ${
                            motorTestAverages.maximums?.ekf.velocityVariance !== null ?
                            (motorTestAverages.maximums.ekf.velocityVariance < 0.5 ? "text-green-200" : "text-red-200") :
                            "text-white"
                          }`}>
                            {motorTestAverages.maximums?.ekf.velocityVariance?.toFixed(3) || '--'}
                          </div>
                        </div>
                        <div className={`p-3 rounded-lg border ${
                          motorTestAverages.maximums?.ekf.horizontalPositionVariance !== null ?
                          (motorTestAverages.maximums.ekf.horizontalPositionVariance < 0.5 ? "bg-green-500/10 border-green-500/30" : "bg-red-500/10 border-red-500/30") :
                          "bg-gray-700/30 border-gray-600/30"
                        }`}>
                          <div className={`text-xs mb-1 ${
                            motorTestAverages.maximums?.ekf.horizontalPositionVariance !== null ?
                            (motorTestAverages.maximums.ekf.horizontalPositionVariance < 0.5 ? "text-green-400" : "text-red-400") :
                            "text-gray-400"
                          }`}>H-Pos Var.</div>
                          <div className={`font-semibold ${
                            motorTestAverages.maximums?.ekf.horizontalPositionVariance !== null ?
                            (motorTestAverages.maximums.ekf.horizontalPositionVariance < 0.5 ? "text-green-200" : "text-red-200") :
                            "text-white"
                          }`}>
                            {motorTestAverages.maximums?.ekf.horizontalPositionVariance?.toFixed(3) || '--'}
                          </div>
                        </div>
                        <div className={`p-3 rounded-lg border ${
                          motorTestAverages.maximums?.ekf.verticalPositionVariance !== null ?
                          (motorTestAverages.maximums.ekf.verticalPositionVariance < 0.5 ? "bg-green-500/10 border-green-500/30" : "bg-red-500/10 border-red-500/30") :
                          "bg-gray-700/30 border-gray-600/30"
                        }`}>
                          <div className={`text-xs mb-1 ${
                            motorTestAverages.maximums?.ekf.verticalPositionVariance !== null ?
                            (motorTestAverages.maximums.ekf.verticalPositionVariance < 0.5 ? "text-green-400" : "text-red-400") :
                            "text-gray-400"
                          }`}>V-Pos Var.</div>
                          <div className={`font-semibold ${
                            motorTestAverages.maximums?.ekf.verticalPositionVariance !== null ?
                            (motorTestAverages.maximums.ekf.verticalPositionVariance < 0.5 ? "text-green-200" : "text-red-200") :
                            "text-white"
                          }`}>
                            {motorTestAverages.maximums?.ekf.verticalPositionVariance?.toFixed(3) || '--'}
                          </div>
                        </div>
                        <div className={`p-3 rounded-lg border ${
                          motorTestAverages.maximums?.ekf.compassVariance !== null ?
                          (motorTestAverages.maximums.ekf.compassVariance < 0.5 ? "bg-green-500/10 border-green-500/30" : "bg-red-500/10 border-red-500/30") :
                          "bg-gray-700/30 border-gray-600/30"
                        }`}>
                          <div className={`text-xs mb-1 ${
                            motorTestAverages.maximums?.ekf.compassVariance !== null ?
                            (motorTestAverages.maximums.ekf.compassVariance < 0.5 ? "text-green-400" : "text-red-400") :
                            "text-gray-400"
                          }`}>Compass Var.</div>
                          <div className={`font-semibold ${
                            motorTestAverages.maximums?.ekf.compassVariance !== null ?
                            (motorTestAverages.maximums.ekf.compassVariance < 0.5 ? "text-green-200" : "text-red-200") :
                            "text-white"
                          }`}>
                            {motorTestAverages.maximums?.ekf.compassVariance?.toFixed(3) || '--'}
                          </div>
                        </div>
                        
                        {/* Vibration Maximums */}
                        <div className={`p-3 rounded-lg border ${
                          motorTestAverages.maximums?.vibration.x !== null ?
                          (Math.abs(motorTestAverages.maximums.vibration.x) < 30 ? "bg-green-500/10 border-green-500/30" : "bg-red-500/10 border-red-500/30") :
                          "bg-gray-700/30 border-gray-600/30"
                        }`}>
                          <div className={`text-xs mb-1 ${
                            motorTestAverages.maximums?.vibration.x !== null ?
                            (Math.abs(motorTestAverages.maximums.vibration.x) < 30 ? "text-green-400" : "text-red-400") :
                            "text-gray-400"
                          }`}>Vib X-Axis</div>
                          <div className={`font-semibold ${
                            motorTestAverages.maximums?.vibration.x !== null ?
                            (Math.abs(motorTestAverages.maximums.vibration.x) < 30 ? "text-green-200" : "text-red-200") :
                            "text-white"
                          }`}>
                            {motorTestAverages.maximums?.vibration.x?.toFixed(1) || '--'} m/s²
                          </div>
                        </div>
                        <div className={`p-3 rounded-lg border ${
                          motorTestAverages.maximums?.vibration.y !== null ?
                          (Math.abs(motorTestAverages.maximums.vibration.y) < 30 ? "bg-green-500/10 border-green-500/30" : "bg-red-500/10 border-red-500/30") :
                          "bg-gray-700/30 border-gray-600/30"
                        }`}>
                          <div className={`text-xs mb-1 ${
                            motorTestAverages.maximums?.vibration.y !== null ?
                            (Math.abs(motorTestAverages.maximums.vibration.y) < 30 ? "text-green-400" : "text-red-400") :
                            "text-gray-400"
                          }`}>Vib Y-Axis</div>
                          <div className={`font-semibold ${
                            motorTestAverages.maximums?.vibration.y !== null ?
                            (Math.abs(motorTestAverages.maximums.vibration.y) < 30 ? "text-green-200" : "text-red-200") :
                            "text-white"
                          }`}>
                            {motorTestAverages.maximums?.vibration.y?.toFixed(1) || '--'} m/s²
                          </div>
                        </div>
                        <div className={`p-3 rounded-lg border ${
                          motorTestAverages.maximums?.vibration.z !== null ?
                          (Math.abs(motorTestAverages.maximums.vibration.z) < 30 ? "bg-green-500/10 border-green-500/30" : "bg-red-500/10 border-red-500/30") :
                          "bg-gray-700/30 border-gray-600/30"
                        }`}>
                          <div className={`text-xs mb-1 ${
                            motorTestAverages.maximums?.vibration.z !== null ?
                            (Math.abs(motorTestAverages.maximums.vibration.z) < 30 ? "text-green-400" : "text-red-400") :
                            "text-gray-400"
                          }`}>Vib Z-Axis</div>
                          <div className={`font-semibold ${
                            motorTestAverages.maximums?.vibration.z !== null ?
                            (Math.abs(motorTestAverages.maximums.vibration.z) < 30 ? "text-green-200" : "text-red-200") :
                            "text-white"
                          }`}>
                            {motorTestAverages.maximums?.vibration.z?.toFixed(1) || '--'} m/s²
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  // Show button and emergency stop when not completed
                  <div className="flex items-center space-x-3">
                    {isTestingMotor && motorTestPhase !== MOTOR_TEST_PHASE.AWAITING_DISARM && (
                      <button
                        onClick={stopMotorTest}
                        className="flex items-center justify-center space-x-2 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors duration-200 border border-red-500/50"
                      >
                        <HiX className="w-4 h-4" />
                        <span>Emergency Stop</span>
                      </button>
                    )}
                    
                    <button
                      onClick={handleMotorTestRequest}
                      disabled={isTestingMotor || !safetyConfirmed || !isArmed || isArming || isDisarming || !batteryCheckComplete}
                      className={`flex items-center justify-center space-x-3 px-6 py-3 rounded-lg text-sm font-medium transition-colors duration-200 ${
                        isTestingMotor || !safetyConfirmed || !isArmed || isArming || isDisarming || !batteryCheckComplete
                          ? "bg-gray-700/50 text-gray-500 cursor-not-allowed border border-gray-600/50"
                          : "bg-rf-orange text-white hover:bg-rf-orange-hover border border-rf-orange/50"
                      }`}
                    >
                      {isTestingMotor || motorTestPhase === MOTOR_TEST_PHASE.AWAITING_DISARM ? (
                        <>
                          {motorTestPhase === MOTOR_TEST_PHASE.AWAITING_DISARM ? (
                            <HiCheck className="w-4 h-4 text-green-400" />
                          ) : (
                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                          )}
                          <div className="flex flex-col items-center">
                            <span>
                              {motorTestPhase === MOTOR_TEST_PHASE.INITIAL && 'Initial Throttle'}
                              {motorTestPhase === MOTOR_TEST_PHASE.RAMPING && 'Ramping Up'}
                              {motorTestPhase === MOTOR_TEST_PHASE.HOLD && 'High Throttle Test'}
                              {motorTestPhase === MOTOR_TEST_PHASE.COMPLETE && 'Ramping Down'}
                              {motorTestPhase === MOTOR_TEST_PHASE.AWAITING_DISARM && 'Test Complete - Disarm Aircraft'}
                              {motorTestPhase === MOTOR_TEST_PHASE.IDLE && 'Testing Motor'}
                            </span>
                            {currentThrottleValue > 0 && (
                              <span className="text-xs opacity-80">Throttle: {currentThrottleValue}</span>
                            )}
                          </div>
                        </>
                      ) : (
                        <>
                          <PiEngineBold className="w-4 h-4" />
                          <span>Run Motor Test</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* Status Messages */}
              {!safetyConfirmed && (
                <div className="flex items-center space-x-2 text-yellow-400 text-sm bg-yellow-900/20 border border-yellow-500/30 rounded-lg p-3">
                  <HiExclamation className="w-4 h-4 flex-shrink-0" />
                  <span>Safety confirmation required before aircraft control and motor testing</span>
                </div>
              )}
              
              {safetyConfirmed && (isArming || isDisarming) && (
                <div className="flex items-center space-x-2 text-orange-400 text-sm bg-orange-900/20 border border-orange-500/30 rounded-lg p-3">
                  <div className="w-4 h-4 border-2 border-orange-400/30 border-t-orange-400 rounded-full animate-spin flex-shrink-0"></div>
                  <span>{isArming ? "Arming aircraft..." : "Disarming aircraft..."}</span>
                </div>
              )}
              
              {safetyConfirmed && !isArmed && !isArming && !isDisarming && motorTestPhase !== MOTOR_TEST_PHASE.AWAITING_DISARM && (
                <div className="flex items-center space-x-2 text-orange-400 text-sm bg-orange-900/20 border border-orange-500/30 rounded-lg p-3">
                  <HiInformationCircle className="w-4 h-4 flex-shrink-0" />
                  <span>Arm the aircraft first to enable motor testing</span>
                </div>
              )}
              
              {motorTestPhase === MOTOR_TEST_PHASE.AWAITING_DISARM && (
                <div className="flex items-center space-x-2 text-green-400 text-sm bg-green-900/20 border border-green-500/30 rounded-lg p-3">
                  <HiCheck className="w-4 h-4 flex-shrink-0" />
                  <span>Motor test complete! Follow the disarm prompt to continue with ESC temperature check</span>
                </div>
              )}
              
              {/* Show message when motor test was not completed */}
              {!motorData.testCompleted && !isTestingMotor && escTemperatureCheckComplete && (
                <div className="flex items-center space-x-2 text-yellow-400 text-sm bg-yellow-900/20 border border-yellow-500/30 rounded-lg p-3">
                  <HiExclamation className="w-4 h-4 flex-shrink-0" />
                  <span>Motor test was interrupted before completion. Please run a complete motor test to enable the pass button.</span>
                </div>
              )}
            </div>
          </div>



          {/* EKF Variance */}
          <div>
            <div className="flex items-center mb-4">
              <FiBarChart2 className="w-5 h-5 text-rf-orange mr-2" />
              <h3 className="text-lg font-semibold text-white">EKF Variance</h3>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className={`p-4 rounded-lg border text-center transition-all duration-300 ${
                ekfData.velocityVariance === null 
                  ? "border-gray-700/50 bg-gray-800/20 opacity-50"
                  : testFailures.ekf.velocityVariance 
                  ? "border-red-500/40 bg-red-500/5" 
                  : "border-green-500/40 bg-green-500/5"
              }`}>
                <div className="text-gray-400 text-xs uppercase tracking-wide mb-2 flex items-center justify-between">
                  Velocity
                  {testFailures.ekf.velocityVariance && (
                    <HiExclamation className="w-3 h-3 text-red-400" />
                  )}
                </div>
                <div className="text-2xl font-bold text-white mb-2">
                  {ekfData.velocityVariance !== null ? ekfData.velocityVariance.toFixed(3) : "--"}
                </div>
                <div className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                  testFailures.ekf.velocityVariance ? "bg-red-900/30 text-red-400" :
                  ekfData.velocityVariance !== null ? 
                  (ekfData.velocityVariance < 0.5 ? "bg-green-900/30 text-green-400" : "bg-red-900/30 text-red-400") 
                  : "bg-gray-900/30 text-gray-500"
                }`}>
                  {testFailures.ekf.velocityVariance ? "FAILED" :
                   ekfData.velocityVariance !== null ? 
                   (ekfData.velocityVariance < 0.5 ? "Good" : "High") 
                   : "No Data"}
                </div>
              </div>
              
              <div className={`p-4 rounded-lg border text-center transition-all duration-300 ${
                ekfData.horizontalPositionVariance === null 
                  ? "border-gray-700/50 bg-gray-800/20 opacity-50"
                  : testFailures.ekf.horizontalPositionVariance 
                  ? "border-red-500/40 bg-red-500/5" 
                  : "border-green-500/40 bg-green-500/5"
              }`}>
                <div className="text-gray-400 text-xs uppercase tracking-wide mb-2 flex items-center justify-between">
                  H-Position
                  {testFailures.ekf.horizontalPositionVariance && (
                    <HiExclamation className="w-3 h-3 text-red-400" />
                  )}
                </div>
                <div className="text-2xl font-bold text-white mb-2">
                  {ekfData.horizontalPositionVariance !== null ? ekfData.horizontalPositionVariance.toFixed(3) : "--"}
                </div>
                <div className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                  testFailures.ekf.horizontalPositionVariance ? "bg-red-900/30 text-red-400" :
                  ekfData.horizontalPositionVariance !== null ? 
                  (ekfData.horizontalPositionVariance < 0.5 ? "bg-green-900/30 text-green-400" : "bg-red-900/30 text-red-400") 
                  : "bg-gray-900/30 text-gray-500"
                }`}>
                  {testFailures.ekf.horizontalPositionVariance ? "FAILED" :
                   ekfData.horizontalPositionVariance !== null ? 
                   (ekfData.horizontalPositionVariance < 0.5 ? "Good" : "High") 
                   : "No Data"}
                </div>
              </div>
              
              <div className={`p-4 rounded-lg border text-center transition-all duration-300 ${
                ekfData.verticalPositionVariance === null 
                  ? "border-gray-700/50 bg-gray-800/20 opacity-50"
                  : testFailures.ekf.verticalPositionVariance 
                  ? "border-red-500/40 bg-red-500/5" 
                  : "border-green-500/40 bg-green-500/5"
              }`}>
                <div className="text-gray-400 text-xs uppercase tracking-wide mb-2 flex items-center justify-between">
                  V-Position
                  {testFailures.ekf.verticalPositionVariance && (
                    <HiExclamation className="w-3 h-3 text-red-400" />
                  )}
                </div>
                <div className="text-2xl font-bold text-white mb-2">
                  {ekfData.verticalPositionVariance !== null ? ekfData.verticalPositionVariance.toFixed(3) : "--"}
                </div>
                <div className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                  testFailures.ekf.verticalPositionVariance ? "bg-red-900/30 text-red-400" :
                  ekfData.verticalPositionVariance !== null ? 
                  (ekfData.verticalPositionVariance < 0.5 ? "bg-green-900/30 text-green-400" : "bg-red-900/30 text-red-400") 
                  : "bg-gray-900/30 text-gray-500"
                }`}>
                  {testFailures.ekf.verticalPositionVariance ? "FAILED" :
                   ekfData.verticalPositionVariance !== null ? 
                   (ekfData.verticalPositionVariance < 0.5 ? "Good" : "High") 
                   : "No Data"}
                </div>
              </div>
              
              <div className={`p-4 rounded-lg border text-center transition-all duration-300 ${
                ekfData.compassVariance === null 
                  ? "border-gray-700/50 bg-gray-800/20 opacity-50"
                  : testFailures.ekf.compassVariance 
                  ? "border-red-500/40 bg-red-500/5" 
                  : "border-green-500/40 bg-green-500/5"
              }`}>
                <div className="text-gray-400 text-xs uppercase tracking-wide mb-2 flex items-center justify-between">
                  Compass
                  {testFailures.ekf.compassVariance && (
                    <HiExclamation className="w-3 h-3 text-red-400" />
                  )}
                </div>
                <div className="text-2xl font-bold text-white mb-2">
                  {ekfData.compassVariance !== null ? ekfData.compassVariance.toFixed(3) : "--"}
                </div>
                <div className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                  testFailures.ekf.compassVariance ? "bg-red-900/30 text-red-400" :
                  ekfData.compassVariance !== null ? 
                  (ekfData.compassVariance < 0.5 ? "bg-green-900/30 text-green-400" : "bg-red-900/30 text-red-400") 
                  : "bg-gray-900/30 text-gray-500"
                }`}>
                  {testFailures.ekf.compassVariance ? "FAILED" :
                   ekfData.compassVariance !== null ? 
                   (ekfData.compassVariance < 0.5 ? "Good" : "High") 
                   : "No Data"}
                </div>
              </div>
            </div>
          </div>
          
          <div className="border-t border-gray-800"></div>

          {/* Vibration Levels */}
          <div>
            <div className="flex items-center mb-4">
              <GiVibratingBall className="w-5 h-5 text-rf-orange mr-2" />
              <h3 className="text-lg font-semibold text-white">Vibration Levels</h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className={`p-4 rounded-lg border text-center transition-all duration-300 ${
                vibrationData.x === null 
                  ? "border-gray-700/50 bg-gray-800/20 opacity-50"
                  : testFailures.vibration.x 
                  ? "border-red-500/40 bg-red-500/5" 
                  : "border-green-500/40 bg-green-500/5"
              }`}>
                <div className="text-gray-400 text-xs uppercase tracking-wide mb-2 flex items-center justify-between">
                  X-Axis
                  {testFailures.vibration.x && (
                    <HiExclamation className="w-3 h-3 text-red-400" />
                  )}
                </div>
                <div className="text-2xl font-bold text-white mb-2">
                  {vibrationData.x !== null ? vibrationData.x.toFixed(1) : "--"}
                  <span className="text-sm text-gray-400 ml-1">m/s²</span>
                </div>
                <div className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                  testFailures.vibration.x ? "bg-red-900/30 text-red-400" :
                  vibrationData.x !== null ? 
                  (Math.abs(vibrationData.x) < 30 ? "bg-green-900/30 text-green-400" : "bg-red-900/30 text-red-400") 
                  : "bg-gray-900/30 text-gray-500"
                }`}>
                  {testFailures.vibration.x ? "FAILED" :
                   vibrationData.x !== null ? 
                   (Math.abs(vibrationData.x) < 30 ? "Good" : "High") 
                   : "No Data"}
                </div>
              </div>
              
              <div className={`p-4 rounded-lg border text-center transition-all duration-300 ${
                vibrationData.y === null 
                  ? "border-gray-700/50 bg-gray-800/20 opacity-50"
                  : testFailures.vibration.y 
                  ? "border-red-500/40 bg-red-500/5" 
                  : "border-green-500/40 bg-green-500/5"
              }`}>
                <div className="text-gray-400 text-xs uppercase tracking-wide mb-2 flex items-center justify-between">
                  Y-Axis
                  {testFailures.vibration.y && (
                    <HiExclamation className="w-3 h-3 text-red-400" />
                  )}
                </div>
                <div className="text-2xl font-bold text-white mb-2">
                  {vibrationData.y !== null ? vibrationData.y.toFixed(1) : "--"}
                  <span className="text-sm text-gray-400 ml-1">m/s²</span>
                </div>
                <div className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                  testFailures.vibration.y ? "bg-red-900/30 text-red-400" :
                  vibrationData.y !== null ? 
                  (Math.abs(vibrationData.y) < 30 ? "bg-green-900/30 text-green-400" : "bg-red-900/30 text-red-400") 
                  : "bg-gray-900/30 text-gray-500"
                }`}>
                  {testFailures.vibration.y ? "FAILED" :
                   vibrationData.y !== null ? 
                   (Math.abs(vibrationData.y) < 30 ? "Good" : "High") 
                   : "No Data"}
                </div>
              </div>
              
              <div className={`p-4 rounded-lg border text-center transition-all duration-300 ${
                vibrationData.z === null 
                  ? "border-gray-700/50 bg-gray-800/20 opacity-50"
                  : testFailures.vibration.z 
                  ? "border-red-500/40 bg-red-500/5" 
                  : "border-green-500/40 bg-green-500/5"
              }`}>
                <div className="text-gray-400 text-xs uppercase tracking-wide mb-2 flex items-center justify-between">
                  Z-Axis
                  {testFailures.vibration.z && (
                    <HiExclamation className="w-3 h-3 text-red-400" />
                  )}
                </div>
                <div className="text-2xl font-bold text-white mb-2">
                  {vibrationData.z !== null ? vibrationData.z.toFixed(1) : "--"}
                  <span className="text-sm text-gray-400 ml-1">m/s²</span>
                </div>
                <div className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                  testFailures.vibration.z ? "bg-red-900/30 text-red-400" :
                  vibrationData.z !== null ? 
                  (Math.abs(vibrationData.z) < 30 ? "bg-green-900/30 text-green-400" : "bg-red-900/30 text-red-400") 
                  : "bg-gray-900/30 text-gray-500"
                }`}>
                  {testFailures.vibration.z ? "FAILED" :
                   vibrationData.z !== null ? 
                   (Math.abs(vibrationData.z) < 30 ? "Good" : "High") 
                   : "No Data"}
                </div>
              </div>
            </div>
          </div>


        </div>
      </div>

      {/* Bottom Bar Background - Full Width */}
      <div className="fixed bottom-0 left-0 right-0 h-20 bg-gray-900 lg:absolute lg:bottom-0 lg:h-16"></div>
      
      {/* Bottom Divider - Responsive */}
      <div className="fixed bottom-16 left-0 right-0 border-t border-gray-800 z-40 lg:absolute lg:bottom-16"></div>

      {/* Action Buttons - Responsive positioning */}
      <div className="fixed bottom-4 right-4 z-50 flex space-x-3 lg:absolute lg:bottom-4 lg:right-4">
        {(() => {
          // Check if test has been completed (both motor test and ESC temperature check)
          const motorTestCompleted = motorData.testCompleted === true;
          const fullTestCompleted = motorTestCompleted && escTemperatureCheckComplete;
          
          // Check if there are any failures
          const hasFailures = Object.values(testFailures.ekf).some(f => f) || 
                              Object.values(testFailures.vibration).some(f => f) || 
                              testFailures.compassHeading || 
                              testFailures.batteryVoltage ||
                              motorData.directionTest === "failed" ||
                              escTemperatureCheckFailed;
          

          
          return (
            <>
              <button
                onClick={onFail}
                className="px-3 lg:px-4 py-2 border border-gray-600 text-gray-300 rounded-lg text-xs lg:text-sm font-medium hover:border-red-400 hover:text-red-400 hover:bg-gray-800/50 transition-all duration-200 shadow-lg"
              >
                Fail
              </button>
              
              <button
                onClick={onPass}
                disabled={!safetyConfirmed || !fullTestCompleted || hasFailures}
                className={`px-4 lg:px-6 py-2 rounded-lg text-xs lg:text-sm font-medium transition-all duration-200 shadow-lg ${
                  safetyConfirmed && fullTestCompleted && !hasFailures
                    ? "bg-green-600/80 text-white hover:bg-green-600"
                    : "bg-gray-700/50 text-gray-500 cursor-not-allowed"
                }`}
              >
                Pass
              </button>
            </>
          );
        })()}
      </div>

      {/* Safety Confirmation Dialog */}
      <SafetyConfirmationDialog 
        isOpen={showSafetyDialog}
        onConfirm={handleSafetyConfirm}
        onCancel={handleSafetyCancel}
      />

      {/* Arm Confirmation Dialog */}
      <ArmConfirmationDialog 
        isOpen={showArmConfirmation}
        onConfirm={handleArmConfirm}
        onCancel={handleArmCancel}
      />

      {/* Motor Test Confirmation Dialog */}
      <MotorTestConfirmationDialog 
        isOpen={showMotorTestConfirmation}
        onConfirm={handleMotorTestConfirm}
        onCancel={handleMotorTestCancel}
      />

      {/* Prop Direction Confirmation Dialog */}
      <PropDirectionConfirmationDialog 
        isOpen={showPropDirectionDialog}
        onConfirm={handlePropDirectionConfirm}
        onCancel={handlePropDirectionCancel}
      />

      {/* Post Motor Test Disarm Dialog */}
      <PostMotorTestDisarmDialog 
        isOpen={showPostMotorTestDisarmDialog}
        onDisarm={handlePostMotorTestDisarm}
      />

      {/* ESC Temperature Check Dialog */}
      <ESCTemperatureCheckDialog 
        isOpen={showESCTemperatureDialog}
        onConfirm={handleESCTemperatureOK}
        onCancel={handleESCTemperatureOverheated}
      />

      {/* Battery Warning Dialog */}
      <BatteryWarningDialog 
        isOpen={showBatteryWarning}
        onClose={handleBatteryWarningClose}
        currentVoltage={batteryVoltage}
      />

      {/* Help Dialog */}
      <MotorHelpDialog isOpen={showHelp} onClose={() => setShowHelp(false)} />
    </div>
  );
} 