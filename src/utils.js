import { store } from "./index.js";

export const AIRCRAFT_METADATA_STATE = {
  FIRMWARE_INCOMPATIBLE: "-2",
  UNASSIGNED: "-1",
};

export function isAircraftMetadataSet(metadata) {
  for (const data of metadata) {
    if (
      data === null ||
      data === undefined ||
      data === "" ||
      data === AIRCRAFT_METADATA_STATE.UNASSIGNED ||
      data === AIRCRAFT_METADATA_STATE.FIRMWARE_INCOMPATIBLE
    ) {
      return false;
    }
  }
  return true;
}

export function getAircraftName(aircraftType, aircraftConfig) {
  if (!isAircraftMetadataSet([aircraftType, aircraftConfig])) return "N/A";
  const rapidFlightPlatforms = store.getState().rapidFlightMetadata.platforms;
  const aircraft = rapidFlightPlatforms.find(
    (aircraft) =>
      aircraft.type === aircraftType && aircraft.config === aircraftConfig
  );
  return aircraft?.name || "Unknown Aircraft";
}

export function getAircraftType(aircraftName) {
  const rapidFlightPlatforms = store.getState().rapidFlightMetadata.platforms;
  const aircraft = rapidFlightPlatforms.find((aircraft) => aircraft.name === aircraftName);
  return aircraft?.type || null;
}

export function getAircraftConfig(aircraftName) {
  const rapidFlightPlatforms = store.getState().rapidFlightMetadata.platforms;
  const aircraft = rapidFlightPlatforms.find((aircraft) => aircraft.name === aircraftName);
  return aircraft?.config || null;
}

export function getAircraftModuleNames(userDefinedModules) {
  if (!isAircraftMetadataSet([userDefinedModules])) return [];
  const rapidFlightModules = store.getState().rapidFlightMetadata.modules;
  const moduleNames = [];
  for (let i = 0; i < 32; i++) {
    if ((userDefinedModules & (1 << i)) !== 0) {
      const moduleName = rapidFlightModules.find(
        (module) => module.bitPosition === i
      )?.name;
      if (moduleName) moduleNames.push(moduleName);
    }
  }
  return moduleNames;
}

export function getAircraftMetadata(parametersOnboard) {
  const metadata = {
    type: "-2",
    config: "-2",
    sn: "-2",
    userDefinedModules: "-2",
  };
  for (const param of parametersOnboard) {
    if (param.name === "RF_TYPE") {
      metadata.type = param.value;
    } else if (param.name === "RF_CONFIG") {
      metadata.config = param.value;
    } else if (param.name === "RF_SN") {
      metadata.sn = param.value;
    } else if (param.name === "RF_MODULES") {
      metadata.userDefinedModules = param.value;
    }
  }
  return metadata;
}

export function removeEmptyObjects(obj) {
  if (typeof obj !== "object" || obj === null) return obj;

  Object.keys(obj).forEach((key) => {
    obj[key] = removeEmptyObjects(obj[key]);
    if (
      obj[key] &&
      typeof obj[key] === "object" &&
      Object.keys(obj[key]).length === 0
    ) {
      delete obj[key];
    }
  });

  return obj;
}

export function getParameterDiff(
  fileParameters,
  onboardParameters,
  tolerance = 0.0001
) {
  const parameterMetadata = store.getState().rapidFlightMetadata.parameters;
  const diff = [];
  for (const fileParam of fileParameters) {
    if (fileParam.ignore) continue;
    const onboardParam = onboardParameters.find(
      (param) => param.name === fileParam.name
    );

    if (!onboardParam) {
      diff.push({ param: fileParam, type: "notOnboard" });
    } else {
      const fileValue = parseFloat(fileParam.value);
      const onboardValue = parseFloat(onboardParam.value);

      if (Math.abs(fileValue - onboardValue) > tolerance) {
        diff.push({
          param: {
            ...fileParam,
            fileValue,
            onboardValue,
          },
          type: "mismatch",
        });
      }
    }
  }
  for (const onboardParam of onboardParameters) {
    const fileParam = fileParameters.find(
      (param) => param.name === onboardParam.name
    );
    const paramMetadata = parameterMetadata[onboardParam.name];
    // if (paramMetadata?.ignoreDiff || paramMetadata?.readonly) continue;
    if (paramMetadata?.readonly) continue;
    if (!fileParam) {
      diff.push({ param: onboardParam, type: "notInFile" });
    }
  }
  return diff;
}

