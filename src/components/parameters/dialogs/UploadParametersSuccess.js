// UploadParametersSuccess.js
import { Fragment, useEffect, useState } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { useSelector, useDispatch } from "react-redux";
import { reboot } from "../../../services/autopilot-thunks.js";
import {
  setUploadSuccessful,
  setFailedToWrite,
} from "../../../reducers/parameters-reducer.js";
import { CheckCircleIcon, XCircleIcon } from "@heroicons/react/24/outline";
import { ping } from "ldrs";
ping.register();

export default function UploadParametersSuccess() {
  const { rebooting: rebootingAutopilot } = useSelector((state) => state.autopilot);
  const { uploadSuccessful, failedToWrite, rebootRequired } = useSelector(
    (state) => state.parameters
  );
  const dispatch = useDispatch();

  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    let timer;
    if (rebootRequired) {
      timer = setInterval(() => {
        setCountdown((prevCountdown) => {
          if (prevCountdown <= 1) {
            clearInterval(timer);
            dispatch(reboot());
          }
          return prevCountdown - 1;
        });
      }, 1000);
    } else {
      setCountdown(5);
    }

    return () => clearInterval(timer);
  }, [rebootRequired, dispatch]);

  function handleClose() {
    dispatch(setUploadSuccessful(false));
    setTimeout(() => dispatch(setFailedToWrite([])), 300); // Delay to allow animation
  }

  return (
    <Transition appear show={uploadSuccessful} as={Fragment}>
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
              <Dialog.Panel className="relative w-full max-w-sm transform overflow-hidden rounded-lg bg-gray-900 p-6 text-center align-middle shadow-xl transition-all">
                <div className="flex flex-col items-center space-y-4">
                  {rebootingAutopilot ? (
                    <>
                      <div className="flex items-center justify-center">
                        <l-ping size="45" speed="2.5" color="#ff4f00" />
                      </div>

                      <div className="mt-4">
                        <Dialog.Title
                          as="h3"
                          className="text-lg font-semibold leading-6 text-white"
                        >
                          Rebooting Autopilot
                        </Dialog.Title>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-center">
                        <CheckCircleIcon
                          className="h-12 w-12 text-green-600"
                          aria-hidden="true"
                        />
                      </div>

                      <div className="text-center w-full space-y-2">
                        <Dialog.Title
                          as="h3"
                          className="text-lg font-semibold text-white"
                        >
                          Parameters Successfully Written
                        </Dialog.Title>
                        {rebootRequired && (
                          <p className="text-sm text-gray-300">
                            Reboot required. Will reboot in{" "}
                            <span className="font-bold">{countdown}</span>{" "}
                            seconds.
                          </p>
                        )}
                      </div>

                      {failedToWrite.length > 0 && (
                        <div className="w-full space-y-2 p-4">
                          <div className="flex items-center text-red-600">
                            <XCircleIcon className="h-5 w-5 mr-2" />
                            <p className="text-sm font-semibold">
                              Some parameters failed to write
                              {rebootRequired && " (Try again after reboot)"}:
                            </p>
                          </div>
                          <div className="max-h-56 overflow-y-auto">
                            <ul className="space-y-1 text-sm text-gray-300">
                              {failedToWrite.map((param, index) => (
                                <li
                                  key={index}
                                  className="bg-gray-800 text-gray-100 p-1 rounded-md shadow-sm"
                                >
                                  {param.name}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      )}
                    </>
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
