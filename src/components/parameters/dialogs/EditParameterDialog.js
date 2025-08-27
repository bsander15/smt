// EditParameterDialog.js
import { useState, useEffect, Fragment } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { useSelector, useDispatch } from "react-redux";
import { setFileEdits } from "../../../reducers/parameters-reducer.js";
import { uploadParameters } from "../../../services/parameters-thunks.js";
import { XMarkIcon } from "@heroicons/react/24/outline";

export default function EditParameterDialog({
  fileId,
  parameter,
  parameterMetadata,
  show,
  handleClose,
}) {
  const { fileEdits } = useSelector((state) => state.parameters);
  const dispatch = useDispatch();

  const [value, setValue] = useState("");
  const [author, setAuthor] = useState("");
  const [commitMessage, setCommitMessage] = useState("");

  useEffect(() => {
    if (parameter) {
      setValue(`${parameter.value}`);
    }
  }, [parameter, parameterMetadata]);

  const handleRangeChange = (e) => {
    setValue(e.target.value);
  };

  const handleDiscreteChange = (e) => {
    setValue(e.target.value);
  };

  const handleBitmaskChange = (bitPosition) => {
    const newValue = value ^ (1 << bitPosition);
    setValue(newValue.toString());
  };

  const saveParameter = () => {
    if (fileId) {
      dispatch(
        setFileEdits({
          ...fileEdits,
          [fileId]: { ...fileEdits[fileId], [parameter.name]: value },
        })
      );
    } else {
      const commitMessageAndAuthor = `${commitMessage}\n\nAuthor: ${author}`;
      dispatch(
        uploadParameters({
          commitMessage: commitMessageAndAuthor,
          parameters: [{ ...parameter, value: value }],
        })
      );
      setCommitMessage("");
    }
    handleClose();
  };

  const handleReset = () => {
    if (fileId) {
      const updatedFileEdits = { ...fileEdits[fileId] };
      delete updatedFileEdits[parameter.name];
      dispatch(
        setFileEdits({
          ...fileEdits,
          [fileId]: updatedFileEdits,
        })
      );
    }
    setValue(parameter.fileValue);
    handleClose();
  };

  if (!parameter || !parameterMetadata) {
    return null;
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
              <Dialog.Panel className="relative w-full max-w-lg transform overflow-hidden rounded-lg bg-gray-900 p-6 text-left align-middle shadow-xl transition-all">
                <button
                  type="button"
                  className="absolute top-4 right-4 text-gray-400 hover:text-white focus:outline-none"
                  onClick={handleClose}
                >
                  <span className="sr-only">Close</span>
                  <XMarkIcon className="h-6 w-6" aria-hidden="true" />
                </button>

                {/* Dialog Header */}
                <div className="flex items-center pb-4 border-b border-gray-700">
                  <h3 className="text-2xl font-semibold leading-6 text-white mr-4">
                    {parameter.name}
                  </h3>
                  {parameter.isEdited && (
                    <button
                      className="text-sm font-medium text-rf-orange hover:cursor-pointer hover:text-rf-orange-hover"
                      onClick={handleReset}
                    >
                      Reset
                    </button>
                  )}
                </div>

                {/* Dialog Content */}
                <div className="mt-4">
                  {parameterMetadata.valueType === "range" && (
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="text-sm text-gray-400">
                          Min: {parameterMetadata.range.min}
                        </div>
                        <div className="text-sm text-gray-400">
                          Max: {parameterMetadata.range.max}
                        </div>
                      </div>
                      <input
                        type="number"
                        value={value}
                        onChange={handleRangeChange}
                        className="block w-full px-3 py-2 mt-2 text-white bg-gray-800 border border-gray-600 rounded-md focus:outline-none focus:border focus:border-rf-orange"
                      />
                    </div>
                  )}
                  {parameterMetadata.valueType === "discrete" && (
                    <div className="mt-4">
                      <div className="space-y-2">
                        {parameterMetadata.values.map((val, index) => (
                          <div key={index} className="flex items-center">
                            <input
                              type="radio"
                              id={`value-${index}`}
                              name="discrete-value"
                              value={val.value}
                              checked={value === val.value}
                              onChange={handleDiscreteChange}
                              className="w-4 h-4 text-rf-orange border-gray-300 focus:ring-rf-orange"
                            />
                            <label
                              htmlFor={`value-${index}`}
                              className="block ml-3 text-sm font-medium text-gray-300"
                            >
                              {val.description}
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {parameterMetadata.valueType === "bitmask" && (
                    <div className="mt-4">
                      <div className="space-y-2">
                        {parameterMetadata.bitmask.map(
                          ({ bitPosition, description }, index) => (
                            <div key={index} className="flex items-center">
                              <input
                                type="checkbox"
                                id={`bitmask-${index}`}
                                checked={(value & (1 << bitPosition)) !== 0}
                                onChange={() =>
                                  handleBitmaskChange(bitPosition)
                                }
                                className="w-4 h-4 text-rf-orange border-gray-300 rounded focus:ring-rf-orange"
                              />
                              <label
                                htmlFor={`bitmask-${index}`}
                                className="block ml-3 text-sm font-medium text-gray-300"
                              >
                                {description}
                              </label>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  )}
                  {(!parameterMetadata || !parameterMetadata.valueType) && (
                    <div className="mt-4">
                      <input
                        type="text"
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        className="block w-full px-3 py-2 mt-1 text-white bg-gray-800 border border-gray-600 rounded-md focus:outline-none focus:border focus:border-rf-orange"
                      />
                    </div>
                  )}
                  {!fileId && (
                    <div className="mt-6 space-y-4">
                      <div>
                        <label
                          htmlFor="author"
                          className="block text-sm font-medium text-gray-300"
                        >
                          Author
                        </label>
                        <input
                          id="author"
                          value={author}
                          onChange={(e) => setAuthor(e.target.value)}
                          className="block w-full px-3 py-2 mt-1 text-white bg-gray-800 border border-gray-600 rounded-md focus:outline-none focus:border focus:border-rf-orange"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="commitMessage"
                          className="block text-sm font-medium text-gray-300"
                        >
                          Commit Message
                        </label>
                        <textarea
                          id="commitMessage"
                          value={commitMessage}
                          onChange={(e) => setCommitMessage(e.target.value)}
                          className="block w-full px-3 py-2 mt-1 text-white bg-gray-800 border border-gray-600 rounded-md focus:outline-none focus:border focus:border-rf-orange"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="mt-6 flex justify-end space-x-2">
                  <button
                    type="button"
                    className="inline-flex justify-center rounded-md border border-gray-600 bg-gray-700 px-4 py-2 text-sm font-medium text-white hover:bg-gray-600 focus:outline-none"
                    onClick={() => {
                      setCommitMessage("");
                      handleClose();
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="inline-flex justify-center rounded-md border border-rf-orange/40 bg-rf-orange/5 px-4 py-2 text-sm font-medium text-rf-orange hover:border-rf-orange/60 hover:bg-rf-orange/10 hover:text-rf-orange-hover focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                    onClick={saveParameter}
                    disabled={
                      value === "" ||
                      value === parameter.value ||
                      (parameterMetadata.valueType === "range" &&
                        (value < parameterMetadata.range?.min ||
                          value > parameterMetadata.range?.max)) ||
                      (fileId ? false : !commitMessage || !author)
                    }
                  >
                    Save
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
