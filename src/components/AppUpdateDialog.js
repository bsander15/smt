// AppUpdateDialog.js
import { Fragment, useState, useEffect } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { useSelector } from "react-redux";
import { ring } from "ldrs";
ring.register();

export default function AppUpdateDialog() {
  const { gitlabToken } = useSelector((state) => state.rapidFlightMetadata);

  const [show, setShow] = useState(false);
  const [version, setVersion] = useState("");

  useEffect(() => {

    window.electronAPI.onAppUpdateDownloaded(() => {
      window.electronAPI.updateApp();
    });

    return () => {
      window.electronAPI.offAppUpdateDownloaded();
    };
  }, []);

  useEffect(() => {
    async function checkForUpdate() {
      const updateInfo = await window.electronAPI.checkForUpdate(gitlabToken);
      if (updateInfo) {
        setVersion(updateInfo.version);
        setShow(true);
      }
    }
    if (gitlabToken) checkForUpdate();
  }, [gitlabToken]);

  return (
    <Transition appear show={show} as={Fragment}>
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
              enter="transition-transform ease-out duration-300"
              enterFrom="opacity-0 scale-95 translate-y-4"
              enterTo="opacity-100 scale-100 translate-y-0"
              leave="transition-transform ease-in duration-200"
              leaveFrom="opacity-100 scale-100 translate-y-0"
              leaveTo="opacity-0 scale-95 translate-y-4"
              as={Fragment}
            >
              <Dialog.Panel className="relative w-full max-w-sm transform overflow-hidden rounded-lg bg-gray-900 p-6 text-center align-middle shadow-xl transition-all">
                {/* Content */}
                <div>
                  <div className="flex items-center justify-center mb-4">
                    <l-ring
                      size="40"
                      stroke="5"
                      bg-opacity="0"
                      speed="2"
                      color="#ff4f00"
                    ></l-ring>
                  </div>
                  <Dialog.Title
                    as="h3"
                    className="text-lg font-semibold leading-6 text-white"
                  >
                    Downloading SMT {version}
                  </Dialog.Title>
                  <div className="mt-2">
                    <p className="text-md text-gray-300">
                      Update will be installed automatically after download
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
