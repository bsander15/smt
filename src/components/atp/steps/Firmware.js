import React, { useState, useEffect, useCallback } from "react";
import { useSelector, useDispatch } from "react-redux";
import { setMetadata } from "../../../services/aircraft-thunks.js";
import { getAircraftType, getAircraftConfig } from "../../../utils.js";

import { queryPackages } from "../../../services/packages-thunks.js";
import ParametersOutOfSync from "../../parameters/dialogs/ParametersOutOfSync.js";
import {
  uploadAutopilotFirmware,
  uploadLuaScripts,
} from "../../../services/autopilot-thunks.js";
import { uploadFirmware as uploadCommonAvionicsFirmware } from "../../../services/commonAvionics-thunks.js";
import { GrUploadOption } from "react-icons/gr";
import { TbPlaneTilt } from "react-icons/tb";
import { BsBoxes } from "react-icons/bs";
import { HiQuestionMarkCircle } from "react-icons/hi";
import { FirmwareHelpDialog } from "../dialogs/index.js";

// Helper functions
const createMismatchList = (mismatches, outOfSync) => {
  const list = [];

  if (mismatches?.modules) {
    Object.entries(mismatches.modules).forEach(
      ([mod, { expected, actual, unavailable }]) => {
        if (unavailable) {
          list.push(`${mod}: No flight-ready package available`);
        } else {
          list.push(`${mod} hash ${actual ?? "N/A"} ≠ expected ${expected}`);
        }
      }
    );
  }

  if (outOfSync) {
    list.push("On-board parameters are OUT OF SYNC with file.");
  }

  return list;
};

const getActualHash = (
  packageName,
  luaScriptsCommitSha,
  detectedModules
) => {
  if (packageName === "LuaScripts") {
    return luaScriptsCommitSha ?? "N/A";
  }

  const detectedModule = detectedModules?.find(
    (mod) => mod.module === packageName
  );
  return detectedModule?.hash ?? "N/A";
};

const shortHash = (h) =>
  !h || typeof h !== "string" || h.length <= 8 || h === "✓" || h === "N/A"
    ? h
    : h.slice(0, 8);



