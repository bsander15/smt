import React, { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import PackageDetails from "./dialogs/PackageDetails.js";
import { grid } from "ldrs";
grid.register();

const releaseStatus = {
  current: "text-rf-orange bg-rf-orange/10 ring-rf-orange/30",
};

function classNames(...classes) {
  return classes.filter(Boolean).join(" ");
}

export default function Packages({ pkgType }) {
  const { detectedModules } = useSelector((state) => state.aircraft);
  const { firmwareHash, luaScriptsCommitSha } = useSelector(
    (state) => state.autopilot
  );
  const { packages, loading } = useSelector((state) => state.packages);
  const [selectedPackage, setSelectedPackage] = useState({});
  const [showPackageDetails, setShowPackageDetails] = useState(false);
  const [onboardPackage, setOnboardPackage] = useState(null);


  useEffect(() => {
    for (const pkg of packages[pkgType] || []) {
      const detectedModulesHashes = detectedModules.map((module) => module.hash);
      if (
        pkg.commit_sha?.startsWith(firmwareHash) ||
        pkg.commit_sha?.startsWith(luaScriptsCommitSha) ||
        detectedModulesHashes.includes(pkg.commit_sha)
      ) {
        setOnboardPackage(pkg.number);
        break;
      }
    }
  }, [packages, pkgType, firmwareHash, luaScriptsCommitSha]);

  const handleClick = (pkg) => {
    setSelectedPackage(pkg);
    setShowPackageDetails(true);
  }

  const handleClosePackageDetails = () => {
    console.log("handleClosePackageDetails");
    setShowPackageDetails(false);
  }

  if (loading)
    return (
      <div className="flex justify-center items-center h-full">
        <l-grid size="60" speed="1.5" color="#ff4f00"></l-grid>
      </div>
    );

  if (!packages[pkgType]?.length)
    return (
      <div className="flex justify-center items-center h-full">
        <p className="text-gray-500">No packages found.</p>
      </div>
    );

  return (
    <div className="h-full overflow-y-auto">
      <table className="min-w-full divide-y divide-white/5">
        <thead className="sticky bg-[#101725] top-0 z-10">
          <tr>
            <th
              scope="col"
              className="px-4 py-2 sm:px-6 sm:py-4 lg:px-8 text-left text-sm font-semibold text-white"
            >
              Version
            </th>
            <th
              scope="col"
              className="px-3 py-2 text-left text-sm font-semibold text-white"
            >
              Date
            </th>
            <th
              scope="col"
              className="px-3 py-2 text-left text-sm font-semibold text-white"
            >
              Commit SHA
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-700">
          {packages[pkgType]?.map((pkg) => (
            <tr key={pkg.id}>
              <td
                className="px-4 py-2 sm:px-6 sm:py-4 lg:px-8 whitespace-nowrap text-lg font-semibold text-white cursor-pointer hover:text-rf-orange"
                onClick={() => handleClick({ ...pkg, type: pkgType })}
              >
                {pkg.number}
                {pkg.number === onboardPackage && (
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
                <time dateTime={pkg.createdDateTime}>{pkg.createdDate}</time>
              </td>
              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                {pkg.commit_sha?.slice(0, 8)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <PackageDetails
        show={showPackageDetails}
        pkg={selectedPackage}
        onBoardPackage={onboardPackage}
        handleClose={handleClosePackageDetails}
      />
    </div>
  );
}