export function extractLuaCommitSHA(text) {
  const luaRegex = /local\s+COMMIT_SHA\s*=\s*["']([^"']+)["']/i;

  const buildInfoRegex = /Commit\s+SHA\s*:\s*([a-fA-F0-9]{7,40})/i;

  const luaMatch = text.match(luaRegex);
  if (luaMatch && luaMatch[1]) {
    return luaMatch[1];
  }

  const buildInfoMatch = text.match(buildInfoRegex);
  if (buildInfoMatch && buildInfoMatch[1]) {
    return buildInfoMatch[1].substring(0, 8);
  }

  return null;
}

export const releaseFilters = {
  experimental: "EXP",
  testing: "TST",
  release: "REL",
};

const countPkgMatches = (release, moduleHashes) => {
  let numMatches = 0;
  for (const pkg of release.packages) {
    if (moduleHashes.includes(pkg.hash)) {
      numMatches++;
    }
  }
  return numMatches;
};

export function findCurrentMetaPackage(metaPkgs, moduleHashes, filter = null) {
  if (filter === null) {
    return metaPkgs.find(
      (metaPkg) =>
        countPkgMatches(metaPkg, moduleHashes) === metaPkg.packages.length
    );
  } else {
    return metaPkgs
      .filter((metaPkg) => metaPkg.name.includes(filter))
      .find(
        (metaPkg) =>
          countPkgMatches(metaPkg, moduleHashes) === metaPkg.packages.length
      );
  }
}

/**
 * Compares the hashes that are currently on–board an aircraft against the hashes
 * contained in the latest META / REL / EXP package (depending on `filter`).
 *
 * Parameters
 * ----------
 * releases        : Array<Object>
 *   All releases returned by the backend – assumed to be sorted newest → oldest.
 *
 * onboard         : Object
 *   {
 *     autopilotHash        : String  | null,
 *     luaScriptsCommitSha  : String  | null,
 *     detectedModules      : Array<{ module : String, hash : String }>
 *   }
 *
 * filter          : String | null               (default = null)
 *   One of the entries in `releaseFilters` – i.e. "TST", "REL", "EXP".
 *
 * Returns
 * -------
 * Object
 *   A *mismatch map*.  If everything matches the map will be empty ({}).
 *   When a mismatch is found the offending component becomes a key whose value
 *   is an object describing the `expected` and `actual` hashes, e.g.
 *
 *   {
 *     autopilot : { expected : "abc12345", actual : "def67890" },
 *     lua       : { expected : "deadbeef", actual : null },
 *     modules   : {
 *       PowerController : { expected : "1234abcd", actual : "4321dcba" }
 *     }
 *   }
 */
export function matchLatestMetaPackage(
  releases,
  {
    autopilotHash = "",
    luaScriptsCommitSha = "",
    detectedModules = [],
  } = {},
  filter = null
) {
  const latestMetaPkg = (
    filter === null
      ? releases
      : releases.filter((rel) => rel.name?.includes(filter))
  )[0];

  if (!latestMetaPkg) {
    return {
      _error: `Could not locate latest meta package${
        filter ? ` for "${filter}"` : ""
      }.`,
    };
  }

  const expected = { modules: {} };

  for (const pkg of latestMetaPkg.packages ?? []) {
    switch (pkg.type) {
      case "RfArdupilot":
        expected.autopilot = pkg.commit_sha ?? "";
        break;
      case "LuaScripts":
        expected.lua = pkg.commit_sha ?? "";
        break;
      default:
        // Every other package represents an ancillary module
        expected.modules[pkg.type] = pkg.commit_sha ?? "";
        break;
    }
  }

  const mismatches = {};

  // → Autopilot
  if (
    expected.autopilot &&
    (!autopilotHash || !expected.autopilot.startsWith(autopilotHash))
  ) {
    mismatches.autopilot = {
      expected: expected.autopilot,
      actual: autopilotHash || null,
    };
  }

  // → Lua scripts
  if (
    expected.lua &&
    (!luaScriptsCommitSha || !expected.lua.startsWith(luaScriptsCommitSha))
  ) {
    mismatches.lua = {
      expected: expected.lua,
      actual: luaScriptsCommitSha || null,
    };
  }

  // → Ancillary modules
  if (Object.keys(expected.modules).length) {
    const actualModuleMap = {};
    for (const mod of detectedModules) {
      actualModuleMap[mod.module] = mod.hash;
    }

    for (const [moduleName, expHash] of Object.entries(expected.modules)) {
      const actHash = actualModuleMap[moduleName];
      if (!actHash || !expHash.startsWith(actHash)) {
        if (!mismatches.modules) mismatches.modules = {};
        mismatches.modules[moduleName] = { expected: expHash, actual: actHash || null };
      }
    }
  }

  return { latestMetaPkg, mismatches };
}

