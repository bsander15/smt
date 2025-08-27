import React from "react";
import { HiExclamation, HiInformationCircle } from "react-icons/hi";
import { BsBattery } from "react-icons/bs";

// Battery Warning Dialog Component
const BatteryWarningDialog = ({ isOpen, onClose, currentVoltage }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 max-w-lg w-full mx-4">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-yellow-500/20 rounded-full flex items-center justify-center">
              <BsBattery className="w-6 h-6 text-yellow-400" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-white">
                ⚠️ BATTERY VOLTAGE TOO LOW
              </h3>
              <p className="text-gray-400 text-sm">
                Motor testing requires adequate battery power
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-yellow-900/20 border border-yellow-500/40 rounded-lg p-4">
            <div className="flex items-start space-x-3">
              <HiExclamation className="w-5 h-5 text-yellow-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <h4 className="font-semibold text-yellow-300 mb-2">Battery Charge Required</h4>
                <p className="text-yellow-100 text-sm leading-relaxed">
                  The current battery voltage is <strong>{currentVoltage ? (currentVoltage / 1000).toFixed(1) : '--'}V</strong>, 
                  which is below the minimum <strong>50V</strong> required for safe motor testing.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="font-medium text-white">Required Actions:</h4>
            <ul className="space-y-2 text-sm text-gray-300">
              <li className="flex items-start space-x-2">
                <span className="w-1.5 h-1.5 bg-rf-orange rounded-full mt-2 flex-shrink-0"></span>
                <span>Charge the vehicle battery to at least <strong>50V</strong> before proceeding</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="w-1.5 h-1.5 bg-rf-orange rounded-full mt-2 flex-shrink-0"></span>
                <span>Ensure the charging system is properly connected and functioning</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="w-1.5 h-1.5 bg-rf-orange rounded-full mt-2 flex-shrink-0"></span>
                <span>Monitor the battery voltage display until it reaches the required threshold</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="w-1.5 h-1.5 bg-rf-orange rounded-full mt-2 flex-shrink-0"></span>
                <span>Motor testing will automatically become available when voltage is adequate</span>
              </li>
            </ul>
          </div>

          <div className="bg-orange-500/10 border border-orange-500/30 rounded-lg p-3">
            <div className="flex items-start space-x-2">
              <HiInformationCircle className="w-4 h-4 text-orange-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-orange-300 text-xs font-medium">Safety Note</p>
                <p className="text-gray-300 text-xs mt-1">
                  Insufficient battery voltage during motor testing can cause unpredictable behavior, 
                  power loss, or damage to the motor control systems.
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-center pt-4">
            <button
              onClick={onClose}
              className="px-6 py-2 bg-gradient-to-r from-rf-orange to-orange-600 text-white rounded-lg text-sm font-medium hover:from-rf-orange-hover hover:to-orange-700 transition-all duration-200"
            >
              I Understand - Continue Charging
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BatteryWarningDialog; 