// ParametersOutOfSync.js
import { useState, useEffect, Fragment } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { useSelector, useDispatch } from "react-redux";
import { MagnifyingGlassIcon } from "@heroicons/react/20/solid";
import { XMarkIcon } from "@heroicons/react/24/outline";
import {
  getAircraftModuleNames,
  getParameterDiff,
  isAircraftMetadataSet,
} from "../../../utils.js";
import { setOutOfSync } from "../../../reducers/parameters-reducer.js";
import {
  createParameterMergeRequest,
  uploadParameters,
} from "../../../services/parameters-thunks.js";
import { GrUploadOption } from "react-icons/gr";
import { FaFilePen } from "react-icons/fa6";

export default function ParametersOutOfSync({ show, onClose }) {
  const { userDefinedModules: aircraftModules } = useSelector(
    (state) => state.aircraft
  );
  const { parametersOnboard, configParameters, configFilename } = useSelector(
    (state) => state.parameters
  );
  const dispatch = useDispatch();

  const [moduleNames, setModuleNames] = useState([]);
  const [diff, setDiff] = useState([]);
  const [queriedParams, setQueriedParams] = useState([]);
  const [selectedParameters, setSelectedParameters] = useState({});
  const [noParamsSelected, setNoParamsSelected] = useState(false);
  const [paramsToUpdate, setParamsToUpdate] = useState([]);
  const [paramsToUpload, setParamsToUpload] = useState([]);
  const [selectAll, setSelectAll] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [actionType, setActionType] = useState(null); // 'upload' or 'update'
  const [author, setAuthor] = useState("");
  const [notes, setNotes] = useState("");
  const [showAuthorNotesDialog, setShowAuthorNotesDialog] = useState(false);

  useEffect(() => {
    if (diff.length > 0) {
      dispatch(setOutOfSync(true));
    } else {
      dispatch(setOutOfSync(false));
    }
  }, [diff]);

  useEffect(() => {
    if (isAircraftMetadataSet([aircraftModules])) {
      if (aircraftModules === "0") {
        setModuleNames([]);
      } else {
        const names = getAircraftModuleNames(aircraftModules);
        setModuleNames(names);
      }
    }
  }, [aircraftModules]);

  useEffect(() => {
    if (configParameters.length > 0 && parametersOnboard.length > 0) {
      const diff = getParameterDiff(configParameters, parametersOnboard);
      const sortedDiff = diff.sort((a, b) =>
        a.param.name.localeCompare(b.param.name)
      );

      setDiff(sortedDiff);

      // Initialize selected parameters for diff
      const initialSelected = {};
      sortedDiff.forEach(({ param }) => {
        initialSelected[param.name] = true;
      });
      setSelectedParameters(initialSelected);
    } else {
      setDiff([]);
      setSelectedParameters({});
    }
  }, [configParameters, parametersOnboard]);

  useEffect(() => {
    if (searchTerm === "") {
      setQueriedParams(diff);
    } else {
      const filteredParameters = diff.filter(({ param }) =>
        param.name.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setQueriedParams(filteredParameters);
    }
  }, [searchTerm, diff]);

  useEffect(() => {
    const values = Object.values(selectedParameters);
    const allSelected = values.every(Boolean);
    const noneSelected = values.every((value) => !value);
    setParamsToUpdate(
      diff.filter(({ param }) => selectedParameters[param.name])
    );
    setParamsToUpload(
      configParameters.filter((param) => selectedParameters[param.name])
    );

    if (noneSelected) {
      setSelectAll(false);
      setNoParamsSelected(true);
    } else {
      setNoParamsSelected(false);
    }

    if (allSelected) {
      setSelectAll(true);
    }
  }, [diff, configParameters, selectedParameters]);

  function handleClose() {
    setActionType(null);
    setAuthor("");
    setNotes("");
    setSearchTerm("");
    setShowAuthorNotesDialog(false);
    onClose();
  }

  function handleAction(type) {
    setActionType(type); // 'upload' or 'update'
    setShowAuthorNotesDialog(true);
  }

  function handleContinue() {
    if (actionType === "update") {
      const paramsToMerge = [...configParameters];
      paramsToUpdate.forEach(({ param, type }) => {
        const index = paramsToMerge.findIndex(
          (configParam) => configParam.name === param.name
        );
        if (index !== -1) {
          if (type === "notOnboard") {
            paramsToMerge[index] = {
              ...paramsToMerge[index],
              ignore: true,
            };
          } else if (type === "mismatch") {
            paramsToMerge[index] = {
              ...paramsToMerge[index],
              value: param.onboardValue,
            };
          }
        } else {
          if (type === "notInFile") paramsToMerge.push(param);
        }
      });
      dispatch(
        createParameterMergeRequest({
          filepathComponents: [configFilename],
          description: notes,
          author: author,
          parameters: paramsToMerge,
        })
      );
    } else if (actionType === "upload") {
      dispatch(
        uploadParameters({
          commitMessage: notes,
          parameters: paramsToUpload,
        })
      );
    }
    handleClose();
  }

  function handleCancel() {
    setActionType(null);
    setAuthor("");
    setNotes("");
    setShowAuthorNotesDialog(false);
  }

  function handleCheckboxChange(paramName) {
    setSelectedParameters((prevSelected) => ({
      ...prevSelected,
      [paramName]: !prevSelected[paramName],
    }));
  }

  function handleSelectAllChange() {
    const newSelectAll = !selectAll;
    setSelectAll(newSelectAll);
    const newSelectedParameters = {};
    diff.forEach(({ param }) => {
      newSelectedParameters[param.name] = newSelectAll;
    });
    setSelectedParameters(newSelectedParameters);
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
              <Dialog.Panel className="relative w-full max-w-6xl transform rounded-lg bg-gray-900 p-6 text-left align-middle shadow-xl transition-all">
                {/* Header */}
                <div className="flex justify-between items-center border-b border-gray-700 pb-4">
                  <div>
                    <h3 className="text-2xl font-semibold text-gray-100">
                      Parameters Out of Sync
                    </h3>
                    {moduleNames.length > 0 && (
                      <p className="text-sm text-gray-400 mt-1">
                        Current Configuration: {moduleNames.join(", ")}
                      </p>
                    )}
                  </div>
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

                {/* Now we only scroll the table area  */}
                <div className="mt-4 max-h-[50vh] overflow-auto">
                  <table className="min-w-full divide-y divide-gray-700">
                    <thead className="bg-gray-900 sticky top-0">
                      <tr>
                        <th className="px-4 py-3 text-left font-semibold text-gray-200">
                          <input
                            type="checkbox"
                            checked={selectAll}
                            onChange={handleSelectAllChange}
                            className="form-checkbox text-rf-orange bg-gray-800 rounded focus:ring-rf-orange"
                          />
                        </th>
                        <th className="px-4 py-3 text-left font-semibold text-gray-200">
                          Parameter
                        </th>
                        <th className="px-4 py-3 text-left font-semibold text-gray-200">
                          Config File
                        </th>
                        <th className="px-4 py-3 text-left font-semibold text-gray-200">
                          Onboard
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-gray-900 divide-y divide-gray-700">
                      {queriedParams.length > 0 ? (
                        queriedParams.map(({ param, type }, index) => (
                          <tr key={index}>
                            <td className="px-4 py-3 text-left whitespace-nowrap text-sm font-medium text-gray-200">
                              <input
                                type="checkbox"
                                checked={selectedParameters[param.name]}
                                onChange={() => handleCheckboxChange(param.name)}
                                className="form-checkbox text-rf-orange bg-gray-800 rounded focus:ring-rf-orange"
                              />
                            </td>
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
                            colSpan="4"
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
                <div className="flex justify-end mt-6 space-x-4">
                  <button
                    type="button"
                    className="inline-flex items-center gap-x-2 rounded-md border border-rf-orange/40 bg-rf-orange/5 px-4 py-2 text-sm font-semibold text-rf-orange hover:border-rf-orange/60 hover:bg-rf-orange/10 hover:text-rf-orange-hover focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                    onClick={() => handleAction("update")}
                    disabled={noParamsSelected || paramsToUpdate.length === 0}
                  >
                    <FaFilePen className="h-5 w-5" />
                    Update
                  </button>
                  <button
                    type="button"
                    className="inline-flex items-center gap-x-2 rounded-md border border-rf-orange/40 bg-rf-orange/5 px-4 py-2 text-sm font-semibold text-rf-orange hover:border-rf-orange/60 hover:bg-rf-orange/10 hover:text-rf-orange-hover focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                    onClick={() => handleAction("upload")}
                    disabled={noParamsSelected || paramsToUpload.length === 0}
                  >
                    <GrUploadOption className="h-5 w-5" />
                    Upload
                  </button>
                </div>

                {/* Author and Notes Dialog */}
                <Transition appear show={showAuthorNotesDialog} as={Fragment}>
                  <Dialog
                    as="div"
                    className="relative z-50"
                    onClose={handleCancel}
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
                          <Dialog.Panel className="relative w-full max-w-md transform overflow-hidden rounded-lg bg-gray-900 p-6 text-left align-middle shadow-xl transition-all">
                            {/* Close button */}
                            <button
                              type="button"
                              className="absolute top-4 right-4 text-gray-400 hover:text-white focus:outline-none"
                              onClick={handleCancel}
                            >
                              <span className="sr-only">Close</span>
                              <XMarkIcon
                                className="h-6 w-6"
                                aria-hidden="true"
                              />
                            </button>

                            <Dialog.Title className="text-xl font-semibold text-gray-100">
                              {actionType === "upload"
                                ? "Upload to Aircraft"
                                : "Update Config File"}
                            </Dialog.Title>
                            <div className="mt-4">
                              <label
                                htmlFor="author"
                                className="block text-sm font-medium text-gray-300 mb-1"
                              >
                                Author
                              </label>
                              <input
                                id="author"
                                className="block w-full bg-gray-800 text-white rounded-md px-3 py-2 focus:outline-none focus:border focus:border-rf-orange"
                                value={author}
                                onChange={(e) => setAuthor(e.target.value)}
                              />
                            </div>
                            <div className="mt-4">
                              <label
                                htmlFor="notes"
                                className="block text-sm font-medium text-gray-300 mb-1"
                              >
                                Notes
                              </label>
                              <textarea
                                id="notes"
                                className="block w-full bg-gray-800 text-white rounded-md px-3 py-2 focus:outline-none focus:border focus:border-rf-orange"
                                rows="4"
                                maxLength="1048576"
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                              />
                            </div>
                            <div className="mt-6 flex justify-end space-x-2">
                              <button
                                type="button"
                                className="inline-flex justify-center rounded-md bg-gray-700 px-4 py-2 text-sm font-medium text-white hover:bg-gray-600 focus:outline-none"
                                onClick={handleCancel}
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                className="inline-flex justify-center rounded-md border border-rf-orange/40 bg-rf-orange/5 px-4 py-2 text-sm font-medium text-rf-orange hover:border-rf-orange/60 hover:bg-rf-orange/10 hover:text-rf-orange-hover focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                                disabled={!notes || !author || noParamsSelected}
                                onClick={handleContinue}
                              >
                                Continue
                              </button>
                            </div>
                          </Dialog.Panel>
                        </Transition.Child>
                      </div>
                    </div>
                  </Dialog>
                </Transition>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}
