// ParameterDiff.js
import { useState, useEffect, Fragment } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { MagnifyingGlassIcon } from "@heroicons/react/24/solid";
import { getParameterDiff } from "../../../utils.js";

export default function ParameterDiff({
  show,
  handleClose,
  fileParameters,
  onboardParameters,
  uploadParameters,
}) {
  const [diff, setDiff] = useState([]);
  const [queriedDiff, setQueriedDiff] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    const diff = getParameterDiff(fileParameters, onboardParameters);
    const sortedDiff = diff.sort((a, b) =>
      a.param.name.localeCompare(b.param.name)
    );
    setDiff(sortedDiff);
  }, [onboardParameters, fileParameters]);

  useEffect(() => {
    if (searchTerm === "") {
      setQueriedDiff(diff);
    } else {
      const filteredParameters = diff.filter(({ param }) =>
        param.name.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setQueriedDiff(filteredParameters);
    }
  }, [searchTerm, diff]);

  useEffect(() => {
    setSearchTerm("");
  }, [show]);

  function handleUploadParameters() {
    uploadParameters();
    handleClose();
  }

  return (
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
              <Dialog.Panel className="relative w-full max-w-5xl transform overflow-hidden rounded-lg bg-gray-900 p-6 text-left align-middle shadow-xl transition-all">

                {/* Header */}
                <div className="flex justify-between items-center border-b border-gray-700 pb-4">
                  <h3 className="text-2xl font-semibold text-gray-100">
                    Parameter Differences
                  </h3>
                  <div className="relative">
                    <MagnifyingGlassIcon
                      className="absolute left-3 top-2.5 h-5 w-5 text-gray-500"
                      aria-hidden="true"
                    />
                    <input
                      id="search-field"
                      className="block w-full bg-gray-800 text-white rounded-md pl-10 pr-4 py-2 focus:outline-none focus:border focus:border-rf-orange"
                      placeholder="Search..."
                      type="search"
                      name="search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                </div>

                {/* Parameter Table - Only this portion scrolls */}
                <div className="mt-4 max-h-[50vh] overflow-auto">
                  <table className="min-w-full divide-y divide-gray-700">
                    <thead className="bg-gray-900 sticky top-0">
                      <tr>
                        <th
                          scope="col"
                          className="px-4 py-3 text-left font-semibold text-gray-200"
                        >
                          Parameter
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-3 text-left font-semibold text-gray-200"
                        >
                          File Parameters
                        </th>
                        <th
                          scope="col"
                          className="px-4 py-3 text-left font-semibold text-gray-200"
                        >
                          Onboard Parameters
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-gray-900 divide-y divide-gray-700">
                      {queriedDiff.length > 0 ? (
                        queriedDiff.map(({ param, type }, index) => (
                          <tr key={index}>
                            <td className="px-4 py-3 text-left whitespace-nowrap text-sm font-medium text-gray-200">
                              {param.name}
                            </td>
                            <td className="px-4 py-3 text-left whitespace-nowrap text-sm text-red-500">
                              {type === "notInFile"
                                ? ""
                                : param.fileValue ?? param.value}
                            </td>
                            <td className="px-4 py-3 text-left whitespace-nowrap text-sm text-green-500">
                              {type === "notOnboard"
                                ? ""
                                : param.onboardValue ?? param.value}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td
                            colSpan="3"
                            className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-300 text-center"
                          >
                            No parameter changes found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end mt-6 space-x-2">
                  <button
                    type="button"
                    className="inline-flex justify-center rounded-md bg-gray-700 px-4 py-2 text-sm font-medium text-white hover:bg-gray-600 focus:outline-none"
                    onClick={handleClose}
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    className="inline-flex justify-center rounded-md border border-rf-orange/40 bg-rf-orange/5 px-4 py-2 text-sm font-medium text-rf-orange hover:border-rf-orange/60 hover:bg-rf-orange/10 hover:text-rf-orange-hover focus:outline-none transition-all duration-200"
                    onClick={handleUploadParameters}
                  >
                    Upload
                  </button>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}