/**
 * Fetches component serial number for a given aircraft and package type
 * @param {string} aircraftSerialNumber - The aircraft serial number
 * @param {string} packageType - The package type (e.g., "RfArdupilot", "PowerController")
 * @returns {Promise<Object|null>} - Component info with serialNumber, partNumber, etc. or null if not found
 */
export async function getComponentSerialNumber(aircraftSerialNumber, packageType) {
  try {
    const state = store.getState();
    const { serializer } = state.rapidFlightMetadata;
    
    if (!serializer?.ip || !serializer?.port) {
      console.warn('Serializer configuration not found');
      return null;
    }

    const url = `http://${serializer.ip}:${serializer.port}/getVehicleBuildOut/0/SN${aircraftSerialNumber}`;
    console.log("Fetching component serial number from:", url);
    
    // Create an AbortController instance and retrieve its signal
    const controller = new AbortController();
    const { signal } = controller;

    // Set up a timeout to abort the fetch after 5 seconds (5000ms)
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, 5000);

    const response = await fetch(url, { signal });
    // If fetch resolves in time, cancel the timeout
    clearTimeout(timeoutId);

    if (!response.ok) {
      console.warn(`Failed to fetch component serial number. Status: ${response.status}`);
      return null;
    }
    
    const components = await response.json();
    
    // Get the part numbers for this packageType from metadata
    const partNumbers = serializer.partNumbers?.[packageType];
    if (!partNumbers || !Array.isArray(partNumbers)) {
      console.warn(`No part numbers found for package type: ${packageType}`);
      return null;
    }

    // Find the component whose part_number matches any of the part numbers for this packageType
    const matchingComponent = components.find(component => 
      partNumbers.includes(component.part_number)
    );

    if (!matchingComponent) {
      console.warn(`No component found with part numbers [${partNumbers.join(', ')}] for package type: ${packageType}`);
      return null;
    }

    return { 
      packageType, 
      serialNumber: matchingComponent.serial_number,
      partNumber: matchingComponent.part_number,
      component: matchingComponent
    };
  } catch (error) {
    if (error.name === "AbortError") {
      console.warn("Serializer request timed out");
    } else {
      console.warn("Error fetching component serial number:", error.message);
    }
    return null;
  }
}

/**
 * Registers firmware version with the serializer
 * @param {Object} data - Component data with serial_number, revision_id, etc.
 * @param {string} version - Firmware version to register
 * @returns {Promise<Object|null>} - Response from serializer or null if failed
 */
export async function registerFirmwareVersion(data, version) {
  try {
    const state = store.getState();
    const { serializer } = state.rapidFlightMetadata;
    
    if (!serializer?.ip || !serializer?.port) {
      console.warn('Serializer configuration not found');
      return null;
    }

    const payload = {
      parent: {
        serial_number: data.serial_number,
        part_revision_id: data.revision_id,
        software_version: version || data.sw_version,
      },
    };
    
    const url = `http://${serializer.ip}:${serializer.port}/submitSerialParentChild`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    
    if (!response.ok) {
      console.warn(`Failed to register firmware version. Status: ${response.status}`);
      return null;
    }
    
    return await response.json();
  } catch (error) {
    console.warn("Error registering firmware version:", error.message);
    return null;
  }
}
