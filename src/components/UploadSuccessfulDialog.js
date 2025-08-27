// UploadSuccessfulDialog.js
import { Fragment } from "react";
import { useSelector, useDispatch } from "react-redux";
import {
  setAutopilotFirmwareUploadSuccessful,
  setLuaScriptsUploadSuccessful,
} from "../reducers/autopilot-reducer.js";
import { setUploadSuccessful as setCommonAvionicsFirmwareUploadSuccessful } from "../reducers/commonAvionics-reducer.js";
import { Dialog, Transition } from "@headlessui/react";
import { CheckCircleIcon } from "@heroicons/react/24/outline";

export default function UploadSuccessfulDialog() {
  const { autopilotFirmwareUploadSuccessful, luaScriptsUploadSuccessful } =
    useSelector((state) => state.autopilot);
  const { uploadSuccessful: commonAvionicsFirmwareUploadSuccessful } = useSelector(
    (state) => state.commonAvionics
  );
  const dispatch = useDispatch();

  const isUploadSuccessful =
    autopilotFirmwareUploadSuccessful ||
    luaScriptsUploadSuccessful ||
    commonAvionicsFirmwareUploadSuccessful;

  const handleClose = () => {
    if (autopilotFirmwareUploadSuccessful) {
      dispatch(setAutopilotFirmwareUploadSuccessful(false));
    } else if (luaScriptsUploadSuccessful) {
      dispatch(setLuaScriptsUploadSuccessful(false));
    } else if (commonAvionicsFirmwareUploadSuccessful) {
      dispatch(setCommonAvionicsFirmwareUploadSuccessful(false));
    }
  };

  return (
    <Transition appear show={isUploadSuccessful} as={Fragment}>
      <Dialog
        as="div"
        className="relative z-50"
        onClose={handleClose}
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
              <Dialog.Panel className="relative w-full max-w-sm transform overflow-hidden rounded-lg bg-gray-900 p-6 text-center align-middle shadow-xl transition-all">


                <div>
                  <div className="mx-auto flex items-center justify-center">
                    <CheckCircleIcon
                      className="h-12 w-12 text-green-600"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-4">
                    <Dialog.Title
                      as="h3"
                      className="text-lg font-semibold leading-6 text-white"
                    >
                      Upload Successful
                    </Dialog.Title>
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
