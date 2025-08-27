import { useState, useEffect, Fragment } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { useSelector, useDispatch } from "react-redux";
import { uploadAutopilotFirmware } from "../../../services/autopilot-thunks.js";
import {
  AIRCRAFT_METADATA_STATE,
  getAircraftType,
  getAircraftConfig,
} from "../../../utils.js";

const { FIRMWARE_INCOMPATIBLE } = AIRCRAFT_METADATA_STATE;

export default function IncompatibleFirmware() {
  const { platforms: rapidFlightPlatforms } = useSelector(
    (state) => state.rapidFlightMetadata
  );
  const {
    type: aircraftType,
    config: aircraftConfig,
    sn: aircraftSn,
    userDefinedModules: aircraftModules,
  } = useSelector((state) => state.aircraft);
  const autopilot = useSelector((state) => state.autopilot);
  const dispatch = useDispatch();

  const [show, setShow] = useState(false);
  const [aircraftName, setAircraftName] = useState(
    rapidFlightPlatforms[0]?.name || ""
  );

  useEffect(() => {
    if (rapidFlightPlatforms.length > 0) {
      setAircraftName(rapidFlightPlatforms[0].name);
    }
  }, [rapidFlightPlatforms]);

  useEffect(() => {
    if (
      aircraftType === FIRMWARE_INCOMPATIBLE ||
      aircraftConfig === FIRMWARE_INCOMPATIBLE ||
      aircraftSn === FIRMWARE_INCOMPATIBLE ||
      aircraftModules === FIRMWARE_INCOMPATIBLE
    ) {
      setShow(true);
    } else {
      setShow(false);
    }
  }, [aircraftType, aircraftConfig, aircraftSn, aircraftModules]);

  const handleUpgradeFirmware = () => {
    const aircraftTypeLocal = getAircraftType(aircraftName);
    const aircraftConfigLocal = getAircraftConfig(aircraftName);
    const aircraftMetadata = {
      autopilot: {
        boardType: autopilot.boardType,
      },
      aircraftType: aircraftTypeLocal,
      aircraftConfig: aircraftConfigLocal,
    };
    dispatch(
      uploadAutopilotFirmware({
        aircraftMetadata,
        initialLoad: true,
      })
    );
    setShow(false);
  };

  return (
    <Transition.Root show={show} as={Fragment}>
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

        {/* Centered panel */}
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
                <div className="flex items-center justify-between border-b border-gray-700 pb-4">
                  <Dialog.Title
                    as="h3"
                    className="text-lg font-semibold leading-6 text-white"
                  >
                    Firmware Upgrade Required
                  </Dialog.Title>
                </div>

                {/* Content */}
                <div className="mt-6 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">
                      Aircraft Name
                    </label>
                    <select
                      value={aircraftName}
                      onChange={(e) => setAircraftName(e.target.value)}
                      className="block w-full rounded-md border border-gray-600 bg-gray-800 px-3 py-2 text-white focus:outline-none focus:border-rf-orange"
                    >
                      {rapidFlightPlatforms.map((platform) => (
                        <option key={platform.name} value={platform.name}>
                          {platform.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-6 flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={handleUpgradeFirmware}
                    disabled={!aircraftName}
                    className={`inline-flex items-center justify-center rounded-md border border-transparent px-4 py-2 text-sm font-medium text-white bg-rf-orange hover:bg-rf-orange-hover focus:outline-none transition 
                      ${!aircraftName ? "opacity-50 cursor-not-allowed" : ""}`}
                  >
                    Upgrade Firmware
                  </button>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition.Root>
  );
}
