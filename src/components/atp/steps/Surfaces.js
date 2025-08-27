import React, { useState, useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { manualControl } from "../../../services/aircraft-thunks.js";
import { uploadParameters } from "../../../services/parameters-thunks.js";
import Aircraft3DViewer from "./Aircraft3DViewer.js";
import { TbAngle } from "react-icons/tb";
import { CiCalculator1 } from "react-icons/ci";
import { HiQuestionMarkCircle } from "react-icons/hi";
import { SurfacesHelpDialog } from "../dialogs/index.js";

// Error boundary for 3D viewer
class Aircraft3DErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error(
      "Aircraft3D Error Boundary caught an error:",
      error,
      errorInfo
    );

    // Log to electron
    if (window.electronAPI && window.electronAPI.logError) {
      window.electronAPI.logError(
        `Aircraft3D Component Error: ${error.message}\nStack: ${error.stack}\nComponent Stack: ${errorInfo.componentStack}`
      );
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="relative h-[500px] bg-gray-800/50 border border-gray-700/50 rounded-xl overflow-hidden flex items-center justify-center">
          <div className="text-center space-y-4">
            <div className="text-red-400 text-lg">3D Model Unavailable</div>
            <div className="text-gray-400 text-sm">
              The aircraft 3D model could not be loaded
            </div>
            <div className="text-xs text-gray-500">
              Surface testing will continue to work normally
            </div>
            <button
              onClick={() => this.setState({ hasError: false, error: null })}
              className="px-4 py-2 bg-orange-600 text-white rounded-lg text-sm hover:bg-orange-700"
            >
              Retry 3D Model
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}



export default function Surfaces({ onPass, onFail, onDataCollection }) {
  const dispatch = useDispatch();
  const [activeKeys, setActiveKeys] = useState(new Set());
  const [checkedItems, setCheckedItems] = useState({
    trim: false,
    pitch: false,
    roll: false,
    yaw: false,
  });
  const [showHelp, setShowHelp] = useState(false);
  const [selectedSurface, setSelectedSurface] = useState("");

  // Flight mode state
  const [flightMode, setFlightMode] = useState(null);

  const { parametersOnboard } = useSelector((s) => s.parameters);
  const { type, config } = useSelector((s) => s.aircraft);
  const { platforms: metadataPlatforms = [] } = useSelector((s) => s.rapidFlightMetadata);

  // Get aircraft surfaces from platform configuration
  const aircraftSurfaces = useMemo(() => {
    const platform = metadataPlatforms.find(p => 
      p.type === type?.toString() && p.config === config?.toString()
    );
    return platform?.surfaces || [];
  }, [metadataPlatforms, type, config]);

  // Initialize surface animations based on actual aircraft surfaces
  const getInitialSurfaceAnimations = useMemo(() => {
    const animations = {};
    aircraftSurfaces.forEach((surface) => {
      animations[surface.name] = { roll: 0, pitch: 0, yaw: 0 };
    });
    return animations;
  }, [aircraftSurfaces]);

  const [surfaceAnimations, setSurfaceAnimations] = useState(
    getInitialSurfaceAnimations
  );

  // Determine current test item in linear flow (needed by highlightedSurfaces)
  const currentTestItem = useMemo(() => {
    // Trim verification happens separately - only check surface tests here
    if (!checkedItems.trim) return null; // Must complete trim first
    if (!checkedItems.pitch) return "pitch";
    if (!checkedItems.roll) return "roll";
    if (!checkedItems.yaw) return "yaw";
    return null; // All complete
  }, [checkedItems]);

  // Determine which surfaces should be highlighted based on current test step
  const highlightedSurfaces = useMemo(() => {
    // If in surface testing phase (trim is complete), highlight surfaces for current test
    if (checkedItems.trim && currentTestItem) {
      const surfacesToHighlight = [];

      aircraftSurfaces.forEach((surface) => {
        let shouldHighlight = false;

        switch (currentTestItem) {
          case "pitch":
            shouldHighlight =
              surface.pitch_up !== 0 || surface.pitch_down !== 0;
            break;
          case "roll":
            shouldHighlight =
              surface.roll_left !== 0 || surface.roll_right !== 0;
            break;
          case "yaw":
            shouldHighlight = surface.yaw_left !== 0 || surface.yaw_right !== 0;
            break;
        }

        if (shouldHighlight) {
          surfacesToHighlight.push(surface.name);
        }
      });

      return surfacesToHighlight;
    }

    // If in trim phase, show the selected trim surface
    if (selectedSurface && !checkedItems.trim) {
      // Find the actual surface name from the configuration to ensure proper case
      const surfaceData = aircraftSurfaces.find(
        (surface) =>
          surface.name.toLowerCase() === selectedSurface.toLowerCase()
      );

      const trimSurface = surfaceData ? surfaceData.name : selectedSurface;
      return [trimSurface];
    }

    return [];
  }, [checkedItems.trim, currentTestItem, aircraftSurfaces, selectedSurface]);

  // Update surface animations when aircraft configuration changes
  useEffect(() => {
    setSurfaceAnimations(getInitialSurfaceAnimations);
  }, [type, config, aircraftSurfaces.length, getInitialSurfaceAnimations]);

  // Parameter mapping for trim surfaces
  const TRIM_PARAMETER_MAP = useMemo(() => {
    return aircraftSurfaces.reduce((map, surface) => {
      if (surface.servoChannel) {
        map[surface.name.toLowerCase()] = `${surface.servoChannel}_TRIM`;
      }
      return map;
    }, {});
  }, [aircraftSurfaces]);

  // Initialize trim values from vehicle parameters
  const getInitialTrimValues = useMemo(() => {
    const initialValues = {};
    Object.keys(TRIM_PARAMETER_MAP).forEach((surface) => {
      const paramName = TRIM_PARAMETER_MAP[surface];
      const param = parametersOnboard?.find((p) => p.name === paramName);
      initialValues[surface] = param ? parseInt(param.value) : 1500;
    });
    return initialValues;
  }, [TRIM_PARAMETER_MAP, parametersOnboard]);

  const [trimValues, setTrimValues] = useState(getInitialTrimValues);

  // Track which surfaces have had their trim values modified in this session
  const [modifiedTrimSurfaces, setModifiedTrimSurfaces] = useState(new Set());

  // Configurable trim step size (in microseconds)
  const [trimStepSize, setTrimStepSize] = useState(5);

  // Initialize selectedSurface when aircraftSurfaces is available
  useEffect(() => {
    if (aircraftSurfaces.length > 0 && !selectedSurface) {
      setSelectedSurface(aircraftSurfaces[0].name.toLowerCase());
    }
  }, [aircraftSurfaces, selectedSurface]);

  // Get current surface metadata and calculate trim range
  const currentSurfaceData = useMemo(() => {
    return selectedSurface
      ? aircraftSurfaces.find(
          (surface) =>
            surface.name.toLowerCase() === selectedSurface.toLowerCase()
        )
      : null;
  }, [selectedSurface, aircraftSurfaces]);

  const minTrimValue = useMemo(() => {
    return currentSurfaceData ? 1500 + currentSurfaceData.min : 1000;
  }, [currentSurfaceData]);

  const maxTrimValue = useMemo(() => {
    return currentSurfaceData ? 1500 + currentSurfaceData.max : 2000;
  }, [currentSurfaceData]);

  // Check if current surface servo is reversed
  const isServoReversed = useMemo(() => {
    if (!currentSurfaceData || !currentSurfaceData.servoChannel || !parametersOnboard) {
      return false;
    }
    
    const reversedParamName = `${currentSurfaceData.servoChannel}_REVERSED`;
    const reversedParam = parametersOnboard.find((p) => p.name === reversedParamName);
    return reversedParam ? parseInt(reversedParam.value) === 1 : false;
  }, [currentSurfaceData, parametersOnboard]);

  // Keyboard event handlers
  useEffect(() => {
    const handleKeyDown = async (event) => {
      const { key, shiftKey } = event;
      const keyCombo = shiftKey ? `shift+${key}` : key;

      // Prevent default behavior for arrow keys
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(key)) {
        event.preventDefault();
      }

      // Avoid multiple rapid calls for the same key
      if (activeKeys.has(keyCombo)) return;

      setActiveKeys((prev) => new Set(prev).add(keyCombo));

      try {
        switch (key) {
          case "ArrowUp":
            await dispatch(
              manualControl({ axis: "pitch", value: 1000 })
            ).unwrap();
            break;
          case "ArrowDown":
            await dispatch(
              manualControl({ axis: "pitch", value: -1000 })
            ).unwrap();
            break;
          case "ArrowLeft":
            if (shiftKey) {
              await dispatch(
                manualControl({ axis: "yaw", value: -1000 })
              ).unwrap();
            } else {
              await dispatch(
                manualControl({ axis: "roll", value: -1000 })
              ).unwrap();
            }
            break;
          case "ArrowRight":
            if (shiftKey) {
              await dispatch(
                manualControl({ axis: "yaw", value: 1000 })
              ).unwrap();
            } else {
              await dispatch(
                manualControl({ axis: "roll", value: 1000 })
              ).unwrap();
            }
            break;
          default:
            break;
        }
      } catch (error) {
        console.error(`Error controlling surfaces with keyboard:`, error);
      }
    };

    const handleKeyUp = async (event) => {
      const { key, shiftKey } = event;
      const keyCombo = shiftKey ? `shift+${key}` : key;

      // Remove the key from activeKeys when released
      setActiveKeys((prev) => {
        const newSet = new Set(prev);
        newSet.delete(keyCombo);
        return newSet;
      });
    };

    // Add event listeners
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    // Cleanup
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [dispatch, aircraftSurfaces]);

  const allItemsChecked = useMemo(() => {
    return Object.values(checkedItems).every(Boolean);
  }, [checkedItems]);

  // Update trim values when parameters change
  useEffect(() => {
    if (parametersOnboard) {
      setTrimValues(getInitialTrimValues);
    }
  }, [parametersOnboard, getInitialTrimValues]);

  // Collect surfaces test result for verification data
  const collectSurfacesResult = (result) => {

    if (onDataCollection) {
      onDataCollection(result);
    }
  };


  // Determine if a test item can be checked (linear flow)
  const canCheckTestItem = (item) => {
    if (item === "trim") {
      return true; // Trim can always be checked/unchecked when available
    }

    // Can always uncheck a checked item
    if (checkedItems[item]) {
      return true;
    }

    // For surface tests, trim must be completed first
    if (!checkedItems.trim) {
      return false;
    }
    return currentTestItem === item;
  };

  const toggleChecklistItem = async (item) => {
    if (canCheckTestItem(item)) {
      const newCheckedState = !checkedItems[item];

      // If unchecking, also uncheck all subsequent items in the flow
      if (!newCheckedState) {
        const testOrder = ["trim", "pitch", "roll", "yaw"];
        const currentIndex = testOrder.indexOf(item);
        const updatedItems = { ...checkedItems };

        // Uncheck this item and all subsequent ones
        for (let i = currentIndex; i < testOrder.length; i++) {
          updatedItems[testOrder[i]] = false;
        }

        setCheckedItems(updatedItems);
      } else {
        // If checking, just update this item
        setCheckedItems((prev) => ({
          ...prev,
          [item]: newCheckedState,
        }));
      }

      // If verifying trim and some trim values were modified, write min/max parameters
      if (item === "trim" && newCheckedState) {
        await writeMinMaxParameters();
      }
    }
  };

  // Write min/max parameters for all modified trim surfaces
  const writeMinMaxParameters = async () => {
    try {
      const parametersToUpload = [];

      // Calculate min/max for each modified surface
      for (const surfaceName of modifiedTrimSurfaces) {
        const surfaceData = aircraftSurfaces.find(
          (surface) => surface.name.toLowerCase() === surfaceName.toLowerCase()
        );

        if (!surfaceData || !surfaceData.servoChannel) {
          console.warn(`Surface data not found for: ${surfaceName}`);
          continue;
        }

        const currentTrimValue = trimValues[surfaceName] || 1500;
        const minValue = currentTrimValue + surfaceData.min;
        const maxValue = currentTrimValue + surfaceData.max;

        const servoChannel = surfaceData.servoChannel;
        const minParamName = `${servoChannel}_MIN`;
        const maxParamName = `${servoChannel}_MAX`;

        // Find the parameter objects from parametersOnboard
        const minParam = parametersOnboard?.find(
          (p) => p.name === minParamName
        );
        const maxParam = parametersOnboard?.find(
          (p) => p.name === maxParamName
        );

        if (minParam) {
          parametersToUpload.push({
            ...minParam,
            value: minValue.toString(),
          });
        } else {
          console.warn(
            `Parameter ${minParamName} not found in onboard parameters`
          );
        }

        if (maxParam) {
          parametersToUpload.push({
            ...maxParam,
            value: maxValue.toString(),
          });
        } else {
          console.warn(
            `Parameter ${maxParamName} not found in onboard parameters`
          );
        }


      }

      if (parametersToUpload.length > 0) {
        // Upload all min/max parameters
        await dispatch(
          uploadParameters({
            commitMessage: `Set min/max parameters for verified trim surfaces`,
            parameters: parametersToUpload,
            silentUpload: true,
          })
        ).unwrap();


      }
    } catch (error) {
      console.error("Error writing min/max parameters:", error);
      alert(`Failed to write min/max parameters: ${error.message}`);
    }
  };

  // Handle trim value changes
  const handleTrimChange = async (surface, value) => {
    const newTrimValues = {
      ...trimValues,
      [surface]: value,
    };
    setTrimValues(newTrimValues);

    // Track that this surface has been modified in this session
    setModifiedTrimSurfaces((prev) => new Set(prev).add(surface));

    // Upload parameter to vehicle
    try {
      const paramName = TRIM_PARAMETER_MAP[surface];
      if (!paramName) {
        throw new Error(`No parameter mapping found for surface: ${surface}`);
      }

      // Find the parameter object from parametersOnboard
      const param = parametersOnboard?.find((p) => p.name === paramName);
      if (!param) {
        throw new Error(
          `Parameter ${paramName} not found in onboard parameters`
        );
      }

      // Create parameter object with new value
      const parameterToUpload = {
        ...param,
        value: value.toString(),
      };



      // Upload parameter with silent upload
      await dispatch(
        uploadParameters({
          commitMessage: `Adjust ${surface} trim to ${value}μs`,
          parameters: [parameterToUpload],
          silentUpload: true,
          noDownload: true
        })
      ).unwrap();
    } catch (error) {
      console.error("Error setting trim:", error);
      // Revert the local state if upload failed
      setTrimValues(trimValues);
      alert(`Failed to set trim: ${error.message}`);
    }
  };

  const checklistItems = [
    {
      key: "pitch",
      label: "Pitch",
      description: "Elevator response (↑↓ arrows)",
    },
    {
      key: "roll",
      label: "Roll",
      description: "Aileron response (←→ arrows)",
    },
    {
      key: "yaw",
      label: "Yaw",
      description: "Rudder response (Shift+←→)",
    },
  ];

  // Listen for flight mode updates
  useEffect(() => {
    const handleHeartbeatData = (event, data) => {
      if (data.mode) {
        setFlightMode(data.mode);
      }
    };

    window.electronAPI.onHeartbeatData(handleHeartbeatData);

    // Cleanup on unmount
    return () => {
      window.electronAPI.offHeartbeatData(handleHeartbeatData);
      setFlightMode(null);
    };
  }, []);

  return (
    <div className="flex flex-col h-full bg-gray-900 text-white relative">
      {/* Header */}
      <div className="border-b border-gray-800 px-4 lg:px-8 py-3 lg:py-4 flex-shrink-0">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-lg lg:text-xl font-bold text-white tracking-tight">
              Surface Testing
            </h1>
            <p className="text-gray-400 text-xs lg:text-sm">
              Verify aircraft control surfaces using real-time manual control
            </p>
          </div>
          <button
            onClick={() => setShowHelp(true)}
            className="flex items-center space-x-1 lg:space-x-2 px-2 lg:px-3 py-1.5 lg:py-2 bg-gray-700/50 hover:bg-gray-600/50 border border-gray-600 hover:border-gray-500 rounded-lg text-gray-300 hover:text-white transition-all duration-200"
          >
            <HiQuestionMarkCircle className="w-3 h-3 lg:w-4 lg:h-4" />
            <span className="text-xs lg:text-sm font-medium">Help</span>
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col px-4 lg:px-8 py-3 lg:py-4 pb-20 min-h-0 overflow-y-auto">
        {/* Status Row - Full Width Alerts */}

        {/* Main Content */}
        <div className="space-y-4 lg:space-y-6">
          {/* 3D Model - Responsive Height */}
          <div className="relative w-full aspect-[16/9] min-h-[350px] max-h-[500px] lg:h-[400px] xl:h-[450px] bg-gray-800/50 border border-gray-700/50 rounded-xl overflow-hidden">
            <Aircraft3DErrorBoundary>
              <Aircraft3DViewer
                surfaceAnimations={surfaceAnimations}
                highlightedSurfaces={highlightedSurfaces}
                activeKeys={activeKeys}
                aircraftSurfaces={aircraftSurfaces}
              />
            </Aircraft3DErrorBoundary>

            {/* Overlaid Keyboard Controls */}
            <div className="absolute top-2 lg:top-4 left-2 lg:left-4 bg-gray-800/90 backdrop-blur-md border border-gray-700/60 rounded-xl p-3 lg:p-4 shadow-xl">
              <h4 className="text-xs lg:text-sm font-semibold text-white mb-2 lg:mb-3 tracking-wide">
                Keyboard Controls
              </h4>
              <div className="space-y-2 lg:space-y-2.5 text-xs lg:text-sm">
                <div className="flex items-center justify-between min-w-28 lg:min-w-36">
                  <span className="text-gray-200 font-medium">Pitch</span>
                  <div className="flex space-x-1 lg:space-x-1.5">
                    <kbd className="px-1.5 lg:px-2 py-0.5 lg:py-1 bg-gray-700/80 border border-gray-600/60 rounded-md text-gray-100 font-semibold text-xs shadow-sm">
                      ↑
                    </kbd>
                    <kbd className="px-1.5 lg:px-2 py-0.5 lg:py-1 bg-gray-700/80 border border-gray-600/60 rounded-md text-gray-100 font-semibold text-xs shadow-sm">
                      ↓
                    </kbd>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-200 font-medium">Roll</span>
                  <div className="flex space-x-1 lg:space-x-1.5">
                    <kbd className="px-1.5 lg:px-2 py-0.5 lg:py-1 bg-gray-700/80 border border-gray-600/60 rounded-md text-gray-100 font-semibold text-xs shadow-sm">
                      ←
                    </kbd>
                    <kbd className="px-1.5 lg:px-2 py-0.5 lg:py-1 bg-gray-700/80 border border-gray-600/60 rounded-md text-gray-100 font-semibold text-xs shadow-sm">
                      →
                    </kbd>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-200 font-medium">Yaw</span>
                  <div className="flex space-x-1 lg:space-x-1.5">
                    <kbd className="px-1 lg:px-1.5 py-0.5 lg:py-1 bg-gray-700/80 border border-gray-600/60 rounded-md text-gray-100 font-semibold text-xs shadow-sm">
                      Shift
                    </kbd>
                    <kbd className="px-1.5 lg:px-2 py-0.5 lg:py-1 bg-gray-700/80 border border-gray-600/60 rounded-md text-gray-100 font-semibold text-xs shadow-sm">
                      ←
                    </kbd>
                    <kbd className="px-1.5 lg:px-2 py-0.5 lg:py-1 bg-gray-700/80 border border-gray-600/60 rounded-md text-gray-100 font-semibold text-xs shadow-sm">
                      →
                    </kbd>
                  </div>
                </div>
              </div>
            </div>

            {/* Flight Mode Display */}
            <div className={`absolute top-2 lg:top-4 right-2 lg:right-4 text-center px-3 py-2 rounded-lg border text-sm lg:text-base font-bold tracking-wider shadow-xl ${
              flightMode === "MANUAL" 
                ? "bg-green-500/20 border-green-500/50 text-green-300"
                : flightMode 
                ? "bg-red-500/20 border-red-500/50 text-red-300"
                : "bg-gray-700/30 border-gray-600/50 text-gray-400"
            }`}>
              {flightMode || "UNKNOWN"}
            </div>
          </div>

          {/* Controls Section Below 3D Model - Responsive Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
            {/* Trim Controls */}
            <div className="space-y-3 lg:space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <CiCalculator1 className="w-4 h-4 lg:w-5 lg:h-5 text-rf-orange" />
                  <h3 className="text-base lg:text-lg font-semibold text-white tracking-tight">
                    Surface Trim
                  </h3>
                </div>
                <div
                  className={`flex items-center space-x-2 px-2 lg:px-3 py-1.5 lg:py-2 rounded-xl border transition-all duration-300 cursor-pointer ${
                    checkedItems.trim
                      ? "border-green-500/50 bg-green-500/10"
                      : "border-rf-orange/60 bg-rf-orange/5"
                  }`}
                  onClick={() => toggleChecklistItem("trim")}
                >
                  <div
                    className={`flex items-center justify-center w-3 h-3 lg:w-4 lg:h-4 rounded border-2 transition-all duration-200 ${
                      checkedItems.trim
                        ? "bg-green-500 border-green-500"
                        : "border-rf-orange"
                    }`}
                  >
                    {checkedItems.trim && (
                      <svg
                        className="w-2 lg:w-2.5 h-2 lg:h-2.5 text-white"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    )}
                  </div>
                  <span
                    className={`font-medium text-xs lg:text-sm ${
                      checkedItems.trim ? "text-green-300" : "text-white"
                    }`}
                  >
                    Trimmed
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 lg:gap-4">
                {/* Surface Selection and Step Size */}
                <div className="space-y-3 lg:space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs lg:text-sm font-medium text-white">
                      Select Surface
                    </label>
                    <select
                      value={selectedSurface}
                      onChange={(e) => {
                        setSelectedSurface(e.target.value);
                      }}
                      disabled={false}
                      className="w-full px-3 py-2 lg:py-2.5 bg-gray-700/80 border border-gray-600/60 rounded-lg text-white text-xs lg:text-sm focus:outline-none focus:ring-2 focus:ring-rf-orange/50 focus:border-rf-orange"
                    >
                      {aircraftSurfaces && aircraftSurfaces.length > 0 ? (
                        aircraftSurfaces.map((surface) => (
                          <option
                            key={surface.name}
                            value={surface.name.toLowerCase()}
                          >
                            {surface.name.replace("_", " ")}
                          </option>
                        ))
                      ) : (
                        <option value="">No surfaces configured</option>
                      )}
                    </select>
                  </div>

                  {/* Step Size Configuration */}
                  <div className="space-y-2">
                    <label className="text-xs lg:text-sm font-medium text-white">
                      Step Size
                    </label>
                    <select
                      value={trimStepSize}
                      onChange={(e) =>
                        setTrimStepSize(parseInt(e.target.value))
                      }
                      disabled={false}
                      className="w-full px-3 py-2 lg:py-2.5 bg-gray-700/80 border border-gray-600/60 rounded-lg text-white text-xs lg:text-sm focus:outline-none focus:ring-2 focus:ring-rf-orange/50 focus:border-rf-orange"
                    >
                      <option value={1}>1 μs</option>
                      <option value={2}>2 μs</option>
                      <option value={5}>5 μs</option>
                      <option value={10}>10 μs</option>
                      <option value={20}>20 μs</option>
                      <option value={50}>50 μs</option>
                    </select>
                  </div>
                </div>

                {/* Trim Controls */}
                <div className="space-y-3">
                  <label className="text-xs lg:text-sm font-medium text-white">
                    Adjustment
                  </label>
                  <div className="space-y-2 lg:space-y-3">
                    {/* Current Value Display */}
                    <div className="bg-gray-800/60 border border-gray-700/50 rounded-lg p-2 lg:p-3 text-center">
                      <div className="text-lg lg:text-xl font-bold text-white">
                        {trimValues[selectedSurface] || 1500}
                        <span className="text-xs lg:text-sm text-gray-400 ml-1">
                          μs
                        </span>
                      </div>
                      <div className="text-xs text-gray-300 mt-1">
                        PWM Value
                      </div>
                    </div>

                    {/* Trim Buttons */}
                    <div className="flex space-x-2 lg:space-x-3">
                      <button
                        onClick={() => {
                          const currentValue = trimValues[selectedSurface] || 1500;
                          const adjustment = isServoReversed ? trimStepSize : -trimStepSize;
                          const newValue = Math.max(minTrimValue, Math.min(maxTrimValue, currentValue + adjustment));
                          handleTrimChange(selectedSurface, newValue);
                        }}
                        disabled={
                          isServoReversed 
                            ? (trimValues[selectedSurface] || 1500) >= maxTrimValue
                            : (trimValues[selectedSurface] || 1500) <= minTrimValue
                        }
                        className={`flex-1 px-3 lg:px-4 py-2 lg:py-2.5 rounded-lg text-xs lg:text-sm font-medium transition-all duration-200 shadow-sm ${
                          (isServoReversed 
                            ? (trimValues[selectedSurface] || 1500) >= maxTrimValue
                            : (trimValues[selectedSurface] || 1500) <= minTrimValue)
                            ? "bg-gray-700/50 text-gray-400 cursor-not-allowed border border-gray-600/50"
                            : "bg-gradient-to-r from-rf-orange to-orange-600 text-white hover:from-rf-orange-hover hover:to-orange-700 border border-rf-orange/30 hover:border-rf-orange/50"
                        }`}
                      >
                        <div className="flex items-center justify-center space-x-1 lg:space-x-2">
                          <svg
                            className="w-3 h-3 lg:w-4 lg:h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 9l-7 7-7-7"
                            />
                          </svg>
                          <span>Trim Down</span>
                        </div>
                      </button>
                      <button
                        onClick={() => {
                          const currentValue = trimValues[selectedSurface] || 1500;
                          const adjustment = isServoReversed ? -trimStepSize : trimStepSize;
                          const newValue = Math.max(minTrimValue, Math.min(maxTrimValue, currentValue + adjustment));
                          handleTrimChange(selectedSurface, newValue);
                        }}
                        disabled={
                          isServoReversed 
                            ? (trimValues[selectedSurface] || 1500) <= minTrimValue
                            : (trimValues[selectedSurface] || 1500) >= maxTrimValue
                        }
                        className={`flex-1 px-3 lg:px-4 py-2 lg:py-2.5 rounded-lg text-xs lg:text-sm font-medium transition-all duration-200 shadow-sm ${
                          (isServoReversed 
                            ? (trimValues[selectedSurface] || 1500) <= minTrimValue
                            : (trimValues[selectedSurface] || 1500) >= maxTrimValue)
                            ? "bg-gray-700/50 text-gray-400 cursor-not-allowed border border-gray-600/50"
                            : "bg-gradient-to-r from-rf-orange to-orange-600 text-white hover:from-rf-orange-hover hover:to-orange-700 border border-rf-orange/30 hover:border-rf-orange/50"
                        }`}
                      >
                        <div className="flex items-center justify-center space-x-1 lg:space-x-2">
                          <svg
                            className="w-3 h-3 lg:w-4 lg:h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M5 15l7-7 7 7"
                            />
                          </svg>
                          <span>Trim Up</span>
                        </div>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Surface Testing Controls */}
            <div className="space-y-3 lg:space-y-4">
              <div className="flex items-center space-x-2">
                <TbAngle className="w-4 h-4 lg:w-5 lg:h-5 text-rf-orange" />
                <h3 className="text-base lg:text-lg font-semibold text-white tracking-tight">
                  Surface Testing
                </h3>
              </div>

              <div className="space-y-2 lg:space-y-3">
                {checklistItems.map((item) => (
                  <div
                    key={item.key}
                    className={`flex items-center space-x-3 p-2.5 lg:p-3 rounded-lg border transition-all duration-300 ${
                      checkedItems[item.key]
                        ? "border-green-500/40 bg-green-500/5 cursor-pointer"
                        : currentTestItem === item.key
                        ? "border-rf-orange/60 bg-rf-orange/5 cursor-pointer"
                        : "border-gray-700/50 bg-gray-800/20 opacity-50"
                    }`}
                    onClick={() =>
                      canCheckTestItem(item.key) &&
                      toggleChecklistItem(item.key)
                    }
                  >
                    <div className="flex-1">
                      <div
                        className={`font-medium text-xs lg:text-sm ${
                          checkedItems[item.key]
                            ? "text-green-300"
                            : currentTestItem === item.key
                            ? "text-white"
                            : "text-gray-500"
                        }`}
                      >
                        {item.label}
                      </div>
                      <div className="text-xs text-gray-400">
                        {item.description}
                      </div>
                    </div>
                    <div
                      className={`w-4 h-4 lg:w-5 lg:h-5 rounded border-2 flex items-center justify-center ${
                        checkedItems[item.key]
                          ? "bg-green-500 border-green-500"
                          : currentTestItem === item.key
                          ? "border-rf-orange"
                          : "border-gray-600"
                      }`}
                    >
                      {checkedItems[item.key] && (
                        <svg
                          className="w-2.5 h-2.5 lg:w-3 lg:h-3 text-white"
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path
                            fillRule="evenodd"
                            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                            clipRule="evenodd"
                          />
                        </svg>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 h-20 bg-gray-900 lg:absolute lg:bottom-0 lg:h-16"></div>

      {/* Bottom Divider - Responsive */}
      <div className="fixed bottom-16 left-0 right-0 border-t border-gray-800 z-40 lg:absolute lg:bottom-16"></div>

      {/* Action Buttons - Responsive positioning */}
      <div className="fixed bottom-4 right-4 z-50 flex space-x-3 lg:absolute lg:bottom-4 lg:right-4">
        <button
          onClick={async () => {
            // Collect result before failing
            collectSurfacesResult("fail");
            onFail();
          }}
          className="px-3 lg:px-4 py-2 border border-gray-600 text-gray-300 rounded-lg text-xs lg:text-sm font-medium hover:border-red-400 hover:text-red-400 hover:bg-gray-800/50 transition-all duration-200 shadow-lg"
        >
          Fail
        </button>
        <button
          onClick={
            allItemsChecked
              ? () => {
                  // Collect result before passing
                  collectSurfacesResult("pass");
                  onPass();
                }
              : undefined
          }
          disabled={!allItemsChecked}
          className={`px-4 lg:px-6 py-2 rounded-lg text-xs lg:text-sm font-medium transition-all duration-200 shadow-lg ${
            allItemsChecked
              ? "bg-green-600/80 text-white hover:bg-green-600"
              : "bg-gray-700/50 text-gray-500 cursor-not-allowed"
          }`}
        >
          {allItemsChecked ? "Pass" : "Complete All Checks"}
        </button>
      </div>

      {/* Help Dialog */}
      <SurfacesHelpDialog isOpen={showHelp} onClose={() => setShowHelp(false)} />
    </div>
  );
}
