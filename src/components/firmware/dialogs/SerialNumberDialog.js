import { Fragment, useState, useEffect } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import CustomTooltip from "../../CustomTooltip.js";

export default function SerialNumberDialog({
  open,
  onClose,
  onConfirm,
  serializerData = [],
  serializerLoading = false,
  serializerError = null,
  /* board-type dropdown --------------------------------------- */
  boardTypes = [],
  showBoardTypeSelect = false,
  initialBoardType = boardTypes[0] || "",
}) {
  /* local selection state */
  const [serialData, setSerialData] = useState({});
  const [boardType, setBoardType] = useState(initialBoardType);

  /* reset every time the dialog is reopened */
  useEffect(() => {
    if (!open) {
      setSerialData({});
      setBoardType(initialBoardType);
    }
  }, [open, initialBoardType]);

  const confirmDisabled =
    !serialData.serial_number || (showBoardTypeSelect && !boardType);

  const handleConfirm = () => {
    onConfirm({ serialData, boardType });
    onClose(); // parent may still clean-up more state
  };

  return (
    <Transition appear show={open} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        {/* backdrop */}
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

        {/* panel */}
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
                {/* title */}
                <Dialog.Title className="flex text-xl font-semibold text-gray-100">
                  Serializer Data
                  {serializerError && (
                    <span className="text-red-500 text-sm ml-2">
                      <CustomTooltip title={serializerError}>
                        <ExclamationTriangleIcon
                          className="h-6 w-6 mt-1 text-red-600 hover:cursor-pointer"
                        />
                      </CustomTooltip>
                    </span>
                  )}
                </Dialog.Title>

                {/* serial number dropdown */}
                <div className="mt-4">
                  {serializerLoading ? (
                    <div className="text-gray-300">Loading serial numbers…</div>
                  ) : (
                    <select
                      className="w-full bg-gray-800 text-white p-2 rounded-md focus:outline-none focus:border focus:border-rf-orange"
                      value={
                        Object.keys(serialData).length
                          ? JSON.stringify(serialData)
                          : ""
                      }
                      onChange={(e) => {
                        const v = e.target.value;
                        setSerialData(v ? JSON.parse(v) : {});
                      }}
                    >
                      <option value="">Select a Serial Number</option>
                      {serializerData.map((d, idx) => (
                        <option key={idx} value={JSON.stringify(d)}>
                          {d.serial_number}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* board-type dropdown (optional) */}
                {showBoardTypeSelect && (
                  <div className="mt-4">
                    <select
                      className="w-full bg-gray-800 text-white p-2 rounded-md focus:outline-none focus:border focus:border-rf-orange"
                      value={boardType}
                      onChange={(e) => setBoardType(e.target.value)}
                    >
                      {boardTypes.map((b, i) => (
                        <option key={i} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* footer buttons */}
                <div className="mt-6 flex justify-end">
                  <button
                    className="mr-2 rounded-md bg-gray-700 px-4 py-2 text-sm font-medium text-white hover:bg-gray-600"
                    onClick={onClose}
                  >
                    Cancel
                  </button>
                  <button
                    className="rounded-md bg-rf-orange px-4 py-2 text-sm font-medium text-white hover:bg-rf-orange-hover disabled:opacity-50"
                    onClick={handleConfirm}
                    disabled={confirmDisabled}
                  >
                    Confirm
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