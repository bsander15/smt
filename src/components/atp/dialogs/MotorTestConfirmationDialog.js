import React from "react";
import { HiExclamation, HiInformationCircle, HiCog } from "react-icons/hi";

// Motor Test Start Confirmation Dialog Component
const MotorTestConfirmationDialog = ({ isOpen, onConfirm, onCancel }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 max-w-lg w-full mx-4">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-rf-orange/20 rounded-full flex items-center justify-center">
              <HiCog className="w-6 h-6 text-rf-orange" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-white">
                Confirm Motor Test Start
              </h3>
              <p className="text-gray-400 text-sm">
                This will begin the motor testing sequence
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-rf-orange/10 border border-rf-orange/40 rounded-lg p-4">
            <div className="flex items-start space-x-3">
              <HiInformationCircle className="w-5 h-5 text-rf-orange mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <h4 className="font-semibold text-orange-300 mb-2">Motor Test Sequence</h4>
                <p className="text-orange-100 text-sm leading-relaxed">
                  The motor test will run for approximately 8 seconds, including low throttle startup, 
                  direction confirmation, ramp-up, and high throttle testing phases.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="font-medium text-white">Test Sequence:</h4>
            <ul className="space-y-2 text-sm text-gray-300">
              <li className="flex items-start space-x-2">
                <span className="w-1.5 h-1.5 bg-rf-orange rounded-full mt-2 flex-shrink-0"></span>
                <span><strong>Phase 1:</strong> Low throttle startup and propeller direction check</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="w-1.5 h-1.5 bg-rf-orange rounded-full mt-2 flex-shrink-0"></span>
                <span><strong>Phase 2:</strong> Rapid throttle ramp-up to test response</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="w-1.5 h-1.5 bg-rf-orange rounded-full mt-2 flex-shrink-0"></span>
                <span><strong>Phase 3:</strong> 5-second high throttle test with telemetry monitoring</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="w-1.5 h-1.5 bg-rf-orange rounded-full mt-2 flex-shrink-0"></span>
                <span><strong>Phase 4:</strong> Automatic motor shutdown and result analysis</span>
              </li>
            </ul>
          </div>

          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3">
            <div className="flex items-start space-x-2">
              <HiExclamation className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-red-300 text-xs font-medium">Safety Reminder</p>
                <p className="text-gray-300 text-xs mt-1">
                  Emergency stop is available at all times during testing. Ensure all safety 
                  requirements are met before proceeding.
                </p>
              </div>
            </div>
          </div>

          <div className="flex space-x-3 pt-4 border-t border-gray-700">
            <button
              onClick={onCancel}
              className="flex-1 px-4 py-2 bg-gray-700 text-gray-300 rounded-lg text-sm font-medium hover:bg-gray-600 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              className="flex-1 px-6 py-3 bg-gradient-to-r from-rf-orange to-orange-600 text-white rounded-lg text-sm font-medium hover:from-rf-orange-hover hover:to-orange-700 transition-all duration-200"
            >
              <div className="flex items-center justify-center space-x-2">
                <span>Start Motor Test</span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MotorTestConfirmationDialog; 