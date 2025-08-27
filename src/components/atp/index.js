import React, { useState, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import Environment from "./steps/Environment.js";
import Firmware from "./steps/Firmware.js";
import Surfaces from "./steps/Surfaces.js";
import Motor from "./steps/Motor.js";
import Sensors from "./steps/Sensors.js";
import SummaryStep from "./steps/SummaryStep.js";
import { setMode } from "../../services/aircraft-thunks.js";
import { uploadParameters } from "../../services/parameters-thunks.js";
import {
  isAircraftMetadataSet,
} from "../../utils.js";
import { 
  HiExclamation, 
  HiCog 
} from "react-icons/hi";

// Step constants for better readability
const STEP = {
  ENVIRONMENT: 0,
  FIRMWARE: 1,
  SURFACES: 2,
  SENSORS: 3,
  MOTOR: 4,
  SUMMARY: 5,
};

// Outcome indices for stepResult array (corresponds to STEPS array order)
const OUTCOME_INDEX = {
  FIRMWARE: 0,
  SURFACES: 1,
  SENSORS: 2,
  MOTOR: 3,
};

export const STEPS = [
  { title: "Firmware" },
  { title: "Surfaces" },
  { title: "Sensors" },
  { title: "Motor" },
];

// Generalized Aircraft Setup Dialog Component
const AircraftSetupDialog = ({ isOpen, onComplete, onCancel }) => {
  const dispatch = useDispatch();
  const [currentMode, setCurrentMode] = useState(null);
  const [settingUpAutomatically, setSettingUpAutomatically] = useState(false);
  const { parametersOnboard } = useSelector((s) => s.parameters);

  // Listen for mode updates
  useEffect(() => {
    const handleHeartbeatData = (event, data) => {
      setCurrentMode(data.mode);
    };

    if (isOpen) {
      window.electronAPI.onHeartbeatData(handleHeartbeatData);
    }

    return () => {
      if (isOpen) {
        window.electronAPI.offHeartbeatData(handleHeartbeatData);
        setCurrentMode(null);
      }
    };
  }, [isOpen]);

  const handleAutomaticSetup = async () => {
    setSettingUpAutomatically(true);
    
    try {
      // Step 1: Set to manual mode
      if (currentMode !== "manual") {
        await dispatch(setMode("manual")).unwrap();
        setCurrentMode("manual");
      }

      // Step 2: Disable failsafes
      
      if (!parametersOnboard || parametersOnboard.length === 0) {
        throw new Error("Parameters not loaded for failsafe configuration");
      }

      const failsafeParams = [
        { name: "FS_SHORT_ACTN", value: 0 },
        { name: "FS_LONG_ACTN", value: 0 },
        { name: "FS_GCS_ENABL", value: 0 },
        { name: "THR_FAILSAFE", value: 0 },
      ];

      const parametersToUpload = [];

      for (const param of failsafeParams) {
        const onboardParam = parametersOnboard.find(
          (p) => p.name === param.name
        );
        if (onboardParam) {
          parametersToUpload.push({
            ...onboardParam,
            value: param.value.toString(),
          });
        } else {
          console.warn(
            `Parameter ${param.name} not found in onboard parameters`
          );
        }
      }

      if (parametersToUpload.length === 0) {
        throw new Error("No failsafe parameters found to update");
      }

      await dispatch(uploadParameters({
        commitMessage: "Disable failsafes for verification testing",
        parameters: parametersToUpload,
        silentUpload: true
      })).unwrap();

      onComplete();
    } catch (error) {
      console.error("Error during aircraft setup:", error);
      alert(`Setup failed: ${error.message}`);
    } finally {
      setSettingUpAutomatically(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-orange-500/20 rounded-full flex items-center justify-center">
              <HiCog className="w-6 h-6 text-orange-400" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-white">
                Aircraft Verification Setup
              </h3>
              <p className="text-gray-400 text-sm">
                Automatic configuration required for testing
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-orange-500/10 border border-orange-500/30 rounded-lg p-4">
            <p className="text-orange-200 text-sm font-medium leading-relaxed">
              Before conducting verification tests, the aircraft will be set to <strong>MANUAL</strong> mode and certain failsafe parameters will be temporarily disabled to enable comprehensive testing.
            </p>
          </div>

          <div className="bg-gray-900/50 border border-gray-600 rounded-lg p-4">
            <h4 className="text-sm font-medium text-white mb-2">Parameters to be modified:</h4>
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-300">FS_GCS_ENABL</span>
                <span className="text-gray-400">Ground Control Station failsafe</span>
                <span className="text-rf-orange font-mono">0</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-300">FS_LONG_ACTN</span>
                <span className="text-gray-400">Long failsafe action</span>
                <span className="text-rf-orange font-mono">0</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-300">FS_SHORT_ACTN</span>
                <span className="text-gray-400">Short failsafe action</span>
                <span className="text-rf-orange font-mono">0</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-300">THR_FAILSAFE</span>
                <span className="text-gray-400">Throttle failsafe</span>
                <span className="text-rf-orange font-mono">0</span>
              </div>
            </div>
          </div>

          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3">
            <div className="flex items-start space-x-2">
              <HiExclamation className="w-4 h-4 text-yellow-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-yellow-300 text-xs font-medium">Important Safety Note</p>
                <p className="text-gray-300 text-xs mt-1">
                  All safety configurations will be automatically restored to their original settings 
                  when verification testing is complete. This ensures normal flight safety is maintained.
                </p>
              </div>
            </div>
          </div>

          <div className="flex space-x-3 pt-4 border-t border-gray-700">
            <button
              onClick={onCancel}
              className="flex-1 px-4 py-2 bg-gray-700 text-gray-300 rounded-lg text-sm font-medium hover:bg-gray-600 transition-colors"
            >
              Cancel Testing
            </button>
            <button
              onClick={handleAutomaticSetup}
              disabled={settingUpAutomatically}
              className={`flex-1 px-6 py-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                settingUpAutomatically
                  ? "bg-gray-700/50 text-gray-500 cursor-not-allowed"
                  : "bg-gradient-to-r from-orange-600 to-orange-700 text-white hover:from-orange-700 hover:to-orange-800"
              }`}
            >
              {settingUpAutomatically ? (
                <div className="flex items-center justify-center space-x-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  <span>Configuring Aircraft...</span>
                </div>
              ) : (
                <div className="flex items-center justify-center space-x-2">
                  <span>Begin Automatic Setup</span>
                </div>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function Atp() {
  const { type, config, sn } = useSelector((s) => s.aircraft);
  const { platforms: rapidFlightPlatforms = [] } = useSelector(
    (s) => s.rapidFlightMetadata
  );

  /******************
   * Local component state
   ******************/
  const [currentStep, setCurrentStep] = useState(STEP.ENVIRONMENT);
  const [selectedEnvironment, setSelectedEnvironment] = useState(null);
  const [selectedProgram, setSelectedProgram] = useState(null);
  
  // Aircraft setup state
  const [showSetupDialog, setShowSetupDialog] = useState(false);
  const [setupComplete, setSetupComplete] = useState(false);

  // Track per-page outcome: 'pending' | 'pass' | 'fail'
  const [stepResult, setStepResult] = useState(() =>
    STEPS.map(() => "pending")
  );

  // Track additional verification data
  const [verificationData, setVerificationData] = useState({
    firmware: {
      RfArdupilot: { version: null, hash: null, expectedHash: null },
      LuaScripts: { version: null, hash: null },
      AirDataModule: { version: null, hash: null },
      PowerController: { version: null, hash: null },
      VmsController: { version: null, hash: null },
    },
    surfaces: {
      result: null, // Just pass/fail, no trim deltas
    },
    motor: {
      // Will be populated with averages and maximums only
    },
    sensors: {
      satelliteCount: null,
      hdop: null,
    },
  });

  // Show setup dialog after firmware step completion
  useEffect(() => {
    if (currentStep === STEP.SURFACES && !setupComplete && !showSetupDialog) {
      setShowSetupDialog(true);
    }
  }, [currentStep, setupComplete, showSetupDialog]);

  /**********************
   * Navigation helpers
   **********************/
  const advance = () => setCurrentStep((p) => p + 1);
  const recordOutcome = (idx, outcome) =>
    setStepResult((prev) => {
      const copy = [...prev];
      copy[idx] = outcome;
      return copy;
    });

  /* --- helper: go backward ---------------------------------- */
  const goBack = () => {
    if (currentStep === STEP.ENVIRONMENT) return;
    setCurrentStep((s) => Math.max(STEP.ENVIRONMENT, s - 1));
  };

  /**********************
   * Setup handlers
   **********************/
  const handleSetupComplete = () => {
    setSetupComplete(true);
    setShowSetupDialog(false);
  };

  const handleSetupCancel = () => {
    setShowSetupDialog(false);
    // Go back to firmware step
    setCurrentStep(STEP.FIRMWARE);
  };

  /**********************
   * Verification data helpers
   **********************/
  const updateFirmwareData = (firmwareData) => {
    setVerificationData(prev => ({
      ...prev,
      firmware: firmwareData
    }));
  };

  const updateSurfacesData = (result) => {
    setVerificationData(prev => ({
      ...prev,
      surfaces: { result }
    }));
  };

  const updateMotorData = (motorData) => {
    setVerificationData(prev => ({
      ...prev,
      motor: motorData
    }));
  };

  const updateSensorsData = (satelliteCount, hdop) => {
    setVerificationData(prev => ({
      ...prev,
      sensors: { satelliteCount, hdop }
    }));
  };

  const updateSelectedProgram = (program) => {
    setSelectedProgram(program);
  };

  /*********************
   * Render per-step UI
   *********************/
  /* ---------- decide which "page" to render ---------------- */
  let page = null;

  if (currentStep >= STEP.SUMMARY) {
    page = <SummaryStep stepResult={stepResult} verificationData={verificationData} selectedEnvironment={selectedEnvironment} selectedProgram={selectedProgram} />;
  } else if (currentStep === STEP.ENVIRONMENT) {
    page = (
      <Environment
        onPass={() => {
          // Environment selection doesn't get recorded in summary
          advance();
        }}
        onFail={() => {
          // Environment selection doesn't get recorded in summary
          advance();
        }}
        onEnvironmentSelect={(env) => {
          setSelectedEnvironment(env);
        }}
      />
    );
  } else if (currentStep === STEP.FIRMWARE) {
    page = (
      <Firmware
        initialName={
          isAircraftMetadataSet([type, config])
            ? rapidFlightPlatforms.find(
                (p) => p.type === type && p.config === config
              )?.name
            : rapidFlightPlatforms[0]?.name
        }
        initialSerial={sn ?? ""}
        platforms={rapidFlightPlatforms}
        selectedEnvironment={selectedEnvironment}
        onPass={() => {
          recordOutcome(OUTCOME_INDEX.FIRMWARE, "pass");
          advance();
        }}
        onFail={() => {
          recordOutcome(OUTCOME_INDEX.FIRMWARE, "fail");
          advance();
        }}
        onDataCollection={updateFirmwareData}
        onProgramSelection={updateSelectedProgram}
      />
    );
  } else if (currentStep === STEP.SURFACES && setupComplete) {
    page = (
              <Surfaces
          onPass={() => {
            recordOutcome(OUTCOME_INDEX.SURFACES, "pass");
            advance();
          }}
          onFail={() => {
            recordOutcome(OUTCOME_INDEX.SURFACES, "fail");
            advance();
          }}
        onDataCollection={updateSurfacesData}
      />
    );
  } else if (currentStep === STEP.SENSORS && setupComplete) {
    page = (
              <Sensors
          onPass={() => {
            recordOutcome(OUTCOME_INDEX.SENSORS, "pass");
            advance();
          }}
          onFail={() => {
            recordOutcome(OUTCOME_INDEX.SENSORS, "fail");
            advance();
          }}
        onDataCollection={updateSensorsData}
      />
    );
  } else if (currentStep === STEP.MOTOR && setupComplete) {
    page = (
              <Motor
          onPass={() => {
            recordOutcome(OUTCOME_INDEX.MOTOR, "pass");
            advance();
          }}
          onFail={() => {
            recordOutcome(OUTCOME_INDEX.MOTOR, "fail");
            advance();
          }}
        onDataCollection={updateMotorData}
      />
    );
  }

  /* map current index for the header  (summary == last step) */
  const progressIndex =
    currentStep >= STEP.SUMMARY ? STEP.MOTOR : currentStep;

  /* ---------- wrap page with header (just bar) -------------- */
  return (
    <div className="flex flex-col h-full relative">

      {/* actual page */}
      <div className="flex-1 min-h-0">
        {page}
      </div>

      {/* bottom-left back button */}
      {progressIndex > STEP.ENVIRONMENT && (
        <button
          onClick={goBack}
          className="absolute bottom-4 left-4 z-50 px-3 py-1.5 text-sm font-medium
                     text-gray-300 hover:text-white bg-gray-800/60
                     rounded-md border border-gray-600 hover:bg-gray-700/80
                     focus:outline-none"
        >
          &lt; Back
        </button>
      )}

      {/* Aircraft Setup Dialog */}
      <AircraftSetupDialog 
        isOpen={showSetupDialog}
        onComplete={handleSetupComplete}
        onCancel={handleSetupCancel}
      />
    </div>
  );
}