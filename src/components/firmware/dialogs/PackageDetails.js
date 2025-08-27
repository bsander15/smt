// PackageDetails.js
import React, { useState, Fragment } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { useDispatch, useSelector } from "react-redux";
import {
  uploadAutopilotFirmware,
  uploadLuaScripts,
} from "../../../services/autopilot-thunks.js";
import { uploadFirmware as uploadCommonAvionicsFirmware } from "../../../services/commonAvionics-thunks.js";
import { GrUploadOption } from "react-icons/gr";
import { MdDownload } from "react-icons/md";
import ReactMarkdown from "react-markdown";

export default function PackageDetails({ show, pkg, handleClose }) {
  const dispatch = useDispatch();
  const { boardType, luaScriptsOnboard } = useSelector(
    (state) => state.autopilot
  );
  const { type: aircraftType, config: aircraftConfig, connected: aircraftConnected } = useSelector(
    (state) => state.aircraft
  );
  const { platforms: metadataPlatforms = [] } = useSelector((state) => state.rapidFlightMetadata);

  const [selectedLuaScripts, setSelectedLuaScripts] = useState([]);

  // Check if the package has downloadExt field in the platform configuration
  const hasDownloadExt = React.useMemo(() => {
    if (!aircraftType || !aircraftConfig || !pkg) return false;
    
    // Find the platform in the metadata
    const platform = metadataPlatforms.find(p => 
      p.type === aircraftType.toString() && p.config === aircraftConfig.toString()
    );
    
    if (!platform?.avionics) return false;
    
    // Find the package in the avionics array and check for downloadExt
    const avionicsItem = platform.avionics.find(item => {
      const packageName = typeof item === 'string' ? item : item.name;
      return packageName === pkg.type;
    });
    
    // Return true if downloadExt exists and is truthy
    return avionicsItem && typeof avionicsItem === 'object' && avionicsItem.downloadExt;
  }, [aircraftType, aircraftConfig, pkg, metadataPlatforms]);

  const handleUploadPackage = () => {
    let pkgMetadata = { ...pkg, location: "package" };
    const zipId = pkg.items.find((item) => item.name.includes("zip")).id;
    const aircraftMetadata = {
      autopilot: {
        boardType,
        luaScriptsOnboard: luaScriptsOnboard.map((s) => s.label),
      },
      aircraftType,
    };

    /* Lua = direct upload ──────────────────────────────── */
    if (pkg.type === "LuaScripts") {
      pkgMetadata = { ...pkgMetadata, files: selectedLuaScripts };
      dispatch(uploadLuaScripts({ zipId, pkgMetadata, aircraftMetadata }));
    /* RfArdupilot = autopilot upload ──────────────────── */
    } else if (pkg.type === "RfArdupilot") {
      dispatch(
        uploadAutopilotFirmware({
          zipId,
          pkgMetadata,
          aircraftMetadata,
        })
      );
    /* everything else = common avionics upload ─────────── */
    } else {
      dispatch(
        uploadCommonAvionicsFirmware({
          zipId,
          pkgMetadata,
          aircraftMetadata,
        })
      );
    }
    handleClose();
  };

  const handleDownloadPackage = async () => {
    try {
      // Download all items in the package as a ZIP file
      const result = await window.electronAPI.downloadPackageFile({
        pkgType: pkg.type,
        items: pkg.items,
        packageNumber: pkg.number
      });
      
      if (result.success) {
        // Create blob and download
        const blob = new Blob([result.content], { type: 'application/zip' });
        const downloadUrl = window.URL.createObjectURL(blob);
        
        // Create a temporary anchor element to trigger download
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = result.fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        // Clean up the object URL
        window.URL.revokeObjectURL(downloadUrl);
      }
    } catch (error) {
      console.error('Error downloading package:', error);
    }
    handleClose();
  };

  return (
    <>
      <Transition appear show={show} as={Fragment}>
        <Dialog as="div" className="relative z-50" onClose={handleClose}>
          {/* Background overlay */}
          <Transition.Child
            as={Fragment}
            enter="transition-opacity ease-linear duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="transition-opacity ease-linear duration-200"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-black bg-opacity-60" />
          </Transition.Child>

          {/* Modal content */}
          <div className="fixed inset-0 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4 text-center">
              <Transition.Child
                as={Fragment}
                enter="transition-transform ease-out duration-300"
                enterFrom="opacity-0 scale-95 translate-y-4"
                enterTo="opacity-100 scale-100 translate-y-0"
                leave="transition-transform ease-in duration-200"
                leaveFrom="opacity-100 scale-100 translate-y-0"
                leaveTo="opacity-0 scale-95 translate-y-4"
              >
                <Dialog.Panel className="relative w-full max-w-2xl transform overflow-hidden rounded-lg bg-gray-900 p-6 text-left align-middle shadow-xl transition-all">
                  {/* Title and Upload/Download Button */}
                  <div className="flex justify-between items-center">
                    <Dialog.Title
                      as="h3"
                      className="text-2xl font-semibold leading-6 text-white"
                    >
                      {pkg.number}
                    </Dialog.Title>
                    {hasDownloadExt ? (
                      <button
                        onClick={handleDownloadPackage}
                        className="inline-flex items-center gap-x-2 rounded-md border border-rf-orange/40 bg-rf-orange/5 px-3.5 py-2.5 text-sm font-semibold text-rf-orange shadow-sm hover:border-rf-orange/60 hover:bg-rf-orange/10 hover:text-rf-orange-hover focus:outline-none transition-all duration-200"
                      >
                        <MdDownload
                          className="-ml-0.5 h-5 w-5"
                          aria-hidden="true"
                        />
                        Download
                      </button>
                    ) : (
                      <button
                        onClick={handleUploadPackage}
                        className="inline-flex items-center gap-x-2 rounded-md border border-rf-orange/40 bg-rf-orange/5 px-3.5 py-2.5 text-sm font-semibold text-rf-orange shadow-sm hover:border-rf-orange/60 hover:bg-rf-orange/10 hover:text-rf-orange-hover focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                        disabled={
                          pkg.type === "LuaScripts" &&
                          (selectedLuaScripts.length === 0 || !aircraftConnected)
                        }
                      >
                        <GrUploadOption
                          className="-ml-0.5 h-5 w-5"
                          aria-hidden="true"
                        />
                        Upload
                      </button>
                    )}
                  </div>

                  {/* Content */}
                  <div className="mt-4 text-gray-300">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm font-medium text-gray-400">Date</p>
                        <p className="text-lg">{pkg.createdDate}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-400">Commit SHA</p>
                        <p className="text-lg">{pkg.commit_sha}</p>
                      </div>
                    </div>

                    {/* Lua Scripts Selection */}
                    {pkg.type === "LuaScripts" && !hasDownloadExt && (
                      <div className="mt-6">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium text-gray-400">
                            Select Lua Scripts to Upload
                          </p>
                          <div className="flex items-center space-x-2">
                            <input
                              type="checkbox"
                              className="h-4 w-4 text-rf-orange rounded focus:ring-blue-500"
                              checked={
                                selectedLuaScripts.length === pkg.fileList.length &&
                                pkg.fileList.length > 0
                              }
                              onChange={(e) => {
                                if (e.target.checked) {
                                  // Select all scripts
                                  setSelectedLuaScripts(pkg.fileList);
                                } else {
                                  // Deselect all scripts
                                  setSelectedLuaScripts([]);
                                }
                              }}
                            />
                          </div>
                        </div>

                        <ul className="mt-2 divide-y divide-gray-700">
                          {pkg.fileList.map((script, scriptIdx) => (
                            <li
                              key={scriptIdx}
                              className="py-3 flex justify-between items-center"
                            >
                              <span className="text-sm font-medium text-gray-400">
                                {script}
                              </span>
                              <input
                                type="checkbox"
                                className="h-4 w-4 text-rf-orange rounded focus:ring-blue-500"
                                checked={selectedLuaScripts.includes(script)}
                                onChange={(event) => {
                                  const checked = event.target.checked;
                                  if (checked) {
                                    setSelectedLuaScripts((prev) => [
                                      ...prev,
                                      script,
                                    ]);
                                  } else {
                                    setSelectedLuaScripts((prev) =>
                                      prev.filter((s) => s !== script)
                                    );
                                  }
                                }}
                              />
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Package Items or Changes */}
                    <div className="mt-6">
                      {hasDownloadExt ? (
                        <>
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium text-gray-400">Package Contents</p>
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-rf-orange bg-opacity-20 text-rf-orange">
                              All items included in download
                            </span>
                          </div>
                          <div className="mt-2 bg-gray-800 p-4 rounded-lg overflow-auto max-h-60">
                            <div className="divide-y divide-gray-700">
                              {pkg.items.map((item, itemIdx) => (
                                <div key={itemIdx} className="py-3 first:pt-0 last:pb-0">
                                  <div className="flex items-center space-x-3">
                                    <div className="flex-shrink-0">
                                      <div className="w-2 h-2 bg-rf-orange rounded-full"></div>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <p className="text-sm font-medium text-gray-200 truncate">
                                        {item.name}
                                      </p>
                                      {item.name.includes('.') && (
                                        <p className="text-xs text-gray-400">
                                          {item.name.split('.').pop()?.toUpperCase()} file
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </>
                      ) : (
                        <>
                          <p className="text-sm font-medium text-gray-400">Changes</p>
                          <div className="mt-2 bg-gray-800 p-4 rounded-lg overflow-auto max-h-60">
                            <div className="prose prose-sm prose-invert max-w-none">
                              <ReactMarkdown>
                                {pkg.changes || "No changes available"}
                              </ReactMarkdown>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>
    </>
  );
}
