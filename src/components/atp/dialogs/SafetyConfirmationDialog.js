import React, { useState } from "react";
import { HiExclamation, HiCheck } from "react-icons/hi";

// Safety Confirmation Dialog Component
const SafetyConfirmationDialog = ({ isOpen, onConfirm, onCancel }) => {
  const [checkedItems, setCheckedItems] = useState({
    restrained: false,
    propeller: false,
    personnel: false,
    emergency: false,
  });

  const allItemsChecked = Object.values(checkedItems).every(Boolean);

  const toggleCheckItem = (item) => {
    setCheckedItems(prev => ({
      ...prev,
      [item]: !prev[item]
    }));
  };

  const handleConfirm = () => {
    if (allItemsChecked) {
      onConfirm();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-red-500/20 rounded-full flex items-center justify-center">
              <HiExclamation className="w-6 h-6 text-red-400" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-white">
                ⚠️ CRITICAL SAFETY REQUIREMENTS
              </h3>
              <p className="text-gray-400 text-sm">
                Motor testing safety confirmation required
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
            <p className="text-red-200 text-sm font-medium leading-relaxed">
              Before conducting motor tests, you must confirm that all safety requirements have been met. 
              Motor testing involves spinning propellers which can cause serious injury or death if proper 
              precautions are not taken.
            </p>
          </div>

          <div className="space-y-4">
            <h4 className="text-lg font-semibold text-white">
              Confirm All Safety Requirements:
            </h4>

            {/* Aircraft Restraint */}
            <div 
              className={`p-4 rounded-lg border cursor-pointer transition-all duration-200 ${
                checkedItems.restrained 
                  ? "border-green-500/40 bg-green-500/5" 
                  : "border-gray-600 bg-gray-700/30 hover:border-gray-500"
              }`}
              onClick={() => toggleCheckItem('restrained')}
            >
              <div className="flex items-start space-x-3">
                <div className={`flex items-center justify-center w-5 h-5 rounded border-2 transition-all duration-200 ${
                  checkedItems.restrained 
                    ? "bg-green-500 border-green-500" 
                    : "border-gray-500 hover:border-gray-400"
                }`}>
                  {checkedItems.restrained && (
                    <HiCheck className="w-3 h-3 text-white" />
                  )}
                </div>
                <div className="flex-1">
                  <h5 className="font-medium text-white mb-2">Aircraft Restraint</h5>
                  <ul className="space-y-1 text-sm text-gray-300">
                    <li>• Aircraft is securely restrained or held in a test stand</li>
                    <li>• Aircraft cannot move forward during motor operation</li>
                    <li>• All restraint points are secure and verified</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Propeller Configuration */}
            <div 
              className={`p-4 rounded-lg border cursor-pointer transition-all duration-200 ${
                checkedItems.propeller 
                  ? "border-green-500/40 bg-green-500/5" 
                  : "border-gray-600 bg-gray-700/30 hover:border-gray-500"
              }`}
              onClick={() => toggleCheckItem('propeller')}
            >
              <div className="flex items-start space-x-3">
                <div className={`flex items-center justify-center w-5 h-5 rounded border-2 transition-all duration-200 ${
                  checkedItems.propeller 
                    ? "bg-green-500 border-green-500" 
                    : "border-gray-500 hover:border-gray-400"
                }`}>
                  {checkedItems.propeller && (
                    <HiCheck className="w-3 h-3 text-white" />
                  )}
                </div>
                <div className="flex-1">
                  <h5 className="font-medium text-white mb-2">Propeller Configuration</h5>
                  <ul className="space-y-1 text-sm text-gray-300">
                    <li>• Propeller is folded to reduce risk</li>
                    <li>• Propeller can spin freely when folded</li>
                    <li>• Folded propeller does not obstruct motor operation</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Personnel Safety */}
            <div 
              className={`p-4 rounded-lg border cursor-pointer transition-all duration-200 ${
                checkedItems.personnel 
                  ? "border-green-500/40 bg-green-500/5" 
                  : "border-gray-600 bg-gray-700/30 hover:border-gray-500"
              }`}
              onClick={() => toggleCheckItem('personnel')}
            >
              <div className="flex items-start space-x-3">
                <div className={`flex items-center justify-center w-5 h-5 rounded border-2 transition-all duration-200 ${
                  checkedItems.personnel 
                    ? "bg-green-500 border-green-500" 
                    : "border-gray-500 hover:border-gray-400"
                }`}>
                  {checkedItems.personnel && (
                    <HiCheck className="w-3 h-3 text-white" />
                  )}
                </div>
                <div className="flex-1">
                  <h5 className="font-medium text-white mb-2">Personnel Safety</h5>
                  <ul className="space-y-1 text-sm text-gray-300">
                    <li>• All personnel are clear of the propeller arc</li>
                    <li>• Minimum 6-foot clearance from propeller area maintained</li>
                    <li>• Only qualified personnel will operate motor controls</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Emergency Procedures */}
            <div 
              className={`p-4 rounded-lg border cursor-pointer transition-all duration-200 ${
                checkedItems.emergency 
                  ? "border-green-500/40 bg-green-500/5" 
                  : "border-gray-600 bg-gray-700/30 hover:border-gray-500"
              }`}
              onClick={() => toggleCheckItem('emergency')}
            >
              <div className="flex items-start space-x-3">
                <div className={`flex items-center justify-center w-5 h-5 rounded border-2 transition-all duration-200 ${
                  checkedItems.emergency 
                    ? "bg-green-500 border-green-500" 
                    : "border-gray-500 hover:border-gray-400"
                }`}>
                  {checkedItems.emergency && (
                    <HiCheck className="w-3 h-3 text-white" />
                  )}
                </div>
                <div className="flex-1">
                  <h5 className="font-medium text-white mb-2">Emergency Procedures</h5>
                  <ul className="space-y-1 text-sm text-gray-300">
                    <li>• Emergency stop procedures are ready and understood</li>
                    <li>• Know how to immediately stop motor operation</li>
                    <li>• Emergency contacts and procedures are available</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          <div className="flex space-x-3 pt-4 border-t border-gray-700">
            <button
              onClick={onCancel}
              className="flex-1 px-4 py-2 bg-gray-700 text-gray-300 rounded-lg text-sm font-medium hover:bg-gray-600 transition-colors"
            >
              Cancel Testing
            </button>
            <button
              onClick={handleConfirm}
              disabled={!allItemsChecked}
              className={`flex-1 px-6 py-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                allItemsChecked
                  ? "bg-gradient-to-r from-green-600 to-green-700 text-white hover:from-green-700 hover:to-green-800"
                  : "bg-gray-700/50 text-gray-500 cursor-not-allowed"
              }`}
            >
              {allItemsChecked ? (
                <div className="flex items-center justify-center space-x-2">
                  <span>Confirm Safety & Proceed</span>
                </div>
              ) : (
                "Complete All Safety Checks"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SafetyConfirmationDialog; 