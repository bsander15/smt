import React from "react";
import { HiExclamation } from "react-icons/hi";

// ESC Temperature Check Dialog Component
const ESCTemperatureCheckDialog = ({ isOpen, onConfirm, onCancel }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 max-w-md w-full mx-4">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-orange-500/20 rounded-full flex items-center justify-center">
              <HiExclamation className="w-6 h-6 text-orange-400" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-white">
                ESC Temperature Check
              </h3>
              <p className="text-gray-400 text-sm">
                Safety verification required
              </p>
            </div>
          </div>
        </div>
        
        <div className="space-y-4 mb-6">
          <div className="bg-yellow-900/20 border border-yellow-500/30 rounded-lg p-4">
            <p className="text-yellow-100 text-sm">
              <strong>Touch the ESC (Electronic Speed Controller)</strong> to check its temperature after the motor test.
            </p>
          </div>
          
          <div className="text-center">
            <p className="text-lg font-medium text-white mb-2">
              Did the ESC overheat during the test?
            </p>
            <p className="text-sm text-gray-400">
              The ESC should be warm but not too hot to touch comfortably
            </p>
          </div>
        </div>

        <div className="flex space-x-3">
          <button
            onClick={() => onCancel()} // ESC overheated - fail
            className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors duration-200 border border-red-500/50"
          >
            ESC Overheated
          </button>
          <button
            onClick={() => onConfirm()} // ESC temperature OK - continue
            className="flex-1 px-4 py-3 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors duration-200 border border-green-500/50"
          >
            Temperature OK
          </button>
        </div>
      </div>
    </div>
  );
};

export default ESCTemperatureCheckDialog; 