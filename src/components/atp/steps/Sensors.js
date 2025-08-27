import React, { useState, useEffect } from "react";
import { MdGpsFixed, MdExplore, MdAir } from "react-icons/md";
import { HiScale, HiQuestionMarkCircle } from "react-icons/hi";
import { RiPlaneFill } from "react-icons/ri";
import { SensorsHelpDialog } from "../dialogs/index.js";



export default function Sensors({ onPass, onFail, onDataCollection }) {
  const [checkedItems, setCheckedItems] = useState({
    compass: false,
    gyros: false,
    gps: false,
    airspeed: false,
  });

  const [showHelp, setShowHelp] = useState(false);

  // Sensor data from real listeners
  const [sensorData, setSensorData] = useState({
    lat: 0,
    lon: 0,
    heading: 0,
    pitch: 0,
    roll: 0,
    yaw: 0,
    airspeed: 0,
    satellites: 0,
    hdop: 0,
    fixType: "NO_GPS",
    compassStatus: "Unknown",
    gyroStatus: "Unknown",
  });

  // Track previous heading to calculate shortest rotation path
  const [displayHeading, setDisplayHeading] = useState(0);

  // Calculate shortest rotation path for heading
  const normalizeHeading = (newHeading, currentHeading) => {
    let diff = newHeading - currentHeading;

    // Normalize to shortest path
    if (diff > 180) {
      diff -= 360;
    } else if (diff < -180) {
      diff += 360;
    }

    return currentHeading + diff;
  };

  // Update display heading when sensor heading changes
  useEffect(() => {
    setDisplayHeading((prev) => normalizeHeading(sensorData.heading, prev));
  }, [sensorData.heading]);

  // Listen for attitude data (roll, pitch, yaw)
  useEffect(() => {
    const handleAttitude = (_, data) => {
      setSensorData((prev) => ({
        ...prev,
        roll: data.roll ? (data.roll * 180) / Math.PI : prev.roll,
        pitch: data.pitch ? (data.pitch * 180) / Math.PI : prev.pitch,
        yaw: data.yaw ? (data.yaw * 180) / Math.PI : prev.yaw,
      }));
    };

    window.electronAPI.onAttitude(handleAttitude);

    return () => {
      window.electronAPI.offAttitude(handleAttitude);
    };
  }, []);

  // Listen for GPS data (satellites_visible, eph for hdop, fix type)
  useEffect(() => {
    const handleGpsRawInt = (_, data) => {
      setSensorData((prev) => ({
        ...prev,
        lat: data.lat || prev.lat,
        lon: data.lon || prev.lon,
        satellites: data.satellitesVisible || prev.satellites,
        hdop: data.eph ? data.eph / 100 : prev.hdop,
        fixType: data.fixType || prev.fixType,
      }));
    };

    window.electronAPI.onGpsRawInt(handleGpsRawInt);

    return () => {
      window.electronAPI.offGpsRawInt(handleGpsRawInt);
    };
  }, []);

  // Listen for VFR HUD data (airspeed, heading)
  useEffect(() => {
    const handleVfrHud = (_, data) => {
      setSensorData((prev) => ({
        ...prev,
        airspeed: data.airspeed || prev.airspeed,
        heading: data.heading || prev.heading,
      }));
    };

    window.electronAPI.onVfrHud(handleVfrHud);

    return () => {
      window.electronAPI.offVfrHud(handleVfrHud);
    };
  }, []);

  // Collect sensor data for verification
  const collectSensorData = () => {
    if (onDataCollection) {
      onDataCollection(sensorData.satellites, sensorData.hdop);
    }
  };

  const toggleChecklistItem = (item) => {
    if (canCheckSensor(item)) {
      const newCheckedState = !checkedItems[item];

      // If unchecking, also uncheck all subsequent sensors in the flow
      if (!newCheckedState) {
        const sensorOrder = ["gps", "compass", "gyros", "airspeed"];
        const currentIndex = sensorOrder.indexOf(item);
        const updatedItems = { ...checkedItems };

        // Uncheck this sensor and all subsequent ones
        for (let i = currentIndex; i < sensorOrder.length; i++) {
          updatedItems[sensorOrder[i]] = false;
        }

        setCheckedItems(updatedItems);
      } else {
        // If checking, just update this sensor
        setCheckedItems((prev) => ({
          ...prev,
          [item]: newCheckedState,
        }));
      }
    }
  };

  // Linear flow: determine which sensor is currently available for verification
  const getCurrentSensor = () => {
    if (!checkedItems.gps) return "gps";
    if (!checkedItems.compass) return "compass";
    if (!checkedItems.gyros) return "gyros";
    if (!checkedItems.airspeed) return "airspeed";
    return null; // All complete
  };

  const currentSensor = getCurrentSensor();

  // Determine if a sensor can be checked (linear flow)
  const canCheckSensor = (sensor) => {
    // Can always uncheck a checked sensor
    if (checkedItems[sensor]) {
      return true;
    }
    // Can only check the next sensor in the linear flow
    return currentSensor === sensor;
  };

  const allItemsChecked = Object.values(checkedItems).every(Boolean);

  return (
    <div className="flex flex-col h-full bg-gray-900 text-white relative">
      {/* Header */}
      <div className="border-b border-gray-800 px-8 py-4 flex-shrink-0">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">
              Sensors Verification
            </h1>
            <p className="text-gray-400 text-sm">
              Verify all aircraft sensors are operational and providing accurate
              data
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

      <div className="flex-1 px-8 py-8 pb-20 min-h-0 overflow-y-auto">
        {/* Status Row - Full Width Alerts */}

        {/* Main Content */}
        <div className="space-y-12">
          {/* Primary Flight Display Section */}
          <div className="flex flex-col items-center space-y-8">
            {/* Main Navigation Display with Sensor Verification */}
            <div className="flex flex-col items-center space-y-8">
              {/* Large Navigation Display with Integrated Horizon */}
              <div className="relative w-full aspect-[2/1] min-h-[400px] max-h-[600px] 2xl:min-h-[600px] 2xl:max-h-[800px] bg-gray-900 rounded-3xl border border-gray-600/40 overflow-hidden shadow-2xl shadow-black/30 backdrop-blur-sm">
                {/* Outer Frame */}
                <div className="absolute inset-3 rounded-2xl border border-rf-orange/40 bg-gradient-to-br from-gray-800/60 to-gray-900/90 shadow-inner">
                  {/* Main Navigation Radar */}
                  <div className="absolute top-6 left-6 bottom-6 right-6 lg:right-84 2xl:right-96 rounded-xl bg-gray-900/90 border border-gray-600/30 overflow-hidden shadow-inner">
                    {/* Concentric Range Rings */}
                    {[1, 2, 3, 4, 5].map((ring) => (
                      <div
                        key={ring}
                        className="absolute border border-green-400/25 rounded-full"
                        style={{
                          width: `${ring * 18}%`,
                          height: `${ring * 18}%`,
                          top: "50%",
                          left: "50%",
                          transform: "translate(-50%, -50%)",
                          boxShadow:
                            ring === 5
                              ? "inset 0 0 15px rgba(34, 197, 94, 0.1)"
                              : "none",
                        }}
                      ></div>
                    ))}

                    {/* Cardinal Direction Lines */}
                    <div className="absolute top-0 left-1/2 w-0.5 h-full bg-green-400/30 -translate-x-0.25 shadow-sm"></div>
                    <div className="absolute left-0 top-1/2 w-full h-0.5 bg-green-400/30 -translate-y-0.25 shadow-sm"></div>

                    {/* Radar Sweep Animation */}
                    <div className="absolute inset-0 rounded-xl overflow-hidden">
                      <div
                        className="absolute top-1/2 left-1/2 w-0.5 h-1/2 bg-gradient-to-t from-green-400/80 via-green-400/40 to-transparent origin-bottom animate-spin shadow-lg"
                        style={{
                          animationDuration: "6s",
                          transform: "translate(-50%, -100%)",
                          filter: "drop-shadow(0 0 4px rgba(34, 197, 94, 0.5))",
                        }}
                      ></div>
                    </div>

                    {/* Heading Bug */}
                    <div
                      className="absolute top-3 left-1/2 w-0 h-0 border-l-3 border-r-3 border-b-8 border-l-transparent border-r-transparent border-b-rf-orange"
                      style={{
                        transform: `translateX(-50%) rotate(${displayHeading}deg)`,
                        transformOrigin: "50% 200px",
                      }}
                    ></div>

                    {/* Aircraft Symbol at Center */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div
                        className="relative transition-transform duration-300 ease-out"
                        style={{
                          transform: `rotate(${displayHeading}deg)`,
                        }}
                      >
                        {/* Aircraft Icon */}
                        <RiPlaneFill
                          className="w-16 h-16 text-rf-orange drop-shadow-lg"
                          style={{
                            filter:
                              "drop-shadow(0 0 4px rgba(255, 140, 0, 0.8))",
                          }}
                        />

                        {/* Velocity Vector - simple line */}
                        <div className="absolute -top-5 left-1/2 w-0.5 h-3 -translate-x-1/2 bg-green-400 rounded-full"></div>
                      </div>
                    </div>

                    {/* Digital Compass Display */}
                    <div
                      className={`absolute top-4 left-4 w-20 h-16 bg-gray-900/95 rounded-lg backdrop-blur-sm border shadow-lg shadow-black/20 transition-all duration-300 ${
                        currentSensor === "compass"
                          ? "border-rf-orange/60 shadow-rf-orange/10 bg-rf-orange/5"
                          : "border-gray-600/40"
                      }`}
                    >
                      <div className="flex flex-col items-center justify-center h-full space-y-1">
                        <div className="text-xs text-gray-400 font-mono font-medium">
                          HDG
                        </div>
                        <div className="text-sm text-rf-orange font-mono font-bold">
                          {sensorData.heading.toFixed(0).padStart(3, "0")}°
                        </div>
                      </div>
                    </div>

                    {/* GPS Coordinates Panel */}
                    <div
                      className={`absolute bottom-4 left-4 w-20 h-16 bg-gray-900/95 rounded-lg backdrop-blur-sm border shadow-lg shadow-black/20 transition-all duration-300 ${
                        currentSensor === "gps"
                          ? "border-rf-orange/60 shadow-rf-orange/10 bg-rf-orange/5"
                          : "border-gray-600/40"
                      }`}
                    >
                      <div className="flex flex-col items-center justify-center h-full space-y-0.5">
                        <div className="text-xs text-gray-400 font-mono font-medium">
                          POS
                        </div>
                        <div className="text-xs text-green-400 font-mono font-semibold">
                          {sensorData.lat.toFixed(4)}
                        </div>
                        <div className="text-xs text-green-400 font-mono font-semibold">
                          {sensorData.lon.toFixed(4)}
                        </div>
                      </div>
                    </div>

                    {/* Airspeed Indicator */}
                    <div
                      className={`absolute top-4 right-4 w-20 h-16 bg-gray-900/95 rounded-lg backdrop-blur-sm border shadow-lg shadow-black/20 transition-all duration-300 ${
                        currentSensor === "airspeed"
                          ? "border-rf-orange/60 shadow-rf-orange/10 bg-rf-orange/5"
                          : "border-gray-600/40"
                      }`}
                    >
                      <div className="flex flex-col items-center justify-center h-full space-y-1">
                        <div className="text-xs text-gray-400 font-mono font-medium">
                          AS
                        </div>
                        <div className="text-sm text-blue-400 font-mono font-bold">
                          {(sensorData.airspeed * 1.944).toFixed(1)}
                        </div>
                        <div className="text-xs text-gray-400 font-mono">
                          kt
                        </div>
                      </div>
                    </div>

                    {/* GPS Satellites Indicator */}
                    <div
                      className={`absolute bottom-4 right-4 w-24 h-16 bg-gray-900/95 rounded-lg backdrop-blur-sm border shadow-lg shadow-black/20 transition-all duration-300 ${
                        currentSensor === "gps"
                          ? "border-rf-orange/60 shadow-rf-orange/10 bg-rf-orange/5"
                          : "border-gray-600/40"
                      }`}
                    >
                      <div className="flex flex-col items-center justify-center h-full space-y-0.5">
                        <div className="text-xs text-gray-400 font-mono font-medium">
                          GPS
                        </div>
                        <div className="text-xs text-green-400 font-mono font-semibold">
                          {sensorData.satellites} SAT
                        </div>
                        <div
                          className={`text-xs font-mono font-semibold ${
                            sensorData.hdop <= 1.4
                              ? "text-green-400"
                              : "text-yellow-400"
                          }`}
                        >
                          {sensorData.hdop.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Integrated Attitude Display - Right Side - Hidden on smaller screens */}
                  <div className="hidden lg:block absolute top-6 right-6 bottom-6 w-72 2xl:w-80">
                    <div
                      className={`w-full h-full bg-gray-900/90 rounded-xl border overflow-hidden shadow-lg transition-all duration-300 ${
                        currentSensor === "gyros"
                          ? "border-rf-orange/60 shadow-rf-orange/15"
                          : "border-gray-600/40 shadow-black/20"
                      }`}
                      style={{ position: "relative" }}
                    >
                      {/* Terrain Container - larger to prevent empty space when rotating */}
                      <div className="absolute inset-0 overflow-hidden">
                        <div
                          className="absolute"
                          style={{
                            width: "200%",
                            height: "200%",
                            top: "-50%",
                            left: "-50%",
                            transform: `rotate(${-sensorData.roll}deg)`,
                            transformOrigin: "center center",
                          }}
                        >
                          {/* Sky Section */}
                          <div
                            className="absolute inset-0 bg-gradient-to-b from-blue-900/50 via-blue-800/40 to-transparent"
                            style={{
                              clipPath: `polygon(0 0, 100% 0, 100% ${
                                50 + sensorData.pitch * 0.75
                              }%, 0 ${50 + sensorData.pitch * 0.75}%)`,
                            }}
                          ></div>

                          {/* Ground Section */}
                          <div
                            className="absolute inset-0 bg-gradient-to-b from-amber-900/20 via-amber-800/40 to-amber-900/60"
                            style={{
                              clipPath: `polygon(0 ${
                                50 + sensorData.pitch * 0.75
                              }%, 100% ${
                                50 + sensorData.pitch * 0.75
                              }%, 100% 100%, 0 100%)`,
                            }}
                          ></div>

                          {/* Horizon Line with Enhanced Glow */}
                          <div
                            className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-rf-orange to-transparent"
                            style={{
                              top: `${50 + sensorData.pitch * 0.75}%`,
                              boxShadow:
                                "0 0 8px rgb(255, 140, 0), 0 0 16px rgb(255, 140, 0, 0.6), 0 0 24px rgb(255, 140, 0, 0.3)",
                              filter:
                                "drop-shadow(0 0 4px rgba(255, 140, 0, 0.8))",
                            }}
                          ></div>

                          {/* Enhanced Pitch Ladder */}
                          {[-20, -10, 10, 20].map((angle) => (
                            <div
                              key={angle}
                              className="absolute left-1/2 flex items-center justify-center"
                              style={{
                                top: `${
                                  50 + (sensorData.pitch + angle) * 0.75
                                }%`,
                                transform: `translateX(-50%)`,
                                transformOrigin: "50% 0",
                              }}
                            >
                              <div
                                className={`h-0.5 bg-gradient-to-r from-transparent via-gray-200 to-transparent shadow-sm ${
                                  Math.abs(angle) === 10 ? "w-16" : "w-12"
                                }`}
                                style={{
                                  filter:
                                    "drop-shadow(0 0 2px rgba(229, 231, 235, 0.5))",
                                }}
                              ></div>
                              <span className="absolute -left-6 -top-2 text-xs text-gray-200 font-mono font-semibold drop-shadow-sm">
                                {Math.abs(angle)}
                              </span>
                              <span className="absolute -right-6 -top-2 text-xs text-gray-200 font-mono font-semibold drop-shadow-sm">
                                {Math.abs(angle)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Bank Angle Indicator Arc */}
                      <div className="absolute inset-3 rounded-full border border-gray-600/30">
                        {/* Rotating Roll Scale */}
                        <div
                          className="absolute inset-0 rounded-full"
                          style={{
                            transform: `rotate(${-sensorData.roll}deg)`,
                            transformOrigin: "center center",
                          }}
                        >
                          {[-60, -45, -30, -15, 0, 15, 30, 45, 60].map(
                            (angle) => {
                              const radius = 100; // Distance from center
                              const yOffset = -95; // Move the entire scale upward
                              const angleRad = (angle * Math.PI) / 180;
                              const x = Math.sin(angleRad) * radius;
                              const y = -Math.cos(angleRad) * radius + yOffset;

                              return (
                                <div key={angle}>
                                  {/* Tick mark */}
                                  <div
                                    className={`absolute w-0.5 bg-gray-300 ${
                                      angle === 0
                                        ? "h-4"
                                        : Math.abs(angle) % 30 === 0
                                        ? "h-3"
                                        : "h-2"
                                    }`}
                                    style={{
                                      left: "50%",
                                      top: "50%",
                                      transform: `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${angle}deg)`,
                                      transformOrigin: "center bottom",
                                    }}
                                  ></div>
                                  {/* Number label for major ticks */}
                                  {Math.abs(angle) % 15 === 0 && (
                                    <div
                                      className="absolute text-xs text-gray-300 font-mono font-semibold"
                                      style={{
                                        left: "50%",
                                        top: "50%",
                                        transform: `translate(-50%, -50%) translate(${
                                          x * 1.2
                                        }px, ${y * 1.2}px) rotate(${
                                          sensorData.roll
                                        }deg)`,
                                      }}
                                    >
                                      {Math.abs(angle)}
                                    </div>
                                  )}
                                </div>
                              );
                            }
                          )}
                        </div>

                        {/* Fixed Bank Angle Pointer at top */}
                        <div className="absolute top-1 left-1/2 w-0 h-0 border-l-2 border-r-2 border-b-3 border-l-transparent border-r-transparent border-b-rf-orange -translate-x-1/2 z-10"></div>
                      </div>

                      {/* Fixed Aircraft Reference Crosshairs */}
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="relative">
                          {/* Horizontal crosshair line - represents aircraft wings */}
                          <div
                            className="w-16 h-1 bg-rf-orange shadow-lg"
                            style={{
                              filter:
                                "drop-shadow(0 0 4px rgba(255, 140, 0, 0.8))",
                            }}
                          ></div>
                          {/* Vertical crosshair line - represents aircraft nose */}
                          <div
                            className="absolute top-1/2 left-1/2 w-1 h-8 bg-rf-orange -translate-x-1/2 -translate-y-1/2 shadow-lg"
                            style={{
                              filter:
                                "drop-shadow(0 0 4px rgba(255, 140, 0, 0.8))",
                            }}
                          ></div>
                          {/* Center dot */}
                          <div
                            className="absolute top-1/2 left-1/2 w-2 h-2 bg-rf-orange rounded-full -translate-x-1/2 -translate-y-1/2 shadow-lg shadow-rf-orange/60"
                            style={{
                              filter:
                                "drop-shadow(0 0 4px rgba(255, 140, 0, 0.9))",
                            }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sensor Verification Checklist - Responsive Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 w-full max-w-6xl 2xl:max-w-7xl">
                {/* GPS Verification */}
                <div
                  className={`flex flex-col items-center py-4 lg:py-6 px-3 lg:px-4 rounded-xl border transition-all duration-300 ${
                    checkedItems.gps
                      ? "border-green-500/40 bg-green-500/5 cursor-pointer"
                      : currentSensor === "gps"
                      ? "border-rf-orange/60 bg-rf-orange/5 cursor-pointer shadow-lg shadow-rf-orange/10"
                      : "border-gray-700/50 bg-gray-800/20 opacity-50"
                  }`}
                  onClick={() =>
                    canCheckSensor("gps") && toggleChecklistItem("gps")
                  }
                >
                  <div className="mb-3 lg:mb-4">
                    <MdGpsFixed
                      className={`w-6 h-6 lg:w-8 lg:h-8 ${
                        checkedItems.gps
                          ? "text-green-400"
                          : currentSensor === "gps"
                          ? "text-rf-orange"
                          : "text-gray-500"
                      }`}
                    />
                  </div>
                  <div
                    className={`font-medium text-xs lg:text-sm text-center mb-3 lg:mb-4 ${
                      checkedItems.gps
                        ? "text-green-300"
                        : currentSensor === "gps"
                        ? "text-white"
                        : "text-gray-500"
                    }`}
                  >
                    GPS Receiver
                  </div>
                  <div
                    className={`flex items-center justify-center w-5 h-5 lg:w-6 lg:h-6 rounded-full border-2 transition-all duration-200 ${
                      checkedItems.gps
                        ? "bg-green-500 border-green-500"
                        : currentSensor === "gps"
                        ? "border-rf-orange hover:border-rf-orange/80"
                        : "border-gray-600 bg-gray-700"
                    }`}
                  >
                    {checkedItems.gps ? (
                      <svg
                        className="w-3 h-3 lg:w-4 lg:h-4 text-white"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : currentSensor !== "gps" ? (
                      <svg
                        className="w-3 h-3 lg:w-4 lg:h-4 text-gray-500"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M5 10a1 1 0 011-1h8a1 1 0 110 2H6a1 1 0 01-1-1z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : null}
                  </div>
                </div>

                {/* Compass Verification */}
                <div
                  className={`flex flex-col items-center py-4 lg:py-6 px-3 lg:px-4 rounded-xl border transition-all duration-300 ${
                    checkedItems.compass
                      ? "border-green-500/40 bg-green-500/5 cursor-pointer"
                      : currentSensor === "compass"
                      ? "border-rf-orange/60 bg-rf-orange/5 cursor-pointer shadow-lg shadow-rf-orange/10"
                      : "border-gray-700/50 bg-gray-800/20 opacity-50"
                  }`}
                  onClick={() =>
                    canCheckSensor("compass") && toggleChecklistItem("compass")
                  }
                >
                  <div className="mb-3 lg:mb-4">
                    <MdExplore
                      className={`w-6 h-6 lg:w-8 lg:h-8 ${
                        checkedItems.compass
                          ? "text-green-400"
                          : currentSensor === "compass"
                          ? "text-rf-orange"
                          : "text-gray-500"
                      }`}
                    />
                  </div>
                  <div
                    className={`font-medium text-xs lg:text-sm text-center mb-3 lg:mb-4 ${
                      checkedItems.compass
                        ? "text-green-300"
                        : currentSensor === "compass"
                        ? "text-white"
                        : "text-gray-500"
                    }`}
                  >
                    Compass
                  </div>
                  <div
                    className={`flex items-center justify-center w-5 h-5 lg:w-6 lg:h-6 rounded-full border-2 transition-all duration-200 ${
                      checkedItems.compass
                        ? "bg-green-500 border-green-500"
                        : currentSensor === "compass"
                        ? "border-rf-orange hover:border-rf-orange/80"
                        : "border-gray-600 bg-gray-700"
                    }`}
                  >
                    {checkedItems.compass ? (
                      <svg
                        className="w-3 h-3 lg:w-4 lg:h-4 text-white"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : currentSensor !== "compass" ? (
                      <svg
                        className="w-3 h-3 lg:w-4 lg:h-4 text-gray-500"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M5 10a1 1 0 011-1h8a1 1 0 110 2H6a1 1 0 01-1-1z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : null}
                  </div>
                </div>

                {/* IMU/Gyroscope Verification */}
                <div
                  className={`flex flex-col items-center py-4 lg:py-6 px-3 lg:px-4 rounded-xl border transition-all duration-300 ${
                    checkedItems.gyros
                      ? "border-green-500/40 bg-green-500/5 cursor-pointer"
                      : currentSensor === "gyros"
                      ? "border-rf-orange/60 bg-rf-orange/5 cursor-pointer shadow-lg shadow-rf-orange/10"
                      : "border-gray-700/50 bg-gray-800/20 opacity-50"
                  }`}
                  onClick={() =>
                    canCheckSensor("gyros") && toggleChecklistItem("gyros")
                  }
                >
                  <div className="mb-3 lg:mb-4">
                    <HiScale
                      className={`w-6 h-6 lg:w-8 lg:h-8 ${
                        checkedItems.gyros
                          ? "text-green-400"
                          : currentSensor === "gyros"
                          ? "text-rf-orange"
                          : "text-gray-500"
                      }`}
                    />
                  </div>
                  <div
                    className={`font-medium text-xs lg:text-sm text-center mb-3 lg:mb-4 ${
                      checkedItems.gyros
                        ? "text-green-300"
                        : currentSensor === "gyros"
                        ? "text-white"
                        : "text-gray-500"
                    }`}
                  >
                    IMU/Gyroscope
                  </div>
                  <div
                    className={`flex items-center justify-center w-5 h-5 lg:w-6 lg:h-6 rounded-full border-2 transition-all duration-200 ${
                      checkedItems.gyros
                        ? "bg-green-500 border-green-500"
                        : currentSensor === "gyros"
                        ? "border-rf-orange hover:border-rf-orange/80"
                        : "border-gray-600 bg-gray-700"
                    }`}
                  >
                    {checkedItems.gyros ? (
                      <svg
                        className="w-3 h-3 lg:w-4 lg:h-4 text-white"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : currentSensor !== "gyros" ? (
                      <svg
                        className="w-3 h-3 lg:w-4 lg:h-4 text-gray-500"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M5 10a1 1 0 011-1h8a1 1 0 110 2H6a1 1 0 01-1-1z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : null}
                  </div>
                </div>

                {/* Airspeed Verification */}
                <div
                  className={`flex flex-col items-center py-4 lg:py-6 px-3 lg:px-4 rounded-xl border transition-all duration-300 ${
                    checkedItems.airspeed
                      ? "border-green-500/40 bg-green-500/5 cursor-pointer"
                      : currentSensor === "airspeed"
                      ? "border-rf-orange/60 bg-rf-orange/5 cursor-pointer shadow-lg shadow-rf-orange/10"
                      : "border-gray-700/50 bg-gray-800/20 opacity-50"
                  }`}
                  onClick={() =>
                    canCheckSensor("airspeed") &&
                    toggleChecklistItem("airspeed")
                  }
                >
                  <div className="mb-3 lg:mb-4">
                    <MdAir
                      className={`w-6 h-6 lg:w-8 lg:h-8 ${
                        checkedItems.airspeed
                          ? "text-green-400"
                          : currentSensor === "airspeed"
                          ? "text-rf-orange"
                          : "text-gray-500"
                      }`}
                    />
                  </div>
                  <div
                    className={`font-medium text-xs lg:text-sm text-center mb-3 lg:mb-4 ${
                      checkedItems.airspeed
                        ? "text-green-300"
                        : currentSensor === "airspeed"
                        ? "text-white"
                        : "text-gray-500"
                    }`}
                  >
                    Air Data Unit
                  </div>
                  <div
                    className={`flex items-center justify-center w-5 h-5 lg:w-6 lg:h-6 rounded-full border-2 transition-all duration-200 ${
                      checkedItems.airspeed
                        ? "bg-green-500 border-green-500"
                        : currentSensor === "airspeed"
                        ? "border-rf-orange hover:border-rf-orange/80"
                        : "border-gray-600 bg-gray-700"
                    }`}
                  >
                    {checkedItems.airspeed ? (
                      <svg
                        className="w-3 h-3 lg:w-4 lg:h-4 text-white"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : currentSensor !== "airspeed" ? (
                      <svg
                        className="w-3 h-3 lg:w-4 lg:h-4 text-gray-500"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M5 10a1 1 0 011-1h8a1 1 0 110 2H6a1 1 0 01-1-1z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : null}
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
          <button
            onClick={() => {
              collectSensorData();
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
                    collectSensorData();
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
        <SensorsHelpDialog isOpen={showHelp} onClose={() => setShowHelp(false)} />
      </div>
    </div>
  );
}
