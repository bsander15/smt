import React from "react";
import { releaseFilters } from "../../../utils.js";
import { MdConstruction } from "react-icons/md";
import { FaRegCircleCheck } from "react-icons/fa6";

export default function Environment({ onPass, onFail, onEnvironmentSelect }) {
  return (
    <div className="flex flex-col h-full bg-gray-900 text-white">
      {/* Header */}
      <div className="border-b border-gray-800 px-8 py-4 flex-shrink-0">
        <h1 className="text-xl font-bold text-white tracking-tight">
          Environment Selection
        </h1>
        <p className="text-gray-400 text-sm">
          Choose your verification environment
        </p>
      </div>

      <div className="flex-1 flex items-center justify-center px-8 py-8">
        <div className="w-full max-w-4xl">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {[
              {
                label: "Test Flight",
                filter: releaseFilters.testing,
                icon: <MdConstruction className="w-12 h-12 text-rf-orange" />
              },
              {
                label: "Production Deployment",
                filter: releaseFilters.release,
                icon: <FaRegCircleCheck className="w-12 h-12 text-rf-orange" />
              },
            ].map(({ label, filter, icon }) => (
              <button
                key={filter}
                onClick={() => {
                  onEnvironmentSelect(filter);
                  onPass();
                }}
                className="group flex flex-col items-center justify-center p-8 rounded-xl 
                           bg-gray-800/30 border border-gray-700/50 hover:border-rf-orange/40
                           transform hover:scale-[1.02] transition-all duration-200 
                           shadow-lg hover:shadow-xl hover:bg-gray-800/50"
              >
                <div className="mb-6 p-4 bg-gray-700/30 rounded-full group-hover:bg-gray-700/50 transition-colors duration-200">
                  {icon}
                </div>
                <h3 className="text-xl font-semibold text-white transition-colors">
                  {label}
                </h3>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
} 