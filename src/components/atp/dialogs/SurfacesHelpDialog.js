import React, { useState, useEffect } from "react";

// Moveable/Resizable Surfaces Help Dialog Component
const SurfacesHelpDialog = ({ isOpen, onClose }) => {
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
            Surface Testing Help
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
              Surface Testing verifies that all aircraft control surfaces are
              working properly and respond correctly to manual control inputs.
              This test uses real-time keyboard commands to move surfaces and
              visual verification.
            </p>
          </section>

          <section>
            <h4 className="text-lg font-semibold text-white mb-3 flex items-center">
              <span className="w-2 h-2 bg-blue-400 rounded-full mr-3"></span>
              Process
            </h4>
            <ol className="space-y-3 text-sm list-decimal list-inside">
              <li>
                <strong>Surface Trimming (if necessary):</strong>
                <p className="mt-1 ml-5 text-gray-300">
                  Adjust surface neutral positions using the trim controls.
                  Select each surface and use the trim up/down buttons to center
                  surfaces properly. Mark as verified when complete.
                </p>
              </li>
              <li>
                <strong>Surface Verification:</strong>
                <p className="mt-1 ml-5 text-gray-300">
                  Test each control surface using keyboard inputs (arrows for
                  pitch/roll, Shift+arrows for yaw). Verify surfaces move in the
                  correct direction and reach full deflection. Complete pitch,
                  roll, and yaw testing in order.
                </p>
              </li>
            </ol>
            <div className="mt-4 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
              <p className="text-xs text-blue-300">
                <strong>Note:</strong> The system automatically handles aircraft
                setup (MANUAL mode, failsafe management) and safety restoration
                when testing is complete.
              </p>
            </div>
          </section>

          {/* Surface Trimming Instructions */}
          <section>
            <h4 className="text-lg font-semibold text-white mb-3 flex items-center">
              <span className="w-2 h-2 bg-purple-400 rounded-full mr-3"></span>
              Surface Trimming Instructions
            </h4>
            <div className="space-y-3 text-sm">
              <p className="text-gray-300">
                Ensure the leading edge of all surfaces are trim (aligned) with
                the aircraft:
              </p>
              <ul className="space-y-2 list-disc list-inside ml-4 text-gray-300">
                <li>
                  <strong>Inspect Alignment:</strong> Check that the leading
                  edge of each control surface is properly aligned with the
                  aircraft's wing/fuselage
                </li>
                <li>
                  <strong>Select Surface:</strong> Choose any misaligned surface
                  from the dropdown menu
                </li>
                <li>
                  <strong>Adjust Trim Values:</strong> Use "Trim Up" (+5μs) or
                  "Trim Down" (-5μs) buttons to align the surface leading edge
                </li>
                <li>
                  <strong>Verify Surface:</strong> Watch both the 3D model and
                  physical aircraft as you adjust
                </li>
                <li>
                  <strong>Mark Complete:</strong> Click "Verified" when all
                  surface leading edges are properly aligned
                </li>
              </ul>
            </div>
          </section>

          {/* Surface Verification Instructions */}
          <section>
            <h4 className="text-lg font-semibold text-white mb-3 flex items-center">
              <span className="w-2 h-2 bg-green-400 rounded-full mr-3"></span>
              Surface Verification Instructions
            </h4>
            <div className="space-y-3 text-sm">
              <p className="text-gray-300">
                Go through each keyboard command and ensure the surfaces actuate
                smoothly:
              </p>
              <ul className="space-y-2 list-disc list-inside ml-4 text-gray-300">
                <li>
                  <strong>Test All Commands:</strong> Use arrow keys (↑↓←→) and
                  Shift+arrow combinations to activate each surface
                </li>
                <li>
                  <strong>Check Smooth Actuation:</strong> Verify all surfaces
                  move smoothly without binding or mechanical interference
                </li>
                <li>
                  <strong>Monitor for Jitter:</strong> Ensure there is no
                  significant "jitter" outside of normal servo jitter
                </li>
                <li>
                  <strong>Complete Each Test:</strong> Mark pitch, roll, and yaw
                  tests as complete after verifying proper operation
                </li>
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

export default SurfacesHelpDialog; 