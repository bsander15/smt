import React, { useState, useEffect } from "react";

// Moveable/Resizable Help Dialog Component
const SensorsHelpDialog = ({ isOpen, onClose }) => {
  const [position, setPosition] = useState({ x: 100, y: 100 });
  const [size, setSize] = useState({ width: 800, height: 600 });
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [resizeStart, setResizeStart] = useState({
    x: 0,
    y: 0,
    width: 0,
    height: 0,
  });

  useEffect(() => {
    if (!isOpen) return;

    const handleMouseMove = (e) => {
      if (isDragging) {
        setPosition({
          x: e.clientX - dragStart.x,
          y: e.clientY - dragStart.y,
        });
      } else if (isResizing) {
        const newWidth = Math.max(
          400,
          resizeStart.width + (e.clientX - resizeStart.x)
        );
        const newHeight = Math.max(
          300,
          resizeStart.height + (e.clientY - resizeStart.y)
        );
        setSize({ width: newWidth, height: newHeight });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      setIsResizing(false);
    };

    if (isDragging || isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging, isResizing, dragStart, resizeStart]);

  const handleTitleBarMouseDown = (e) => {
    setIsDragging(true);
    setDragStart({
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    });
  };

  const handleResizeMouseDown = (e) => {
    e.stopPropagation();
    setIsResizing(true);
    setResizeStart({
      x: e.clientX,
      y: e.clientY,
      width: size.width,
      height: size.height,
    });
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed bg-gray-800 border border-gray-700 rounded-xl shadow-2xl overflow-hidden select-none z-50"
      style={{
        left: position.x,
        top: position.y,
        width: size.width,
        height: size.height,
        minWidth: 400,
        minHeight: 300,
      }}
    >
      {/* Title Bar */}
      <div
        className="bg-gray-900 border-b border-gray-700 px-4 py-3 cursor-move flex items-center justify-between"
        onMouseDown={handleTitleBarMouseDown}
      >
        <div className="flex items-center space-x-3">
          <svg
            className="w-5 h-5 text-rf-orange"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <h3 className="text-lg font-semibold text-white">
            Sensors Verification Help
          </h3>
        </div>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-white transition-colors p-1"
        >
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      {/* Content */}
      <div
        className="p-6 overflow-y-auto"
        style={{ height: "calc(100% - 60px)" }}
      >
        <div className="space-y-6 text-gray-300">
          {/* Overview */}
          <section>
            <h4 className="text-lg font-semibold text-white mb-3 flex items-center">
              <span className="w-2 h-2 bg-rf-orange rounded-full mr-3"></span>
              Overview
            </h4>
            <p className="text-sm leading-relaxed">
              Sensors Verification ensures all aircraft navigation and attitude
              sensors are operational and providing accurate data. This includes
              GPS, compass, gyroscopes, and airspeed sensors essential for
              flight operations.
            </p>
          </section>

          <div className="bg-yellow-900/20 border border-yellow-500/40 rounded-lg p-4 mb-6">
            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0 mt-0.5">
                <svg
                  className="w-5 h-5 text-yellow-400"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="text-sm">
                <strong className="text-yellow-300">Test Environment:</strong>
                <p className="mt-1 text-yellow-100">
                  The aircraft must be placed in a stand made of{" "}
                  <strong>non-ferrous material</strong> (aluminum, plastic, or
                  wood) and positioned at least <strong>33 feet away</strong>{" "}
                  from any large metal structures, vehicles, or buildings to
                  ensure accurate compass and sensor readings.
                </p>
              </div>
            </div>
          </div>

          {/* Process */}
          <section>
            <h4 className="text-lg font-semibold text-white mb-3 flex items-center">
              <span className="w-2 h-2 bg-blue-400 rounded-full mr-3"></span>
              Process
            </h4>
            <p className="text-sm leading-relaxed mb-4">
              The sensor verification follows a sequential process testing four
              critical sensor systems. Each test must pass before proceeding to
              the next.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              <div className="bg-gray-700/30 p-3 rounded-lg">
                <strong className="text-blue-300">1. GPS Receiver</strong>
                <p className="mt-1 text-xs">
                  Verify satellite acquisition, positioning accuracy, and signal
                  quality.
                </p>
              </div>
              <div className="bg-gray-700/30 p-3 rounded-lg">
                <strong className="text-purple-300">2. Compass</strong>
                <p className="mt-1 text-xs">
                  Test compass heading accuracy and magnetic field calibration.
                </p>
              </div>
              <div className="bg-gray-700/30 p-3 rounded-lg">
                <strong className="text-green-300">3. IMU/Gyroscope</strong>
                <p className="mt-1 text-xs">
                  Validate attitude sensing, pitch/roll/yaw measurements, and
                  stability.
                </p>
              </div>
              <div className="bg-gray-700/30 p-3 rounded-lg">
                <strong className="text-yellow-300">4. Air Data Unit</strong>
                <p className="mt-1 text-xs">
                  Check airspeed sensors, static pressure, and environmental
                  readings.
                </p>
              </div>
            </div>
          </section>

          {/* GPS Test Section */}
          <section>
            <h4 className="text-lg font-semibold text-white mb-3 flex items-center">
              <span className="w-2 h-2 bg-blue-400 rounded-full mr-3"></span>
              GPS Receiver Test
            </h4>
            <div className="text-sm">
              <p className="text-blue-300 mb-2">
                Confirm the GPS has acquired sufficient satellites and is
                providing accurate positioning data.
              </p>
              <ul className="ml-4 space-y-1 list-disc text-xs">
                <li>Verify ≥8 satellites are visible</li>
                <li>Check that HDOP value is ≤ 1.4 for precision operations</li>
              </ul>
            </div>
          </section>

          {/* Compass Test Section */}
          <section>
            <h4 className="text-lg font-semibold text-white mb-3 flex items-center">
              <span className="w-2 h-2 bg-purple-400 rounded-full mr-3"></span>
              Compass Test
            </h4>
            <div className="text-sm">
              <p className="text-purple-300 mb-2">
                Verify compass heading accuracy by physically rotating the
                aircraft and confirming the heading changes correctly.
              </p>
              <ul className="ml-4 space-y-1 list-disc text-xs">
                <li>Record initial heading reading</li>
                <li>
                  Physically rotate aircraft 90° and verify heading change
                  matches
                </li>
                <li>Ensure smooth transitions without jumps or interference</li>
              </ul>
            </div>
          </section>

          {/* IMU Test Section */}
          <section>
            <h4 className="text-lg font-semibold text-white mb-3 flex items-center">
              <span className="w-2 h-2 bg-green-400 rounded-full mr-3"></span>
              IMU/Gyroscope Test
            </h4>
            <div className="text-sm">
              <p className="text-green-300 mb-2">
                Test attitude sensors by physically moving the aircraft and
                verifying the artificial horizon responds correctly.
              </p>
              <ul className="ml-4 space-y-1 list-disc text-xs">
                <li>Ensure aircraft is level and horizon shows 0° ± 2°</li>
                <li>
                  Tilt aircraft nose up - horizon should move down on display
                </li>
                <li>
                  Roll aircraft right - horizon should rotate counter-clockwise
                </li>
                <li>
                  Verify readings stabilize quickly when returned to level
                </li>
              </ul>
            </div>
          </section>

          {/* Airspeed Test Section */}
          <section>
            <h4 className="text-lg font-semibold text-white mb-3 flex items-center">
              <span className="w-2 h-2 bg-yellow-400 rounded-full mr-3"></span>
              Air Data Unit Test
            </h4>
            <div className="text-sm">
              <p className="text-yellow-300 mb-2">
                Test the airspeed sensor by creating pressure changes and
                verifying the display responds.
              </p>
              <ul className="ml-4 space-y-1 list-disc text-xs">
                <li>Locate the pitot tube or air data sensor port</li>
                <li>
                  Gently blow into the sensor and observe airspeed reading
                  increase
                </li>
                <li>Stop blowing and verify reading returns to baseline</li>
              </ul>
            </div>
          </section>
        </div>
      </div>

      {/* Resize Handle */}
      <div
        className="absolute bottom-0 right-0 w-4 h-4 cursor-se-resize bg-gray-600 hover:bg-gray-500 transition-colors"
        onMouseDown={handleResizeMouseDown}
        style={{
          clipPath: "polygon(100% 0, 0 100%, 100% 100%)",
        }}
      />
    </div>
  );
};

export default SensorsHelpDialog; 