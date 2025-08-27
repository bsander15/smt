// ErrorDialog.js
import { Fragment, useState, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Dialog, Transition } from "@headlessui/react";
import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { HiWifi } from "react-icons/hi";
import { setError as setAircraftErrorMessage } from "../reducers/aircraft-reducer.js";
import { setError as setAutopilotErrorMessage } from "../reducers/autopilot-reducer.js";
import { setError as setParametersErrorMessage } from "../reducers/parameters-reducer.js";
import { setUploadFailed as setCommonAvionicsUploadFailed } from "../reducers/commonAvionics-reducer.js";

// Map of error patterns to user-friendly messages
const ERROR_MESSAGE_MAP = [
  {
    pattern: /VPN connection required.*Cannot reach gitlab\.rapidflight\.aero/i,
    title: "RapidFlight Network Required",
    description: "Without RapidFlight network access, you will not have the latest parameters and your parameter changes will not be tracked"
  },
  {
    pattern: /Unable to push to remote origin/i,
    title: "Git Push Failed", 
    description: "Unable to sync with remote repository. Check your connection."
  },
  {
    pattern: /Unable to create merge request/i,
    title: "Merge Request Failed",
    description: "Could not create merge request. Please try again later."
  },
  {
    pattern: /No autopilots found/i,
    title: "Autopilot Not Found",
    description: "Check USB connection and try again"
  }
];

// Function to clean up error messages
const getCleanErrorMessage = (rawError) => {
  if (!rawError) return { title: "Unknown Error", description: "" };
  
  // Check for mapped error patterns
  for (const errorMap of ERROR_MESSAGE_MAP) {
    if (errorMap.pattern.test(rawError)) {
      return {
        title: errorMap.title,
        description: errorMap.description
      };
    }
  }
  
  // Return original message if no pattern matches
  return {
    title: rawError,
    description: ""
  };
};

export default function ErrorDialog() {
  const { error: aircraftErrorMessage } = useSelector(
    (state) => state.aircraft
  );
  const { error: autopilotErrorMessage } = useSelector(
    (state) => state.autopilot
  );
  const { error: parametersErrorMessage } = useSelector(
    (state) => state.parameters
  );

  const { uploadFailed: commonAvionicsUploadFailed } = useSelector((state) => state.commonAvionics);
  const dispatch = useDispatch();

  const [aircraftError, setAircraftError] = useState(false);
  const [autopilotError, setAutopilotError] = useState(false);
  const [parametersError, setParametersError] = useState(false);
  const [commonAvionicsUploadError, setCommonAvionicsUploadError] = useState(false);

  useEffect(() => {
    if (aircraftErrorMessage) setAircraftError(true);
  }, [aircraftErrorMessage]);

  useEffect(() => {
    if (autopilotErrorMessage) setAutopilotError(true);
  }, [autopilotErrorMessage]);

  useEffect(() => {
    if (parametersErrorMessage) setParametersError(true);
  }, [parametersErrorMessage]);

  useEffect(() => {
    if (commonAvionicsUploadFailed) setCommonAvionicsUploadError(true);
  }, [commonAvionicsUploadFailed]);

  const handleClose = () => {
    if (aircraftError) {
      setAircraftError(false);
      setTimeout(() => dispatch(setAircraftErrorMessage(null)), 200);
    } else if (autopilotError) {
      setAutopilotError(false);
      setTimeout(() => dispatch(setAutopilotErrorMessage(null)), 200);
    } else if (parametersError) {
      setParametersError(false);
      setTimeout(() => dispatch(setParametersErrorMessage(null)), 200);
    } else if (commonAvionicsUploadError) {
      setCommonAvionicsUploadError(false);
      setTimeout(() => dispatch(setCommonAvionicsUploadFailed(null)), 200);
    }
  };

  const isError =
    aircraftError ||
    autopilotError ||
    parametersError ||
    commonAvionicsUploadError;

  const rawErrorMessage =
    aircraftErrorMessage ||
    autopilotErrorMessage ||
    parametersErrorMessage ||
    commonAvionicsUploadFailed;

  const cleanedError = getCleanErrorMessage(rawErrorMessage);

  return (
    <Transition appear show={isError} as={Fragment}>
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

                <div>
                  <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
                    cleanedError.title === "RapidFlight Network Required" 
                      ? "bg-rf-orange/10" 
                      : "bg-red-100"
                  }`}>
                    {cleanedError.title === "RapidFlight Network Required" ? (
                      <HiWifi
                        className="h-6 w-6 text-rf-orange"
                        aria-hidden="true"
                      />
                    ) : (
                      <ExclamationTriangleIcon
                        className="h-6 w-6 text-red-600"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="mt-4">
                    <Dialog.Title
                      as="h3"
                      className="text-lg font-semibold leading-6 text-white"
                    >
                      {cleanedError.title}
                    </Dialog.Title>
                    {cleanedError.description && (
                      <div className="mt-2">
                        <p className="text-sm text-gray-300">
                          {cleanedError.description}
                        </p>
                      </div>
                    )}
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
