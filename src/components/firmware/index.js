import React, { useState, useEffect, useRef } from "react";
import { useSelector, useDispatch } from "react-redux";
import MetaPackages from "./MetaPackages.js";
import Packages from "./Packages.js";
import { FaCaretDown, FaRegFolderOpen } from "react-icons/fa";
import UploadFromLocal from "./dialogs/UploadFromLocal.js";
import { queryPackages } from "../../services/packages-thunks.js";

// Package display name mapping
const PACKAGE_DISPLAY_NAMES = {
  RfArdupilot: "Rapid-ArduPilot",
  VmsController: "Vms Controller", 
  AirDataModule: "Air Data Module",
  PowerController: "Power Controller",
  LuaScripts: "Lua Scripts",
  KdeEsc: "KDE ESC"
};

export default function DisplayManager() {
  const { type: aircraftType, config: aircraftConfig, connected: aircraftConnected } = useSelector(
    (state) => state.aircraft
  );
  const { packages } = useSelector((state) => state.packages);
  const { platforms: metadataPlatforms = [], firmware = [] } = useSelector((state) => state.rapidFlightMetadata);
  const dispatch = useDispatch();

  const [viewType, setViewType] = useState("Meta Packages");
  const [pkgType, setPkgType] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [showUploadFromLocalDialog, setShowUploadFromLocalDialog] =
    useState(false);
  const dropdownRef = useRef(null);

  // Extract package types from current aircraft platform's firmware IDs
  const packageTypes = aircraftType && aircraftConfig 
    ? (() => {
        const platform = metadataPlatforms.find(p => 
          p.type === aircraftType.toString() && p.config === aircraftConfig.toString()
        );
        if (!platform?.firmwareIds) return [];
        
        // Map firmware IDs to firmware names
        return platform.firmwareIds
          .map(firmwareId => firmware.find(f => f.id === firmwareId)?.name);
      })()
    : [];

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleViewChange = (newViewType) => {
    setViewType(newViewType);
    if (newViewType !== "Meta Packages") {
      setPkgType(newViewType);
    }
    setIsDropdownOpen(false);
  };

  useEffect(() => {
    if (!pkgType || packages[pkgType]) return;
    dispatch(queryPackages([pkgType]));
  }, [dispatch, pkgType]);

  // Query packages when aircraft type/config changes and a package type is selected
  useEffect(() => {
    if (aircraftType && aircraftConfig && pkgType) {
      dispatch(queryPackages([pkgType]));
    }
  }, [aircraftType, aircraftConfig, pkgType, dispatch]); 

  // Get display name for dropdown button
  const getDisplayName = (type) => {
    return PACKAGE_DISPLAY_NAMES[type] || type;
  };

  return (
    <>
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/5 px-4 py-4 sm:px-6 sm:py-6 lg:px-8 flex-shrink-0">
          {/* Dropdown Menu */}
          <div className="relative inline-block text-left" ref={dropdownRef}>
            <button
              type="button"
              className="inline-flex items-center text-2xl font-semibold leading-7 text-white focus:outline-none"
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            >
              {viewType === "Meta Packages" ? viewType : getDisplayName(viewType)}
              <FaCaretDown className="ml-2 h-5 w-5" aria-hidden="true" />
            </button>

            {/* Dropdown Options */}
            {isDropdownOpen && (
              <div className="absolute mt-2 w-56 rounded-md shadow-lg bg-gray-800 ring-1 ring-white ring-opacity-5 z-50">
                <div
                  className="py-1"
                  role="menu"
                  aria-orientation="vertical"
                  aria-labelledby="options-menu"
                >
                  <button
                    className="block w-full text-left px-4 py-2 text-sm text-white hover:bg-gray-700"
                    onClick={() => handleViewChange("Meta Packages")}
                  >
                    Meta Packages
                  </button>
                  {packageTypes.map((pkgType) => (
                    <button
                      key={pkgType}
                      className="block w-full text-left px-4 py-2 text-sm text-white hover:bg-gray-700"
                      onClick={() => handleViewChange(pkgType)}
                    >
                      {getDisplayName(pkgType)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          {aircraftConnected && (
            <div className="flex gap-x-4">
              <button
                type="button"
                className="inline-flex items-center gap-x-2 rounded-md border border-rf-orange/40 bg-rf-orange/5 px-3.5 py-2.5 text-sm font-semibold text-rf-orange shadow-sm hover:border-rf-orange/60 hover:bg-rf-orange/10 hover:text-rf-orange-hover focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                onClick={() => setShowUploadFromLocalDialog(true)}
              >
                <FaRegFolderOpen
                  className="-ml-0.5 h-5 w-5"
                  aria-hidden="true"
                />
                Local
              </button>
            </div>
          )}
        </div>

        {/* Scrolling Container */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          {viewType === "Meta Packages" ? (
            <MetaPackages />
          ) : (
            <Packages pkgType={pkgType} />
          )}
        </div>
      </div>
      <UploadFromLocal
        show={showUploadFromLocalDialog}
        handleClose={() => setShowUploadFromLocalDialog(false)}
      />
    </>
  );
}
