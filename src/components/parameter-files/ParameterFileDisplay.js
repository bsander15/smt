import { useState, useEffect } from "react";
import { MagnifyingGlassIcon } from "@heroicons/react/20/solid";
import { useSelector, useDispatch } from "react-redux";
import { uploadParameters } from "../../services/parameters-thunks.js";
import ParameterTable from "../parameters/ParameterTable.js";
import { FaRegTrashCan, FaCodeMerge, FaCodeCompare } from "react-icons/fa6";
import { setFileEdits } from "../../reducers/parameters-reducer.js";
import MergeFileChanges from "../parameters/dialogs/MergeFileChanges.js";
import ParameterDiff from "../parameters/dialogs/ParameterDiff.js";

export default function ParameterFileDisplay({ fileId }) {
  const {
    type: aircraftType,
    config: aircraftConfig,
    sn: aircraftSn,
    connected: aircraftConnected,
  } = useSelector((state) => state.aircraft);
  const { files, fileEdits, parametersOnboard } = useSelector(
    (state) => state.parameters
  );
  const dispatch = useDispatch();

  const [filepathComponents, setFilepathComponents] = useState([]);
  const [fileParameters, setFileParameters] = useState([]);
  const [queriedParameters, setQueriedParameters] = useState([]);
  const [showMergeFileChangesDialog, setShowMergeFileChangesDialog] =
    useState(false);
  const [showDiffParametersDialog, setShowDiffParametersDialog] =
    useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  function findPathById(structure, id, pathComponents = []) {
    for (const item of structure) {
      if (item.id === id) {
        return [...pathComponents, item.label];
      }
      if (item.children) {
        const foundPath = findPathById(item.children, id, [
          ...pathComponents,
          item.label,
        ]);
        if (foundPath) {
          return foundPath;
        }
      }
    }
    return null;
  }

  useEffect(() => {
    if (fileId) {
      const filePathComponents = findPathById(files, fileId);
      window.electronAPI
        .getParametersFromFile(aircraftType, aircraftConfig, filePathComponents)
        .then((parameters) => {
          parameters = handleParameters(parameters);
          setFilepathComponents(filePathComponents);
          setFileParameters(parameters);
        })
        .catch((error) => {
          window.electronAPI.logError(error.stack);
        });
    }
    setSearchTerm("");
  }, [fileId, files]);

  useEffect(() => {
    const processedParameters = handleParameters(fileParameters);
    setFileParameters(processedParameters);
  }, [fileEdits]);

  useEffect(() => {
    if (searchTerm === "") {
      setQueriedParameters(fileParameters);
    } else {
      const filteredParameters = fileParameters.filter((param) =>
        param.name.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setQueriedParameters(filteredParameters);
    }
  }, [searchTerm, fileParameters]);

  function handleParameters(parameters) {
    return parameters.map((param) => ({
      ...param,
      value: fileEdits[fileId]?.[param.name] || param.fileValue || param.value,
      fileValue: param.fileValue || param.value,
      isEdited: Boolean(fileEdits[fileId]?.[param.name]),
    }));
  }

  function handleUploadParameters() {
    const fileName = filepathComponents[filepathComponents.length - 1];
    const commitMessage = `Uploaded ${fileName} parameters`;
    dispatch(
      uploadParameters({
        commitMessage,
        aircraftType,
        aircraftConfig,
        aircraftSn,
        parameters: queriedParameters,
      })
    );
  }

  function handleDiscardChanges() {
    const { [fileId]: _, ...rest } = fileEdits;
    dispatch(setFileEdits(rest));
  }

  return (
    <>
      <div className="flex flex-col flex-grow border-l border-white/5 h-full">
        {fileId && (
          <header className="flex items-center justify-between sticky top-0 z-10 border-b border-white/5 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
            <h3 className="flex text-xl font-semibold text-white">
              <div className="mr-2">
                {filepathComponents[filepathComponents.length - 1]}
              </div>
              <div>
                {fileEdits[fileId] && (
                  <span className="inline-flex items-center rounded-md bg-red-600/10 px-2 py-1 text-xs font-medium text-red-400 ring-1 ring-inset ring-red-400/20">
                    Edited
                  </span>
                )}
              </div>
            </h3>
            <div className="flex gap-x-4">
              <div className="relative w-full bg-gray-800 p-2 rounded-lg shadow focus-within:border focus-within:border-rf-orange">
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
              {fileEdits[fileId] ? (
                <div className="flex gap-x-4">
                  <button
                    type="button"
                    className="inline-flex items-center gap-x-2 rounded-md border border-rf-orange/40 bg-rf-orange/5 px-3.5 py-2 text-sm font-semibold text-rf-orange shadow-sm hover:border-rf-orange/60 hover:bg-rf-orange/10 hover:text-rf-orange-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rf-orange whitespace-nowrap transition-all duration-200"
                    onClick={handleDiscardChanges}
                  >
                    <FaRegTrashCan
                      className="-ml-0.5 h-5 w-5"
                      aria-hidden="true"
                    />
                    Discard
                  </button>
                  <button
                    type="button"
                    className="inline-flex items-center gap-x-2 rounded-md border border-rf-orange/40 bg-rf-orange/5 px-3.5 py-2.5 text-sm font-semibold text-rf-orange shadow-sm hover:border-rf-orange/60 hover:bg-rf-orange/10 hover:text-rf-orange-hover focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                    onClick={() => setShowMergeFileChangesDialog(true)}
                  >
                    <FaCodeMerge
                      className="-ml-0.5 h-5 w-5"
                      aria-hidden="true"
                    />
                    Merge
                  </button>
                </div>
              ) : (
                aircraftConnected && (
                  <button
                    type="button"
                    className="inline-flex items-center gap-x-2 rounded-md border border-rf-orange/40 bg-rf-orange/5 px-3.5 py-2.5 text-sm text-nowrap font-semibold text-rf-orange shadow-sm hover:border-rf-orange/60 hover:bg-rf-orange/10 hover:text-rf-orange-hover focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                    onClick={() => setShowDiffParametersDialog(true)}
                    disabled={!aircraftConnected}
                  >
                    <FaCodeCompare
                      className="-ml-0.5 h-5 w-5"
                      aria-hidden="true"
                    />
                    Compare
                  </button>
                )
              )}
            </div>
          </header>
        )}
        {!fileId ? (
          <h3 className="flex text-gray-300 justify-center items-center h-full">
            Select file to display parameters
          </h3>
        ) : (
          <div className="flex-grow overflow-y-auto  ">
            {queriedParameters.length === 0 ? (
              <h3 className="flex justify-center items-center text-gray-200">
                No matching parameters
              </h3>
            ) : (
              <ParameterTable parameters={queriedParameters} fileId={fileId} />
            )}
          </div>
        )}
      </div>
      <MergeFileChanges
        show={showMergeFileChangesDialog}
        handleClose={() => setShowMergeFileChangesDialog(false)}
        fileId={fileId}
        filepathComponents={filepathComponents}
        parameters={fileParameters}
      />
      <ParameterDiff
        show={showDiffParametersDialog}
        handleClose={() => setShowDiffParametersDialog(false)}
        onboardParameters={parametersOnboard}
        fileParameters={fileParameters}
        uploadParameters={handleUploadParameters}
      />
    </>
  );
}
