import React from "react";
import { HiExclamation, HiInformationCircle } from "react-icons/hi";

// Arm Confirmation Dialog Component
const ArmConfirmationDialog = ({ isOpen, onConfirm, onCancel }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 max-w-lg w-full mx-4">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-orange-500/20 rounded-full flex items-center justify-center">
              <HiExclamation className="w-6 h-6 text-orange-400" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-white">
                Confirm Aircraft Arming
              </h3>
              <p className="text-gray-400 text-sm">
                This will activate the aircraft's flight control systems
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-orange-900/20 border border-orange-500/40 rounded-lg p-4">
            <div className="flex items-start space-x-3">
              <HiInformationCircle className="w-5 h-5 text-orange-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <h4 className="font-semibold text-orange-300 mb-2">Arming Aircraft</h4>
                <p className="text-orange-100 text-sm leading-relaxed">
                  Arming the aircraft will activate the flight control systems and enable motor operation. 
                  Ensure all safety requirements have been met before proceeding.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="font-medium text-white">Before Arming, Confirm:</h4>
            <ul className="space-y-2 text-sm text-gray-300">
              <li className="flex items-start space-x-2">
                <span className="w-1.5 h-1.5 bg-rf-orange rounded-full mt-2 flex-shrink-0"></span>
                <span>Aircraft is properly restrained and secured</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="w-1.5 h-1.5 bg-rf-orange rounded-full mt-2 flex-shrink-0"></span>
                <span>Propeller is folded but free to spin</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="w-1.5 h-1.5 bg-rf-orange rounded-full mt-2 flex-shrink-0"></span>
                <span>All personnel are clear of the propeller area</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="w-1.5 h-1.5 bg-rf-orange rounded-full mt-2 flex-shrink-0"></span>
                <span>Emergency stop procedures are ready</span>
              </li>
            </ul>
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
              className="flex-1 px-6 py-3 bg-gradient-to-r from-orange-600 to-orange-700 text-white rounded-lg text-sm font-medium hover:from-orange-700 hover:to-orange-800 transition-all duration-200"
            >
              <div className="flex items-center justify-center space-x-2">
                <span>Confirm & Arm Aircraft</span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ArmConfirmationDialog; 