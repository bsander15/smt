// UploadingParametersDialog.js
import { Fragment, useEffect, useState } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { useSelector } from "react-redux";
import { CircularProgressStatus } from "../../CircularProgressStatus.js";
import { helix, grid, quantum, newtonsCradle } from "ldrs";
newtonsCradle.register();
quantum.register();
grid.register();
helix.register();

export default function UploadingParametersDialog() {
  const { uploading, uploadSuccessful } = useSelector(
    (state) => state.parameters
  );

  const [uploadProgress, setUploadProgress] = useState(0);
  const [currentParameter, setCurrentParameter] = useState("");

  useEffect(() => {
    window.electronAPI.onUploadParametersProgress(
      (_, { progress, currentParameter }) => {
        setUploadProgress(progress * 100);
        setCurrentParameter(currentParameter?.name);
      }
    );

    return () => {
      window.electronAPI.offUploadParametersProgress();
    };
  }, []);

  useEffect(() => {
    if (uploadSuccessful) {
      setUploadProgress(0);
      setCurrentParameter("");
    }
  }, [uploadSuccessful]);

  return (
    <Transition appear show={uploading} as={Fragment}>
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
                {/* Content */}
                <div className="mx-auto flex h-12 w-12 items-center justify-center">
                  {uploadProgress < 100 ? (
                    <CircularProgressStatus
                      variant="determinate"
                      value={uploadProgress}
                      size={70}
                      thickness={5}
                      style={{ color: "#ff4f00" }}
                    />
                  ) : (
                    <l-quantum
                      size="70"
                      speed="2.5"
                      color="#ff4f00"
                    ></l-quantum>
                  )}
                </div>
                <div className="mt-4">
                  <Dialog.Title
                    as="h3"
                    className="text-lg font-semibold leading-6 text-white"
                  >
                    {uploadProgress < 100
                      ? "Uploading Parameters"
                      : "Committing Parameter File"}
                  </Dialog.Title>
                  <div className="mt-2">
                    <p className="text-sm text-gray-300">
                      {currentParameter}
                    </p>
                  </div>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}
