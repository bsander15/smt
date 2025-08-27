import { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import { MagnifyingGlassIcon } from "@heroicons/react/20/solid";
import ParameterTable from "../parameters/ParameterTable.js";

export default function Parameters() {
  const { connected: aircraftConnected } = useSelector(
    (state) => state.aircraft
  );
  const { parametersOnboard } = useSelector((state) => state.parameters);

  const [localParameters, setLocalParameters] = useState(parametersOnboard);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    if (searchTerm === "") {
      const sortedParams = [...parametersOnboard].sort((a, b) =>
        a.name.localeCompare(b.name)
      );
      setLocalParameters(sortedParams);
    } else {
      const filteredParameters = parametersOnboard.filter((param) =>
        param.name.toLowerCase().includes(searchTerm.toLowerCase())
      );
      const sortedParams = filteredParameters.sort((a, b) =>
        a.name.localeCompare(b.name)
      );
      setLocalParameters(sortedParams);
    }
  }, [searchTerm, parametersOnboard]);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Header */}
      <div className="flex-shrink-0 sticky top-0 z-10 border-b border-gray-700">
        <div className="px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
          <h3 className="flex justify-between items-center text-lg leading-6 font-medium text-gray-100">
            <div>Onboard Parameters</div>
            <div className="relative w-1/4 bg-gray-800 p-2 rounded-lg focus-within:border focus-within:border-rf-orange">
              <MagnifyingGlassIcon
                className="pointer-events-none absolute inset-y-0 left-1 h-full w-5 text-gray-500"
                aria-hidden="true"
              />
              <input
                id="search-field"
                className="block h-full w-full border-0 bg-transparent py-0 pl-8 pr-0 text-white focus:outline-none sm:text-sm"
                placeholder="Search..."
                type="search"
                name="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </h3>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-auto">
        {!aircraftConnected ? (
          <div className="p-6 text-gray-300">No aircraft connected</div>
        ) : localParameters.length > 0 ? (
          <ParameterTable parameters={localParameters} />
        ) : (
          <div className="p-6 text-gray-300">No onboard parameters</div>
        )}
      </div>
    </div>
  );
}