export default function Firmware({
  initialName,
  initialSerial,
  platforms,
  selectedEnvironment,
  onPass,
  onFail,
  onDataCollection,
  onProgramSelection,
}) {
  const dispatch = useDispatch();

  /**************** Redux state – onboard hashes ****************/
  const {
    luaScriptsCommitSha,
    boardType,
    luaScriptsOnboard,
  } = useSelector((s) => s.autopilot);
  const {
    detectedModules = [],
    type: aircraftType,
    config,
    sn,
    metadataPending,
  } = useSelector((s) => s.aircraft);

  const { packages: availablePackages = {}, loading: packagesLoading } =
    useSelector((s) => s.packages);
  const { onboardDownloadPending, outOfSync } = useSelector(
    (s) => s.parameters
  );
  const { programs = [], platforms: metadataPlatforms = [], firmware = [] } = useSelector(
    (s) => s.rapidFlightMetadata
  );

  /**************** Local form state ****************************/
  const [name, setName] = useState(initialName || "");
  const [serial, setSerial] = useState(initialSerial || "");
  const [selectedProgram, setSelectedProgram] = useState("");
  const [metaPkg, setMetaPkg] = useState(null);
  const [mismatchList, setMismatchList] = useState([]);
  const [mismatchObj, setMismatchObj] = useState(null);
  const [hasRunChecks, setHasRunChecks] = useState(false);
  const [showParamsDlg, setShowParamsDlg] = useState(false);
  const [checking, setChecking] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [shouldRerunChecks, setShouldRerunChecks] = useState(false);

  // Derived values - moved before useEffects that reference them
  const formValid =
    name &&
    serial &&
    serial >= 0 &&
    serial <= 2147483647 &&
    (selectedEnvironment !== "REL" || selectedProgram);

  const canRunChecks =
    formValid &&
    !packagesLoading &&
    !metadataPending &&
    !onboardDownloadPending &&
    !checking;
  const noMetaPkg = !metaPkg;

  const runChecks = useCallback(async () => {
    setChecking(true);
    setHasRunChecks(true);

    let targetPackages = [];
    let mismatches = {};

    // Find the platform in the metadata
    const platform = metadataPlatforms.find(p => 
      p.type === aircraftType?.toString() && p.config === config?.toString()
    );

    if (!platform) {
      setMismatchList([
        `No platform configuration found for aircraft type ${aircraftType} config ${config}.`,
      ]);
      setChecking(false);
      return;
    }

    if (selectedEnvironment === "REL") {
      // Production Environment: Use meta packages for selected program
      if (!selectedProgram) {
        setMismatchList([
          "Please select a program for production verification.",
        ]);
        setChecking(false);
        return;
      }

      if (!platform.metaPackages || platform.metaPackages.length === 0) {
        setMismatchList([
          `No meta packages found for this aircraft configuration.`,
        ]);
        setChecking(false);
        return;
      }

      // Find meta package for the selected program
      const programMetaPackage = platform.metaPackages.find(
        (metaPkg) => metaPkg.programs && metaPkg.programs.includes(selectedProgram)
      );

      if (!programMetaPackage) {
        setMismatchList([
          `No meta package found for program ${selectedProgram} in this aircraft configuration.`,
        ]);
        setChecking(false);
        return;
      }

      // Convert meta package format to target packages format
      targetPackages = programMetaPackage.packages.map(pkg => ({
        type: pkg.name,
        commit_sha: pkg.commit_sha,
        commit_tag: pkg.version,
      }));
    } else {
      // Test Environment: Use packages from store
      if (!platform.firmwareIds || platform.firmwareIds.length === 0) {
        setMismatchList([
          `No firmware configuration found for aircraft type ${aircraftType} config ${config}.`,
        ]);
        setChecking(false);
        return;
      }

      // Map firmware IDs to firmware names, excluding those with downloadExt
      const requiredPackageTypes = platform.firmwareIds
        .map(firmwareId => {
          const firmwareItem = firmware.find(f => f.id === firmwareId);
          return firmwareItem;
        })
        .filter(firmwareItem => firmwareItem && !firmwareItem.downloadExt)
        .map(firmwareItem => firmwareItem.name);

              // Build target packages from packages in store
        targetPackages = requiredPackageTypes.map((pkgType) => {
          const packagesOfType = availablePackages[pkgType] || [];
          
          // Find latest flight ready package (packages are already filtered by family from SharePoint)
          const latestPackage = packagesOfType.find((p) => p.latestFlightReady);

          if (!latestPackage) {
            return {
              type: pkgType,
              commit_sha: null,
              commit_tag: null,
              unavailable: true, // Mark as unavailable
            };
          }

          return {
            type: pkgType,
            commit_sha: latestPackage.commit_sha,
            commit_tag: latestPackage.commit_tag,
          };
        });
    }

    // Compare target packages against what's onboard
    for (const pkg of targetPackages) {
      const packageName = pkg.type;
      
      // Skip comparison for unavailable packages
      if (pkg.unavailable) {
        if (!mismatches.modules) mismatches.modules = {};
        mismatches.modules[packageName] = {
          expected: "N/A",
          actual: "N/A",
          unavailable: true,
        };
        continue;
      }

      const expectedHash = pkg.commit_sha;

      // Get actual hash using helper function
      const actualHash = getActualHash(
        packageName,
        luaScriptsCommitSha,
        detectedModules
      );
      const actualHashForComparison = actualHash === "N/A" ? null : actualHash;

      // Check for mismatch (expected hash should start with actual hash)
      if (
        !actualHashForComparison ||
        !expectedHash?.startsWith(actualHashForComparison)
      ) {
        if (!mismatches.modules) mismatches.modules = {};
        mismatches.modules[packageName] = {
          expected: expectedHash,
          actual: actualHashForComparison,
        };
      }
    }

    const issues = createMismatchList(mismatches, outOfSync);

    if (targetPackages.length === 0) {
      issues.push("No target packages found for comparison.");
    }

    setMismatchList(issues);
    setMismatchObj(mismatches);

    // Create a mock release object for the UI that expects it
    const mockRelease = {
      packages: targetPackages.map((pkg) => {
        // For test environment, enhance with additional data from store
        if (selectedEnvironment === "TST") {
          const packagesOfType = availablePackages[pkg.type] || [];
          const latestPackage = packagesOfType.find((p) => p.latestFlightReady);
          if (latestPackage) {
            const luaFiles = latestPackage.fileList || [];
            return {
              ...pkg,
              luaFiles,
            };
          }
        }
        return pkg;
      }),
      items: [], // Empty for test mode, will be handled by individual package items
    };
    setMetaPkg(mockRelease);
    setChecking(false);

      // Collect module firmware data in the correct structure
      const firmwareData = {};

      // Extract firmware information for each detected module and put at top level
      detectedModules.forEach((module) => {
        firmwareData[module.module] = {
          version: module.version || null,
          hash: module.hash || null,
        };
      });

      // Add LuaScripts separately since it's not in detectedModules
      if (luaScriptsCommitSha) {
        firmwareData.LuaScripts = {
          version: luaScriptsCommitSha, // Use hash as version for now
          hash: luaScriptsCommitSha,
        };
      }

      onDataCollection(firmwareData);

  }, [
    selectedEnvironment,
    selectedProgram,
    aircraftType,
    config,
    programs,
    metadataPlatforms,
    firmware,
    availablePackages,
    luaScriptsCommitSha,
    detectedModules,
    outOfSync,
    dispatch,
    onPass,
    onDataCollection,
  ]);

  // keep props ⇢ local
  useEffect(() => setName(initialName || ""), [initialName]);
  useEffect(() => setSerial(initialSerial || ""), [initialSerial]);

  // Auto-refresh checks when firmware hashes change (indicating successful uploads)
  useEffect(() => {
    if (hasRunChecks) {


      // Small delay to ensure all changes are settled
      setTimeout(() => {
        setShouldRerunChecks(true);
      }, 1500);
    }
  }, [hasRunChecks, luaScriptsCommitSha, detectedModules]);

  // Watch for trigger flag to re-run checks
  useEffect(() => {
    if (shouldRerunChecks && canRunChecks) {

      runChecks();
      setShouldRerunChecks(false);
    }
  }, [shouldRerunChecks, canRunChecks, runChecks]);

  // Initialize program selection for production environment
  useEffect(() => {
    if (
      selectedEnvironment === "REL" &&
      programs.length > 0 &&
      !selectedProgram
    ) {
      setSelectedProgram(programs[0].id);
    }
  }, [selectedEnvironment, programs, selectedProgram]);

  // Call onProgramSelection when selectedProgram changes
  useEffect(() => {
    if (onProgramSelection && selectedProgram) {
      onProgramSelection(selectedProgram);
    }
  }, [selectedProgram, onProgramSelection]);

  const handleModelChange = (newName) => {
    setName(newName);

    const newType = getAircraftType(newName);
    const newConfig = getAircraftConfig(newName);

    /* only dispatch if something actually changed */
    if (
      newType &&
      newConfig &&
      (newType !== aircraftType || newConfig !== config)
    ) {
      dispatch(
        setMetadata({
          type: newType,
          config: newConfig,
          sn: serial || sn || "", // keep current serial
        })
      );
    }
  };



  // Query packages for test environment - only once on mount/aircraft change
  useEffect(() => {
    if (aircraftType && config && selectedEnvironment === "TST") {
      // Find the platform in the metadata
      const platform = metadataPlatforms.find(p => 
        p.type === aircraftType?.toString() && p.config === config?.toString()
      );

      if (platform?.firmwareIds) {
        // Map firmware IDs to firmware names, excluding those with downloadExt
        const requiredPackageTypes = platform.firmwareIds
          .map(firmwareId => {
            const firmwareItem = firmware.find(f => f.id === firmwareId);
            return firmwareItem;
          })
          .filter(firmwareItem => firmwareItem && !firmwareItem.downloadExt)
          .map(firmwareItem => firmwareItem.name);

        // Query all required packages once - don't check what's already available
        if (requiredPackageTypes.length > 0) {
          dispatch(queryPackages(requiredPackageTypes));
        }
      }
    }
  }, [
    aircraftType,
    config,
    selectedEnvironment,
    metadataPlatforms,
    firmware,
    dispatch,
  ]);

  /* ───────────────────────── upload helper ───────────────────────── */
  const handlePackageUpload = (pkgType) => {
    
    /* 1️⃣ Parameters – open dedicated dialog */
    if (pkgType === "Parameters") {
      setShowParamsDlg(true);
      return;
    }

    // Find package metadata
    const pkgMetadataRaw = metaPkg.packages.find((p) => p.type === pkgType);
    if (!pkgMetadataRaw) return;

    let zipId = null;
    let pkgMetadata = null;

    if (selectedEnvironment === "REL") {
      // Production environment: use zip from release
      zipId = metaPkg.items.find((i) => i.name.includes("zip"))?.id;
      if (!zipId) return;
      pkgMetadata = {
        ...pkgMetadataRaw,
        location: "release",
      };
    } else {
      // Test environment: use zip from individual package in store
      const packagesOfType = availablePackages[pkgType] || [];
      
      // Find latest flight ready package (packages are already family-filtered from SharePoint)
      const latestPackage = packagesOfType.find((p) => p.latestFlightReady);

      if (!latestPackage || !latestPackage.items) {
        console.error(`No package or items found for type ${pkgType}`);
        return;
      }

      zipId = latestPackage.items.find((i) => i.name.includes("zip"))?.id;
      if (!zipId) {
        console.error(`No zip file found for package type ${pkgType}`);
        return;
      }

      pkgMetadata = {
        ...pkgMetadataRaw,
        location: "package",
      };
    }

    const aircraftMetadata = {
      autopilot: {
        boardType,
        luaScriptsOnboard: luaScriptsOnboard.map((s) => s.label),
      },
      aircraftType,
    };
    
    /* 2️⃣ LuaScripts – upload immediately */
    if (pkgType === "LuaScripts") {
      dispatch(
        uploadLuaScripts({
          zipId,
          pkgMetadata: { ...pkgMetadata, files: pkgMetadata.luaFiles },
          aircraftMetadata,
        })
      );
      return;
    }

    /* 3️⃣ Everything else – upload directly (serial number handled automatically) */
    if (pkgType === "RfArdupilot") {
      dispatch(
        uploadAutopilotFirmware({
          zipId,
          pkgMetadata,
          aircraftMetadata,
        })
      );
    } else if (
      ["AirDataModule", "PowerController", "VmsController"].includes(pkgType)
    ) {
      dispatch(
        uploadCommonAvionicsFirmware({
          zipId,
          pkgMetadata,
          aircraftMetadata,
        })
      );
    }
  };

  /* 4️⃣  package overview */
  const cards = (() => {
    if (!hasRunChecks) return [];

    const list = [];

    // Add firmware package cards
    if (metaPkg?.packages) {
      metaPkg.packages.forEach((pkg) => {
        const packageName = pkg.type;
        const actual = getActualHash(
          packageName,
          luaScriptsCommitSha,
          detectedModules
        );

        let expected = pkg.commit_sha ?? actual;
        let bad = false;

        // Check for mismatches or unavailable packages
        if (mismatchObj?.modules?.[packageName]) {
          expected = mismatchObj.modules[packageName].expected;
          bad = true;
          
          // Check if this is an unavailable package
          if (mismatchObj.modules[packageName].unavailable) {
            list.push({
              pkgType: packageName,
              actual: "N/A",
              expected: "N/A",
              bad: false,
              unavailable: true,
              isParams: false,
            });
            return;
          }
        }

        list.push({
          pkgType: packageName,
          actual,
          expected,
          bad,
          isParams: false,
        });
      });
    }

    // Add parameters card
    list.push({
      pkgType: "Parameters",
      actual: outOfSync ? "Out of Sync" : "Synced",
      expected: "Synced",
      bad: outOfSync,
      isParams: true,
    });

    return list;
  })();

  return (
    <div className="flex flex-col h-full bg-gray-900 text-white relative">
      {/* Header */}
      <div className="border-b border-gray-800 px-8 py-4 flex-shrink-0">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">
              Firmware Verification
            </h1>
            <p className="text-gray-400 text-sm">
              Confirm aircraft configuration and verify firmware packages are up
              to date
            </p>
          </div>
          <button
            onClick={() => setShowHelp(true)}
            className="flex items-center space-x-2 px-3 py-2 bg-gray-700/50 hover:bg-gray-600/50 border border-gray-600 hover:border-gray-500 rounded-lg text-gray-300 hover:text-white transition-all duration-200"
          >
            <HiQuestionMarkCircle className="w-4 h-4" />
            <span className="text-sm font-medium">Help</span>
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col px-8 py-4 pb-20 min-h-0">
        {/* Status Row - Full Width Alerts */}

        {/* Main Content - Responsive Layout */}
        <div className="flex-1 flex flex-col xl:flex-row gap-6 min-h-0 relative">
          {/* Left Column - Configuration Form */}
          <div className="w-full xl:w-1/2 min-w-0 flex flex-col xl:pr-8">
            <div className="h-fit">
              <h2 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2">
                <TbPlaneTilt className="w-5 h-5 text-rf-orange" />
                <span>Aircraft Configuration</span>
              </h2>

              <div className="space-y-6">
                {/* MODEL */}
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Aircraft Model
                  </label>
                  <select
                    value={name}
                    onChange={(e) => handleModelChange(e.target.value)}
                    className="block w-full px-4 py-3 bg-gray-900/50 border border-gray-600 rounded-lg text-white shadow-sm focus:outline-none focus:border-rf-orange focus:ring-1 focus:ring-rf-orange transition-all duration-200 hover:border-gray-500"
                  >
                    {platforms.map((p) => (
                      <option key={p.name} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* SERIAL */}
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Serial Number
                  </label>
                  <input
                    type="number"
                    value={serial}
                    onChange={(e) => setSerial(e.target.value)}
                    className="block w-full px-4 py-3 bg-gray-900/50 border border-gray-600 rounded-lg text-white shadow-sm focus:outline-none focus:border-rf-orange focus:ring-1 focus:ring-rf-orange transition-all duration-200 hover:border-gray-500 placeholder-gray-500"
                    placeholder="Enter serial number"
                  />
                </div>

                {/* PROGRAM - Only for Production Environment */}
                {selectedEnvironment === "REL" && (
                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-300">
                      Program
                    </label>
                    <select
                      value={selectedProgram}
                      onChange={(e) => setSelectedProgram(e.target.value)}
                      className="block w-full px-4 py-3 bg-gray-900/50 border border-gray-600 rounded-lg text-white shadow-sm focus:outline-none focus:border-rf-orange focus:ring-1 focus:ring-rf-orange transition-all duration-200 hover:border-gray-500"
                    >
                      <option value="">Select a program...</option>
                      {programs.map((program) => (
                        <option key={program.id} value={program.id}>
                          {program.name}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-gray-400">
                      Production environment requires program selection for
                      specific firmware versions
                    </p>
                  </div>
                )}

                {/* Check Button */}
                <button
                  disabled={!canRunChecks}
                  onClick={runChecks}
                  className={`w-full px-6 py-3 rounded-lg text-sm font-semibold transition-all duration-200 transform ${
                    canRunChecks
                      ? "bg-gradient-to-r from-rf-orange to-orange-600 text-white shadow-lg hover:shadow-xl hover:from-rf-orange-hover hover:to-orange-700 hover:scale-[1.02] active:scale-[0.98]"
                      : "bg-gray-700/50 text-gray-500 cursor-not-allowed border border-gray-600"
                  }`}
                >
                  {checking ? (
                    <div className="flex items-center justify-center space-x-2">
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                      <span>Checking Firmware...</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center space-x-2">
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      <span>Check Firmware</span>
                    </div>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Right Column - Firmware Packages */}
          <div className="w-full xl:w-1/2 min-w-0 flex flex-col xl:pl-8">
            <div className="flex-1 flex flex-col min-h-0">
              {hasRunChecks && (
                <h2 className="text-lg font-semibold text-white mb-4 flex items-center space-x-2 flex-shrink-0">
                  <BsBoxes className="w-5 h-5 text-rf-orange" />
                  <span>Firmware Packages</span>
                </h2>
              )}

              {packagesLoading ? (
                <div className="flex-1 flex items-center justify-center">
                  <div className="text-center">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-700/30 flex items-center justify-center">
                      <div className="w-8 h-8 border-2 border-gray-500/30 border-t-rf-orange rounded-full animate-spin"></div>
                    </div>
                    <h3 className="text-gray-400 font-medium">
                      Loading Packages...
                    </h3>
                    <p className="text-gray-500 text-sm mt-1">
                      Fetching package information
                    </p>
                  </div>
                </div>
              ) : !hasRunChecks ? (
                <div className="flex-1 flex items-center justify-center">
                  <div className="text-center">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-700/30 flex items-center justify-center">
                      <svg
                        className="w-8 h-8 text-gray-500"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                        />
                      </svg>
                    </div>
                    <h3 className="text-gray-400 font-medium">
                      No checks run yet
                    </h3>
                    <p className="text-gray-500 text-sm mt-1">
                      Click "Check Firmware" to compare packages
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto space-y-4 min-h-0">
                  {/* banner if no meta-package */}
                  {noMetaPkg && (
                    <div className="bg-yellow-50/5 border border-yellow-500/20 rounded-xl p-4 flex items-start space-x-4">
                      <div className="flex-shrink-0 mt-0.5">
                        <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
                      </div>
                      <div>
                        <h3 className="font-semibold text-yellow-400">
                          No Compatible Package Found
                        </h3>
                        <p className="text-yellow-300/80 text-sm mt-1">
                          {selectedEnvironment === "REL"
                            ? `No meta package found for this aircraft in the selected program. Please verify the aircraft type, config, and program selection.`
                            : `No matching packages could be located for this aircraft. Please verify that the ${
                                selectedEnvironment === "TST"
                                  ? "Test"
                                  : "Production"
                              } channel contains compatible packages.`}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Firmware Cards */}
                  {!noMetaPkg && (
                    <div className="space-y-3">
                      {cards.map(
                        ({ pkgType, actual, expected, bad, isParams, unavailable }) => {
                          const commitTag = metaPkg?.packages.find(
                            (p) => p.type === pkgType
                          )?.commit_tag;
                          return (
                            <div
                              key={pkgType}
                              className={`relative p-4 border rounded-lg transition-all duration-300 ${
                                unavailable
                                  ? "border-gray-600/40 bg-gray-700/20 opacity-60"
                                  : bad
                                  ? "border-red-500/40 bg-red-500/5"
                                  : "border-green-500/40 bg-green-500/5"
                              }`}
                            >
                              <div className="space-y-3">
                                {/* Header with package name and upload button */}
                                <div className="flex items-start justify-between gap-3">
                                  <div className="space-y-2 min-w-0 flex-1">
                                    <div className="flex items-center flex-wrap gap-2">
                                      <h3
                                        className={`font-semibold text-sm ${
                                          unavailable
                                            ? "text-gray-400"
                                            : bad
                                            ? "text-red-300"
                                            : "text-green-300"
                                        }`}
                                      >
                                        {pkgType}
                                      </h3>
                                      <span
                                        className={`px-2 py-1 text-xs font-medium rounded-full ${
                                          unavailable
                                            ? "bg-gray-600/20 text-gray-400"
                                            : bad
                                            ? "bg-red-500/20 text-red-400"
                                            : "bg-green-500/20 text-green-400"
                                        }`}
                                      >
                                        {unavailable
                                          ? "No Flight-Ready Package"
                                          : isParams
                                          ? bad
                                            ? "Out of Sync"
                                            : "In Sync"
                                          : bad
                                          ? "Update Required"
                                          : "Current"}
                                      </span>
                                    </div>
                                    {commitTag && (
                                      <p className="text-xs text-gray-400 break-all">
                                        {commitTag}
                                      </p>
                                    )}
                                  </div>

                                  {bad && !unavailable && (
                                    <button
                                      onClick={() =>
                                        handlePackageUpload(pkgType)
                                      }
                                      className="ml-2 inline-flex items-center gap-x-1 rounded-md bg-rf-orange/10 border border-rf-orange/30 px-2 py-1 text-xs font-semibold text-rf-orange hover:bg-rf-orange/20 hover:border-rf-orange/50 hover:text-rf-orange-hover focus:outline-none focus:ring-2 focus:ring-rf-orange/30 focus:ring-offset-2 focus:ring-offset-gray-900 transition-all duration-200 flex-shrink-0"
                                    >
                                      <GrUploadOption
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                      Upload
                                    </button>
                                  )}
                                </div>

                                {/* Status details - Only show for non-parameter packages */}
                                {!isParams && (
                                  <div className="text-xs space-y-1">
                                    <div className="grid grid-cols-2 gap-1">
                                      <span className="text-gray-400">
                                        On-board:
                                      </span>
                                      <span className="break-all text-white text-xs">
                                        {shortHash(actual)}
                                      </span>
                                      <span className="text-gray-400">
                                        Expected:
                                      </span>
                                      <span className="break-all text-white text-xs">
                                        {shortHash(expected)}
                                      </span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        }
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Vertical Divider - Only show on large screens */}
      <div className="hidden xl:block absolute left-1/2 top-32 bottom-28 w-px bg-gray-700/50 transform -translate-x-0.5"></div>

      {/* Bottom Bar Background - Full Width */}
      <div className="fixed bottom-0 left-0 right-0 h-20 bg-gray-900 lg:absolute lg:bottom-0 lg:h-16"></div>

      {/* Bottom Divider - Responsive */}
      <div className="fixed bottom-16 left-0 right-0 border-t border-gray-800 z-40 lg:absolute lg:bottom-16"></div>

      {/* Action Buttons - Responsive positioning */}
      <div className="fixed bottom-4 right-4 z-50 flex space-x-3 lg:absolute lg:bottom-4 lg:right-4">
        <button
          onClick={onFail}
          className="px-3 lg:px-4 py-2 border border-gray-600 text-gray-300 rounded-lg text-xs lg:text-sm font-medium hover:border-red-400 hover:text-red-400 hover:bg-gray-800/50 transition-all duration-200 shadow-lg"
        >
          Fail
        </button>
        <button
          onClick={onPass}
          disabled={!hasRunChecks || mismatchList.length > 0}
          className={`px-4 lg:px-6 py-2 rounded-lg text-xs lg:text-sm font-medium transition-all duration-200 shadow-lg ${
            hasRunChecks && mismatchList.length === 0
              ? "bg-green-600/80 text-white hover:bg-green-600"
              : "bg-gray-700/50 text-gray-500 cursor-not-allowed"
          }`}
        >
          Pass
        </button>
      </div>

      {/* Parameters dialog */}
      <ParametersOutOfSync
        show={showParamsDlg}
        onClose={() => setShowParamsDlg(false)}
      />

      {/* Help Dialog */}
      <FirmwareHelpDialog
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
        environment={selectedEnvironment}
      />
    </div>
  );
}
