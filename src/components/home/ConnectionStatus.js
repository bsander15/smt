// src/components/ConnectionStatus.jsx

import { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import ConnectionButton from "./ConnectionButton.js";
import { ExclamationTriangleIcon } from "@heroicons/react/20/solid";
import {
  getAircraftName,
  isAircraftMetadataSet,
  getAircraftModuleNames,
} from "../../utils.js";
import ParametersOutOfSync from "../parameters/dialogs/ParametersOutOfSync.js";
import CustomTooltip from "../CustomTooltip.js";

function ConnectionStatus({ setShowNoAircraftDialog }) {
  const { type, config, sn, userDefinedModules, connected } = useSelector(
    (state) => state.aircraft
  );
  const { noConfigFile, outOfSync: onboardParametersOutOfSync } = useSelector(
    (state) => state.parameters
  );

  const [aircraftName, setAircraftName] = useState("");
  const [moduleNames, setModuleNames] = useState([]);
  const [showParametersOutOfSync, setShowParametersOutOfSync] = useState(false);

  useEffect(() => {
    if (isAircraftMetadataSet([type, config])) {
      setAircraftName(getAircraftName(type, config));
    } else {
      setAircraftName("");
    }
  }, [type, config]);

  useEffect(() => {
    setModuleNames(getAircraftModuleNames(userDefinedModules));
  }, [userDefinedModules]);

  const handleNameClick = () => {
    if (!connected) {
      setShowNoAircraftDialog(true);
    }
  };

  const isAircraftNameSet = aircraftName && aircraftName.trim() !== "";

  return (
    <div
      className={`flex flex-col items-start justify-between gap-x-8 gap-y-4 px-4 py-4
        ${
          isAircraftNameSet
            ? "bg-[#101725] border-b border-gray-800"
            : "bg-gradient-to-r from-[#111827] via-[#1b202c] to-[#111827] animate-subtle-gradient"
        }
        sm:flex-row sm:items-center sm:px-6 lg:px-8`}
      style={!isAircraftNameSet ? { backgroundSize: "200% 200%" } : {}}
    >
      <div className="flex items-center gap-x-3">
        <div
          className={`flex-none rounded-full ${
            connected ? "bg-green-400/10" : "bg-red-400/10"
          } p-1 ${connected ? "text-green-400" : "text-red-400"}`}
        >
          <div className="h-2 w-2 rounded-full bg-current" />
        </div>
        <h1
          className={`flex items-center gap-x-3 text-base leading-7 ${
            !connected ? "cursor-pointer" : ""
          }`}
        >
          <div className="flex font-semibold text-white">
            <span onClick={handleNameClick}>
              {aircraftName} {sn && sn !== "" && `(${sn})`}
            </span>
            {moduleNames.length > 0 && (
              <span className="text-gray-400 ml-2">
                {moduleNames.join(", ")}
              </span>
            )}
          </div>
          {noConfigFile && (
            <CustomTooltip title="No parameter file for configuration">
              <ExclamationTriangleIcon
                className="h-6 w-6 mt-1 text-yellow-600 focus:outline-none"
                aria-label="No parameter file for configuration"
              />
            </CustomTooltip>
          )}
          {onboardParametersOutOfSync && (
            <CustomTooltip title="Parameters are out of sync with current configuration">
              <ExclamationTriangleIcon
                className="h-6 w-6 mt-1 text-red-600 focus:outline-none hover:cursor-pointer"
                onClick={() => setShowParametersOutOfSync(true)}
                aria-label="Parameters out of sync"
              />
            </CustomTooltip>
          )}
        </h1>
      </div>
      <ConnectionButton />
      <ParametersOutOfSync
        show={showParametersOutOfSync}
        onClose={() => setShowParametersOutOfSync(false)}
      />
    </div>
  );
}

export default ConnectionStatus;
