import { useState, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { setMetadata } from "../../services/aircraft-thunks.js";
import {
  AIRCRAFT_METADATA_STATE,
  getAircraftName,
  getAircraftType,
  getAircraftConfig,
  isAircraftMetadataSet,
} from "../../utils.js";

const { UNASSIGNED } = AIRCRAFT_METADATA_STATE;

export default function Aircraft() {
  const dispatch = useDispatch();

  // Retrieve data from the state stores
  const { type, config, sn, userDefinedModules, detectedModules } =
    useSelector((state) => state.aircraft);
  const {
    luaScriptsCommitSha,
  } = useSelector((state) => state.autopilot);
  const { syncingParameters } = useSelector((state) => state.parameters);
  const {
    platforms: rapidFlightPlatforms = [],
    modules: rapidFlightModules = [],
  } = useSelector((state) => state.rapidFlightMetadata);

  const [name, setName] = useState("");
  const [typeLocal, setTypeLocal] = useState("");
  const [configLocal, setConfigLocal] = useState("");
  const [snLocal, setSnLocal] = useState("");
  const [modulesLocal, setModulesLocal] = useState("0");

  useEffect(() => {
    let aircraftName;
    if (type !== UNASSIGNED && config !== UNASSIGNED) {
      aircraftName = getAircraftName(type, config);
    } else {
      aircraftName = rapidFlightPlatforms[0]?.name || "";
    }
    setName(aircraftName);
    setTypeLocal(type);
    setConfigLocal(config);
  }, [type, config, rapidFlightPlatforms]);

  useEffect(() => {
    if (!isAircraftMetadataSet([sn])) {
      setSnLocal("");
    } else if (sn) {
      setSnLocal(sn);
    }
  }, [sn]);

  useEffect(() => {
    if (!isAircraftMetadataSet([userDefinedModules])) {
      setModulesLocal("0");
    } else {
      setModulesLocal(userDefinedModules);
    }
  }, [userDefinedModules]);

  function handleNameChange(name) {
    setName(name);
    setTypeLocal(getAircraftType(name));
    setConfigLocal(getAircraftConfig(name));
  }

  function handleModuleChange(bitPosition) {
    const newModules = modulesLocal ^ (1 << bitPosition);
    setModulesLocal(newModules.toString());
  }

  function handleSave() {
    dispatch(
      setMetadata({
        type: typeLocal,
        config: configLocal,
        sn: snLocal,
        modules: modulesLocal,
      })
    );
    // Handle any additional logic after saving
  }

  // Get packages for current aircraft configuration
  const getConfiguredPackages = () => {
    if (!type || !config) {
      return [];
    }
    
    // Find the platform in the platforms array
    const platform = rapidFlightPlatforms.find(p => 
      p.type === type.toString() && p.config === config.toString()
    );

    if (!platform || !platform.avionics) {
      return [];
    }

    // Handle both array of strings and array of objects formats
    const avionicsPackages = platform.avionics.map(avionicsItem => {
      // Handle both "string" format and {name: "string"} format
      const packageName = typeof avionicsItem === 'string' ? avionicsItem : avionicsItem.name;
      return { name: packageName };
    });
    
    // Filter out packages with downloadExt field
    const filteredPackages = avionicsPackages.filter(pkg => {
      const originalAvionicsItem = platform.avionics.find(item => 
        (typeof item === 'string' ? item : item.name) === pkg.name
      );
      return !originalAvionicsItem?.downloadExt;
    });
    
    return filteredPackages.map(pkg => {
      if (pkg.name === "LuaScripts") {
        return {
          name: pkg.name,
          version: "N/A",
          hash: luaScriptsCommitSha || "N/A"
        };
      }
      
      // Find matching module in detectedModules
      const detectedModule = detectedModules.find(module => module.module === pkg.name);
      if (detectedModule) {
        return {
          name: pkg.name,
          version: detectedModule.version,
          hash: detectedModule.hash
        };
      }
      
      return {
        name: pkg.name,
        version: "N/A",
        hash: "N/A"
      };
    });
  };

  const configuredPackages = getConfiguredPackages();

  return (
    <div>
      <h2 className="text-base font-semibold leading-7 text-white">
        Modules and Metadata
      </h2>
      <p className="mt-1 text-sm leading-6 text-gray-400">
        Configure aircraft modules and metadata
      </p>

      <div className="mt-4 grid grid-cols-1 gap-y-4 sm:grid-cols-3 sm:gap-x-4">

        {configuredPackages.map((pkg, index) => (
          <div key={index} className="bg-gray-800 p-4 rounded-lg">
            <h3 className="text-sm font-medium text-gray-400">
              {pkg.name}
            </h3>
            <p className="mt-1 text-md text-white">
              {pkg.version !== "N/A" ? `${pkg.version} (${pkg.hash})` : pkg.hash}
            </p>
          </div>
        ))}
      </div>

      {/* Edit Aircraft Metadata Form */}
      <div className="mt-8">
        <form>
          <div className="space-y-4">
            {/* Name Field */}
            <div>
              <label className="block text-sm font-medium text-gray-300">
                Name
              </label>
              <select
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                className="block w-full px-3 py-2 mt-1 text-white bg-gray-800 border border-gray-600 rounded-md focus:outline-none focus:border focus:border-rf-orange"
              >
                {rapidFlightPlatforms.map((platform) => (
                  <option key={platform.name} value={platform.name}>
                    {platform.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Serial Number Field */}
            <div>
              <label className="block text-sm font-medium text-gray-300">
                Serial Number
              </label>
              <input
                type="number"
                value={snLocal}
                onChange={(e) => setSnLocal(e.target.value)}
                className="block w-full px-3 py-2 mt-1 text-white bg-gray-800 border border-gray-600 rounded-md focus:outline-none focus:border focus:border-rf-orange"
              />
            </div>

            {/* Modules Field */}
            <div>
              <label className="block text-sm font-medium text-gray-300">
                Modules
              </label>
              <div className="space-y-2 mt-2">
                {rapidFlightModules.map(
                  ({ name: moduleName, bitPosition }, index) => (
                    <div key={index} className="flex items-center">
                      <input
                        type="checkbox"
                        id={"module-" + moduleName}
                        checked={(modulesLocal & (1 << bitPosition)) !== 0}
                        onChange={() => handleModuleChange(bitPosition)}
                        className="w-4 h-4 text-blue-600 bg-gray-800 border-gray-600 rounded"
                      />
                      <label
                        htmlFor={"module-" + moduleName}
                        className="ml-2 text-sm text-gray-300"
                      >
                        {moduleName}
                      </label>
                    </div>
                  )
                )}
              </div>
            </div>

            {/* Save Button */}
            <div className="flex justify-end mt-4">
              <button
                type="button"
                onClick={handleSave}
                className="rounded-md border border-rf-orange/40 bg-rf-orange/5 px-4 py-2 text-sm font-semibold text-rf-orange shadow-sm hover:border-rf-orange/60 hover:bg-rf-orange/10 hover:text-rf-orange-hover hover:cursor-pointer focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                disabled={
                  (type === typeLocal &&
                    config === configLocal &&
                    sn === snLocal &&
                    userDefinedModules === modulesLocal) ||
                  !name ||
                  !snLocal ||
                  !modulesLocal ||
                  snLocal > 2147483647 ||
                  snLocal < 0 ||
                  syncingParameters
                }
              >
                Save
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
