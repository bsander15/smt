import React, { useState, useEffect } from "react";

// Moveable/Resizable Firmware Help Dialog Component
const FirmwareHelpDialog = ({ isOpen, onClose, environment }) => {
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
            Firmware Verification Help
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
              Firmware Verification ensures all aircraft components are running
              the correct, certified firmware versions. This verification
              compares onboard firmware against
              {environment === "REL"
                ? " specific program releases to ensure compliance with certified configurations for operational aircraft."
                : " the latest flight-ready packages to ensure optimal performance and compatibility."}
            </p>
            <div
              className={`mt-4 p-4 rounded-lg border ${
                environment === "REL"
                  ? "bg-blue-900/20 border-blue-500/30"
                  : "bg-green-900/20 border-green-500/30"
              }`}
            >
              <p className="text-sm">
                <strong
                  className={
                    environment === "REL" ? "text-blue-300" : "text-green-300"
                  }
                >
                  {environment === "REL"
                    ? "Production Environment:"
                    : "Test Environment:"}
                </strong>{" "}
                {environment === "REL"
                  ? "Verification against certified program releases with strict compliance requirements."
                  : "Verification against latest flight-ready packages for development and testing."}
              </p>
            </div>
          </section>

          {/* Process */}
          <section>
            <h4 className="text-lg font-semibold text-white mb-3 flex items-center">
              <span className="w-2 h-2 bg-blue-400 rounded-full mr-3"></span>
              Process
            </h4>
            <p className="text-sm leading-relaxed mb-4">
              The firmware verification follows a systematic process to validate
              all critical aircraft components.
            </p>
            <ol className="space-y-2 text-sm list-decimal list-inside">
              <li>
                <strong>Configuration Setup:</strong>{" "}
                {environment === "REL" ? "Select program and enter" : "Enter"}{" "}
                aircraft model and serial number
              </li>
              {environment === "REL" && (
                <li>
                  <strong>Program Selection:</strong> Choose the certified
                  program for this aircraft configuration
                </li>
              )}
              <li>
                <strong>Firmware Check:</strong> Compare onboard firmware
                against{" "}
                {environment === "REL"
                  ? "certified release"
                  : "latest packages"}
              </li>
              <li>
                <strong>Issue Resolution:</strong> Upload required firmware
                updates for any mismatches
              </li>
              <li>
                <strong>Final Verification:</strong> Confirm all components
                match required versions
              </li>
            </ol>
          </section>

          {/* Upload Requirements */}
          {environment !== "REL" && (
            <section>
              <h4 className="text-lg font-semibold text-white mb-3 flex items-center">
                <span className="w-2 h-2 bg-yellow-400 rounded-full mr-3"></span>
                Upload Requirements
              </h4>
              <div className="bg-orange-900/20 border border-orange-500/30 rounded-lg p-3">
                <strong className="text-orange-300">
                  ⚠️ ST-Link Required:
                </strong>
                <p className="mt-1 text-sm">
                  Updating VmsController, PowerController, or AirDataModule
                  requires an ST-Link programmer and direct connection to the
                  board during upload. Keep the USB connection to the vehicle
                  active throughout the upload process.
                </p>
              </div>
            </section>
          )}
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

export default FirmwareHelpDialog; 