import { Fragment, useEffect, useState } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { useSelector } from "react-redux";
import { CircularProgressStatus } from "./CircularProgressStatus.js";
import { quantum } from "ldrs";
quantum.register();

export default function UploadingDialog() {
  // Determine if something is uploading from Redux state
  const { uploadingAutopilotFirmware, uploadingLuaScripts } = useSelector(
    (state) => state.autopilot
  );
  const { uploading: uploadingCommonAvionicsFirmware } = useSelector(
    (state) => state.commonAvionics
  );

  const isUploading =
    uploadingAutopilotFirmware ||
    uploadingLuaScripts ||
    uploadingCommonAvionicsFirmware;

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState(null);

  useEffect(() => {
    const listener = (_, { title, message, progress }) => {
      setTitle(title || "Uploading...");
      setMessage(message || "");
      setProgress(typeof progress === "number" ? progress : null);
    };

    window.electronAPI.onUploadProgress(listener);

    return () => {
      window.electronAPI.offUploadProgress(listener);
    };
    
  }, []);

  useEffect(() => {
    if (!isUploading) {
      setTitle("");
      setMessage("");
      setProgress(null);
    }
  }, [isUploading]);

  const showDeterminateProgress = progress !== null && progress < 100;
  const showCompletedProgress = progress !== null && progress >= 100;
  const showSpinner = progress === null;

  return (
    <Transition appear show={isUploading} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={() => {}}>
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
              <Dialog.Panel className="relative w-full max-w-sm transform overflow-hidden rounded-lg bg-gray-900 p-6 text-center align-middle shadow-xl transition-all">
                {/* Icon */}
                <div className="mx-auto flex h-12 w-12 items-center justify-center">
                  {showDeterminateProgress || showCompletedProgress ? (
                    <CircularProgressStatus
                      variant="determinate"
                      value={Math.min(progress, 100)} // cap at 100
                      size={70}
                      thickness={5}
                      style={{ color: "#ff4f00" }}
                    />
                  ) : (
                    showSpinner && (
                      <l-quantum size="70" speed="2.5" color="#ff4f00" />
                    )
                  )}
                </div>

                {/* Title and Message */}
                <div className="mt-4">
                  <Dialog.Title
                    as="h3"
                    className="text-lg font-semibold leading-6 text-white"
                  >
                    {title || "Uploading..."}
                  </Dialog.Title>
                  {message && (
                    <div className="mt-2 text-sm text-gray-300">
                      <p>{message}</p>
                    </div>
                  )}
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}
