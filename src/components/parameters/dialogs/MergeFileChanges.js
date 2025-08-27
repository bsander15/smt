// MergeFileChanges.js
import { useState, useEffect, Fragment } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { useSelector, useDispatch } from "react-redux";
import { createParameterMergeRequest } from "../../../services/parameters-thunks.js";

export default function MergeFileChanges({
  show,
  handleClose,
  fileId,
  filepathComponents,
  parameters,
}) {
  const fileEdits = useSelector((state) => state.parameters.fileEdits[fileId]);
  const dispatch = useDispatch();

  const [author, setAuthor] = useState("");
  const [description, setDescription] = useState("");
  const [localEdits, setLocalEdits] = useState([]);

  useEffect(() => {
    if (fileEdits) {
      const edits = Object.keys(fileEdits).map((paramName) => ({
        paramName,
        newValue: fileEdits[paramName],
        oldValue:
          parameters.find((param) => param.name === paramName)?.fileValue ||
          "N/A",
      }));
      setLocalEdits(edits);
    } else {
      setDescription("");
      setLocalEdits([]);
    }
  }, [fileEdits, parameters]);

  const handleCreate = () => {
    dispatch(
      createParameterMergeRequest({
        fileId,
        filepathComponents,
        description,
        author,
        parameters,
      })
    );
    handleClose();
  };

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
                {/* Header */}
                <div className="border-b border-gray-700 pb-4">
                  <h3 className="text-2xl font-semibold text-gray-100">
                    Create Merge Request
                  </h3>
                  <p className="text-sm text-gray-500 mt-1">
                    File: {filepathComponents[filepathComponents.length - 1]}
                  </p>
                </div>

                {/* Content */}
                <div className="mt-4">
                  <div className="mb-4">
                    <label
                      htmlFor="author"
                      className="block text-sm font-medium text-gray-300"
                    >
                      Author
                    </label>
                    <input
                      id="author"
                      className="mt-1 p-2 block w-full rounded-md bg-gray-800 border border-gray-600 text-white focus:outline-none focus:border-rf-orange"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                    />
                  </div>
                  <div className="mb-4">
                    <label
                      htmlFor="description"
                      className="block text-sm font-medium text-gray-300"
                    >
                      Merge Description
                    </label>
                    <textarea
                      id="description"
                      className="mt-1 p-2 block w-full rounded-md bg-gray-800 border border-gray-600 text-white focus:outline-none focus:border-rf-orange"
                      rows="3"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>
                  {localEdits.length > 0 ? (
                    <ul className="divide-y divide-gray-700">
                      {localEdits.map((edit, index) => (
                        <li key={index} className="py-4">
                          <div className="flex justify-between text-sm font-semibold text-gray-300">
                            <span>{edit.paramName}</span>
                            <div className="flex space-x-4">
                              <span className="text-red-500">
                                {edit.oldValue}
                              </span>
                              <span className="text-green-500">
                                {edit.newValue}
                              </span>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm font-semibold text-gray-300">
                      No parameter changes to commit.
                    </p>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="mt-6 flex justify-end space-x-2">
                  <button
                    type="button"
                    className="inline-flex justify-center rounded-md bg-gray-700 px-4 py-2 text-sm font-medium text-white hover:bg-gray-600 focus:outline-none"
                    onClick={handleClose}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="inline-flex justify-center rounded-md bg-rf-orange px-4 py-2 text-sm font-medium text-white hover:bg-rf-orange-hover focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                    onClick={handleCreate}
                    disabled={!description || !author}
                  >
                    Create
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
