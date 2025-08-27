// MetaPackageDetails.js
import { useEffect, Fragment } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { useDispatch, useSelector } from "react-redux";
import {
  uploadAutopilotFirmware,
  uploadLuaScripts,
} from "../../../services/autopilot-thunks.js";
import { uploadFirmware as uploadCommonAvionicsFirmware } from "../../../services/commonAvionics-thunks.js";
import { GrUploadOption } from "react-icons/gr";

export default function MetaPackageDetails({ show, release: metaPackage, handleClose }) {
  const dispatch = useDispatch();
  const { boardType, luaScriptsOnboard } = useSelector(
    (state) => state.autopilot
  );
  const { type: aircraftType, connected: aircraftConnected } = useSelector(
    (state) => state.aircraft
  );
  const { programs } = useSelector((state) => state.rapidFlightMetadata);

  // Function to get program names from IDs
  const getProgramNames = (programIds) => {
    if (!programIds || !programs) return [];
    return programIds.map(id => {
      const program = programs.find(p => p.id === id);
      return program ? program.name : id; // fallback to ID if name not found
    });
  };

  useEffect(() => {
    // Clear any previous state when dialog is shown
    if (show) {
      // Reset any component state if needed
    }
  }, [show]);

  const handleUploadPackage = async (pkgMetadata) => {
    try {
      // Check if sharepoint_item_id is available
      if (!pkgMetadata.sharepoint_item_id) {
        throw new Error(`No SharePoint item ID found for package ${pkgMetadata.name}`);
      }

      const aircraftMetadata = {
        autopilot: {
          boardType,
          luaScriptsOnboard: luaScriptsOnboard.map((s) => s.label),
        },
        aircraftType,
      };

      const enhancedPkgMetadata = {
        type: pkgMetadata.name, // Map name to type for compatibility
        version: pkgMetadata.version,
        commit_sha: pkgMetadata.commit_sha,
        commit_tag: pkgMetadata.version,
        location: "package", // Indicate this comes from individual package, not release
      };

      // Use the sharepoint_item_id directly as the zipId
      const zipId = pkgMetadata.sharepoint_item_id;

      /* LuaScripts – direct upload */
      if (pkgMetadata.name === "LuaScripts") {
        dispatch(uploadLuaScripts({ 
          zipId, 
          pkgMetadata: enhancedPkgMetadata, 
          aircraftMetadata 
        }));
      /* RfArdupilot – autopilot upload */
      } else if (pkgMetadata.name === "RfArdupilot") {
        dispatch(
          uploadAutopilotFirmware({
            zipId,
            pkgMetadata: enhancedPkgMetadata,
            aircraftMetadata,
          })
        );
      /* anything else – common avionics upload */
      } else {
        dispatch(
          uploadCommonAvionicsFirmware({
            zipId,
            pkgMetadata: enhancedPkgMetadata,
            aircraftMetadata,
          })
        );
      }
      handleClose();
    } catch (error) {
      console.error("Error uploading package:", error);
      // You might want to show an error message to the user here
    }
  };

  return (
    <>
      <Transition appear show={show} as={Fragment}>
        <Dialog
          as="div"
          className="relative z-50"
          show={show}
          onClose={handleClose}
        >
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
          <div className="fixed inset-0">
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
                {/* Outer container limits overall height and fixes header */}
                <Dialog.Panel className="relative w-full max-w-2xl transform rounded-lg bg-gray-900 text-left align-middle shadow-xl transition-all">
                  <div className="flex flex-col max-h-[80vh]">
                    {/* Fixed Header */}
                    <div className="flex-shrink-0 p-6 border-b border-gray-700">
                      <div className="flex justify-between items-center">
                        <h2 className="text-2xl font-semibold text-gray-100 mb-2">
                          Meta Package {metaPackage?.version || 'Unknown'}
                        </h2>
                      </div>
                      {metaPackage?.programs && metaPackage.programs.length > 0 && (
                        <p className="text-sm text-gray-400">
                          Programs: {getProgramNames(metaPackage.programs).join(', ')}
                        </p>
                      )}
                    </div>
                    {/* Packages List Section */}
                    <div className="flex-grow overflow-hidden">
                      {/* Packages List */}
                      <div className="w-full px-6 overflow-y-auto">
                        <div className="py-4">
                          {metaPackage?.packages?.map((pkg, pkgIdx) => (
                            <div
                              key={pkgIdx}
                              className={`py-2 ${
                                pkgIdx !== metaPackage.packages?.length - 1
                                  ? "border-b border-gray-700"
                                  : ""
                              }`}
                            >
                              <div className="flex justify-between items-center">
                                <div className="flex flex-col">
                                  <div className="text-lg font-medium text-gray-100">
                                    {pkg.name}
                                  </div>
                                  <p className="mt-1 text-sm text-gray-400">
                                    {pkg.version} ({pkg.commit_sha?.slice(0, 8) || 'N/A'})
                                  </p>
                                </div>
                                {aircraftConnected && pkg.sharepoint_item_id && (
                                  <button
                                    onClick={() => handleUploadPackage(pkg)}
                                    className="inline-flex items-center gap-x-2 rounded-md border border-rf-orange/40 bg-rf-orange/5 px-3.5 py-2.5 text-sm font-semibold text-rf-orange shadow-sm hover:border-rf-orange/60 hover:bg-rf-orange/10 hover:text-rf-orange-hover focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                                  >
                                    <GrUploadOption
                                      className="-ml-0.5 h-5 w-5"
                                      aria-hidden="true"
                                    />
                                    Upload
                                  </button>
                                )}
                                {!pkg.sharepoint_item_id && (
                                  <div className="text-sm text-gray-500">
                                    No SharePoint ID
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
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
