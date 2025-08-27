import React from "react";
import { HiCheck } from "react-icons/hi";

// Post Motor Test Disarm Dialog Component
const PostMotorTestDisarmDialog = ({ isOpen, onDisarm }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 max-w-md w-full mx-4">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-green-500/20 rounded-full flex items-center justify-center">
              <HiCheck className="w-6 h-6 text-green-400" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-white">
                Motor Test Complete
              </h3>
              <p className="text-gray-400 text-sm">
                Disarm aircraft to continue
              </p>
            </div>
          </div>
        </div>
        
        <div className="text-center mb-6">
          <p className="text-lg font-medium text-white mb-2">
            Please disarm the aircraft to proceed
          </p>
          <p className="text-sm text-gray-400">
            This will disable the motor and allow for the ESC temperature safety check
          </p>
        </div>

        <button
          onClick={() => onDisarm()}
          className="w-full px-6 py-3 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors duration-200 border border-red-500/50"
        >
          Disarm Aircraft
        </button>
      </div>
    </div>
  );
};

export default PostMotorTestDisarmDialog; 