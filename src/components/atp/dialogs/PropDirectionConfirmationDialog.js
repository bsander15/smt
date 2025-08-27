import React from "react";
import { HiExclamation, HiCog } from "react-icons/hi";

// Prop Direction Confirmation Dialog Component
const PropDirectionConfirmationDialog = ({ isOpen, onConfirm, onCancel }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 max-w-lg w-full mx-4">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-orange-500/20 rounded-full flex items-center justify-center">
              <HiCog className="w-6 h-6 text-orange-400" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-white">
                Confirm Propeller Direction
              </h3>
              <p className="text-gray-400 text-sm">
                Motor is running at low throttle
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-3">
            <h4 className="font-medium text-white">Expected Direction:</h4>
            <div className="bg-gray-700/30 p-4 rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-orange-500/20 rounded-full flex items-center justify-center">
                  <span className="text-orange-400 text-xl">↻</span>
                </div>
                <div>
                  <p className="text-white font-medium">Counter-Clockwise</p>
                  <p className="text-gray-400 text-sm">When looking at the back of the aircraft</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3">
            <div className="flex items-start space-x-2">
              <HiExclamation className="w-4 h-4 text-yellow-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-yellow-300 text-xs font-medium">Important</p>
                <p className="text-gray-300 text-xs mt-1">
                  If the propeller is spinning clockwise (wrong direction), stop the test immediately. 
                  This indicates a motor wiring or configuration issue.
                </p>
              </div>
            </div>
          </div>

          <div className="flex space-x-3 pt-4 border-t border-gray-700">
            <button
              onClick={onCancel}
              className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors"
            >
              Wrong Direction
            </button>
            <button
              onClick={onConfirm}
              className="flex-1 px-6 py-3 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg text-sm font-medium hover:from-green-700 hover:to-green-800 transition-all duration-200"
            >
              <div className="flex items-center justify-center space-x-2">
                <span>Correct Direction</span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PropDirectionConfirmationDialog; 