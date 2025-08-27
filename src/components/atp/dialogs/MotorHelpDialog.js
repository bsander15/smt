import React, { useState, useEffect } from "react";
import { HiQuestionMarkCircle, HiX, HiExclamation } from "react-icons/hi";

// Moveable/Resizable Motor Help Dialog Component
const MotorHelpDialog = ({ isOpen, onClose }) => {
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
          <HiQuestionMarkCircle className="w-5 h-5 text-rf-orange" />
          <h3 className="text-lg font-semibold text-white">
            Motor Testing Help
          </h3>
        </div>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-white transition-colors p-1"
        >
          <HiX className="w-5 h-5" />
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
              Motor verification ensures the aircraft's propulsion system is functioning correctly
              and responds properly to throttle commands. This test verifies motor response,
              power delivery, and system integration while monitoring critical telemetry parameters.
            </p>
          </section>

          {/* Critical Safety Warning */}
          <section>
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 mb-4">
              <div className="flex items-start space-x-3">
                <HiExclamation className="w-6 h-6 text-red-400 mt-0.5 flex-shrink-0" />
                <div>
                  <h4 className="font-semibold text-red-300 mb-2">⚠️ CRITICAL SAFETY REQUIREMENTS</h4>
                  <p className="text-red-200 text-sm font-medium leading-relaxed">
                    Before conducting motor tests, ensure aircraft is restrained, propeller is folded but free to spin, and personnel are clear of propeller arc.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Process */}
          <section>
            <h4 className="text-lg font-semibold text-white mb-3 flex items-center">
              <span className="w-2 h-2 bg-blue-400 rounded-full mr-3"></span>
              Process
            </h4>
            <p className="text-sm leading-relaxed mb-4">
              The motor verification follows a specific three-step process that ensures safe power delivery, 
              aircraft arming, and comprehensive testing with telemetry monitoring.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
              <div className="bg-gray-700/30 p-3 rounded-lg">
                <strong className="text-blue-300">1. Power ESC & Motor</strong>
                <p className="mt-1 text-xs">Turn rotary knob to enable motor power systems</p>
              </div>
              <div className="bg-gray-700/30 p-3 rounded-lg">
                <strong className="text-purple-300">2. Arm Aircraft</strong>
                <p className="mt-1 text-xs">Activate aircraft systems for motor operation</p>
              </div>
              <div className="bg-gray-700/30 p-3 rounded-lg">
                <strong className="text-green-300">3. Test & Monitor</strong>
                <p className="mt-1 text-xs">Run motor test while monitoring all telemetry</p>
              </div>
            </div>
          </section>

          {/* Power ESC & Motor Section */}
          <section>
            <h4 className="text-lg font-semibold text-white mb-3 flex items-center">
              <span className="w-2 h-2 bg-blue-400 rounded-full mr-3"></span>
              Power ESC & Motor
            </h4>
            <div className="text-sm">
              <p className="text-blue-300 mb-2">
                Enable power to the Electronic Speed Controller (ESC) and motor system.
              </p>
              <ul className="ml-4 space-y-1 list-disc text-xs">
                <li>Locate the rotary knob on the user interface panel</li>
                <li>Turn the rotary knob to be parallel to the longitudinal axis of the fuselage</li>
                <li>Verify power indicators show ESC and motor are receiving power</li>
                <li>Confirm no error messages or warning lights are present</li>
              </ul>
            </div>
          </section>

          {/* Arm Aircraft Section */}
          <section>
            <h4 className="text-lg font-semibold text-white mb-3 flex items-center">
              <span className="w-2 h-2 bg-purple-400 rounded-full mr-3"></span>
              Arm Aircraft
            </h4>
            <div className="text-sm">
              <p className="text-purple-300 mb-2">
                Activate the aircraft's flight control systems to enable motor operation.
              </p>
              <ul className="ml-4 space-y-1 list-disc text-xs">
                <li>Use the "Arm Aircraft" button in the motor test controls</li>
                <li>Wait for confirmation that the aircraft is successfully armed</li>
                <li>Verify all safety systems are active and operational</li>
                <li>Ensure emergency stop procedures are immediately accessible</li>
              </ul>
            </div>
          </section>

          {/* Test & Monitor Section */}
          <section>
            <h4 className="text-lg font-semibold text-white mb-3 flex items-center">
              <span className="w-2 h-2 bg-green-400 rounded-full mr-3"></span>
              Test & Monitor
            </h4>
            <div className="text-sm">
              <p className="text-green-300 mb-2">
                Execute the motor test while continuously monitoring critical telemetry parameters.
              </p>
              <ul className="ml-4 space-y-1 list-disc text-xs">
                <li>Use the "Run Motor Test" button to begin testing</li>
                <li>Monitor all telemetry displays throughout the test duration</li>
                <li>Ensure there is no abnormal servo jitter during operation</li>
                <li>Watch for any unusual sounds, vibrations, or visual anomalies</li>
              </ul>
            </div>
          </section>

          {/* Telemetry Monitoring Thresholds */}
          <section>
            <h4 className="text-lg font-semibold text-white mb-3 flex items-center">
              <span className="w-2 h-2 bg-yellow-400 rounded-full mr-3"></span>
              Telemetry Monitoring Thresholds
            </h4>
            <div className="space-y-3 text-sm">
              <div className="bg-yellow-900/20 border border-yellow-500/30 rounded-lg p-3">
                <p className="text-yellow-300 font-medium mb-2">Critical Parameters - Monitor Continuously</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="bg-gray-700/30 p-3 rounded-lg">
                    <strong className="text-green-300">Battery Voltage</strong>
                    <p className="mt-1 text-xs text-gray-300">Must remain <strong>above 50V</strong> during entire test run</p>
                  </div>
                  <div className="bg-gray-700/30 p-3 rounded-lg">
                    <strong className="text-blue-300">Compass Heading</strong>
                    <p className="mt-1 text-xs text-gray-300">Must stay within <strong>±5°</strong> of pre-test heading</p>
                  </div>
                  <div className="bg-gray-700/30 p-3 rounded-lg">
                    <strong className="text-purple-300">EKF Values</strong>
                    <p className="mt-1 text-xs text-gray-300">All variance values must be <strong>≤ 0.5</strong></p>
                  </div>
                  <div className="bg-gray-700/30 p-3 rounded-lg">
                    <strong className="text-red-300">Vibration Levels</strong>
                    <p className="mt-1 text-xs text-gray-300">All axes must be <strong>≤ 30 m/s²</strong></p>
                  </div>
                </div>
              </div>
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3">
                <p className="text-red-300 text-xs">
                  <strong>⚠️ Test Failure Criteria:</strong> If any parameter exceeds its threshold or abnormal behavior is observed, 
                  immediately stop the test and investigate the issue before proceeding.
                </p>
              </div>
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

export default MotorHelpDialog; 