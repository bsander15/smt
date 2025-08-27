import { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import DragDropSelect from "./DragDropSelect.js";
import UploadFromLocal from "./dialogs/UploadFromLocal.js";
import MetaPackageDetails from "./dialogs/MetaPackageDetails.js";
import { grid } from "ldrs";
grid.register();

const releaseStatus = {
  current: "text-rf-orange bg-rf-orange/10 ring-rf-orange/30",
};

function classNames(...classes) {
  return classes.filter(Boolean).join(" ");
}

export default function MetaPackages() {
  const { type: aircraftType, config: aircraftConfig, detectedModules } = useSelector(
    (state) => state.aircraft
  );
  const { platforms } = useSelector((state) => state.rapidFlightMetadata);
  const { luaScriptsCommitSha } = useSelector((state) => state.autopilot);

  const [currentMetaPackage, setCurrentMetaPackage] = useState(null);
  const [packagesDialogData, setPackagesDialogData] = useState({
    show: false,
    metaPackage: {},
  });

  const [showUploadFromLocalDialog, setShowUploadFromLocalDialog] =
    useState(false);

  // Get meta packages directly from metadata
  const platform = platforms.find(p => 
    p.type === aircraftType?.toString() && p.config === aircraftConfig?.toString()
  );
  const metaPackages = platform?.metaPackages || [];
  
  // Sort meta packages by creation date (newest first)
  const sortedMetaPackages = [...metaPackages].sort((a, b) => 
    new Date(b.createdAt) - new Date(a.createdAt)
  );

  useEffect(() => {
    // Find current meta package based on onboard modules
    // A meta package is current only if ALL its packages have corresponding detected modules
    const current = sortedMetaPackages.find(metaPkg => {
      return metaPkg.packages.every(pkg => {
        // Special case for LuaScripts - use luaScriptsCommitSha
        if (pkg.name === "LuaScripts") {
          return luaScriptsCommitSha && pkg.commit_sha?.startsWith(luaScriptsCommitSha);
        }
        
        // For other packages, find a detected module that matches
        return detectedModules.some(module => {
          return module.type === pkg.name && pkg.commit_sha?.startsWith(module.hash);
        });
      });
    });
    
    setCurrentMetaPackage(current);
  }, [sortedMetaPackages, detectedModules, luaScriptsCommitSha]);

  if (!metaPackages?.length)
    return (
      <div className="flex flex-col h-full">
        <header className="flex items-center justify-between border-b border-white/5 px-4 py-4 sm:px-6 sm:py-6 lg:px-8 flex-shrink-0">
          <h2 className="text-2xl font-semibold leading-7 text-white">
            No Meta Packages Available
          </h2>
          <p className="text-sm text-gray-400">
            No meta packages defined for this aircraft configuration. Use local upload instead.
          </p>
        </header>
        <div className="flex justify-center items-center h-full px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
          <DragDropSelect />
        </div>
      </div>
    );

  return (
    <div className="h-full overflow-y-auto">
      <table className="min-w-full divide-y divide-white/5">
        <thead className="text-left text-xs font-semibold uppercase tracking-wider text-white">
          <tr>
            <th
              scope="col"
              className="sticky top-0 z-10 px-4 py-2 sm:px-6 sm:py-3 lg:px-8 bg-[#101725]"
            >
              Meta Package
            </th>
            <th scope="col" className="sticky top-0 z-10 px-6 py-3 bg-[#101725]">
              Date
            </th>
            <th scope="col" className="sticky top-0 z-10 px-6 py-3 bg-[#101725]">
              Autopilot
            </th>
            <th scope="col" className="sticky top-0 z-10 px-6 py-3 bg-[#101725]">
              Lua Scripts
            </th>
            <th scope="col" className="sticky top-0 z-10 px-6 py-3 bg-[#101725]">
              VMS
            </th>
            <th scope="col" className="sticky top-0 z-10 px-6 py-3 bg-[#101725]">
              Power
            </th>
            <th scope="col" className="sticky top-0 z-10 px-6 py-3 bg-[#101725]">
              Air Data
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-700 bg-[#101725]">
          {sortedMetaPackages.map((metaPackage, index) => {
            const autopilotPkg = metaPackage.packages.find(pkg => pkg.name === "RfArdupilot");
            const luaPkg = metaPackage.packages.find(pkg => pkg.name === "LuaScripts");
            const vmsPkg = metaPackage.packages.find(pkg => pkg.name === "VmsController");
            const powerPkg = metaPackage.packages.find(pkg => pkg.name === "PowerController");
            const airDataPkg = metaPackage.packages.find(pkg => pkg.name === "AirDataModule");

            const createdDate = new Date(metaPackage.createdAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric", 
              year: "numeric",
            });

            return (
              <tr key={`${metaPackage.version}-${index}`}>
                <td
                  className="px-4 py-2 sm:px-6 sm:py-4 lg:px-8 whitespace-nowrap text-lg font-semibold text-white cursor-pointer hover:text-rf-orange"
                  onClick={() => setPackagesDialogData({ show: true, metaPackage })}
                >
                  {metaPackage.version}
                  {currentMetaPackage && currentMetaPackage.version === metaPackage.version && (
                    <span
                      className={classNames(
                        releaseStatus.current,
                        "ml-2 inline-flex rounded-md whitespace-nowrap px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset"
                      )}
                    >
                      Current
                    </span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  <time dateTime={metaPackage.createdAt}>
                    {createdDate}
                  </time>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {autopilotPkg.version} ({autopilotPkg.commit_sha.slice(0, 8)})
                </td>
                {luaPkg ? (
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {luaPkg.version} ({luaPkg.commit_sha.slice(0, 8)})
                  </td>
                ) : (
                  <td></td>
                )}
                {vmsPkg ? (
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {vmsPkg.version} ({vmsPkg.commit_sha.slice(0, 8)})
                  </td>
                ) : (
                  <td></td>
                )}
                {powerPkg ? (
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {powerPkg.version} ({powerPkg.commit_sha.slice(0, 8)})
                  </td>
                ) : (
                  <td></td>
                )}
                {airDataPkg ? (
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {airDataPkg.version} ({airDataPkg.commit_sha.slice(0, 8)})
                  </td>
                ) : (
                  <td></td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>

      <MetaPackageDetails
        show={packagesDialogData.show}
        release={packagesDialogData.metaPackage}
        handleClose={() =>
          setPackagesDialogData({ ...packagesDialogData, show: false })
        }
      />
      <UploadFromLocal
        show={showUploadFromLocalDialog}
        handleClose={() => setShowUploadFromLocalDialog(false)}
      />
    </div>
  );
}
