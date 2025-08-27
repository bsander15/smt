import { useState, useEffect, Fragment } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { useSelector, useDispatch } from "react-redux";
import { setNoAircraftMetadata } from "../../../reducers/aircraft-reducer.js";
import {
  getAircraftType,
  getAircraftConfig,
  getAircraftName,
  isAircraftMetadataSet,
} from "../../../utils.js";
import { resetPackagesState } from "../../../reducers/packages-reducer.js";


export default function NoAircraft({ show, handleClose }) {
  const { type, config, userDefinedModules } = useSelector((state) => state.aircraft);
  const { platforms: rapidFlightPlatforms, modules: rapidFlightModules } =
    useSelector((state) => state.rapidFlightMetadata);
  const dispatch = useDispatch();

  const [name, setName] = useState("");
  const [typeLocal, setTypeLocal] = useState("");
  const [configLocal, setConfigLocal] = useState("");
  const [modulesLocal, setModulesLocal] = useState("0");

  useEffect(() => {
    let selectedName;
    if (type && config) {
      selectedName = getAircraftName(type, config);
    } else {
      selectedName = rapidFlightPlatforms[0]?.name;
    }
    setName(selectedName);
    setTypeLocal(type);
    setConfigLocal(config);
  }, [type, config, rapidFlightPlatforms]);

  useEffect(() => {
    if (isAircraftMetadataSet([userDefinedModules])) {
      setModulesLocal(userDefinedModules);
    }
  }, [userDefinedModules]);

  function handleNameChange(name) {
    setName(name);
    setTypeLocal(getAircraftType(name));
    setConfigLocal(getAircraftConfig(name));
  }

  function handleModuleChange(bitPosition) {
    const newModules = modulesLocal ^ (1 << bitPosition);
    setModulesLocal(newModules.toString());
  }

  function handleSave() {
    const aircraftType = getAircraftType(name);
    const aircraftConfig = getAircraftConfig(name);
    dispatch(resetPackagesState());
    dispatch(
      setNoAircraftMetadata({
        type: aircraftType,
        config: aircraftConfig,
        userDefinedModules: modulesLocal,
      })
    );
    handleClose();
  }

  const disabledSave =
    (type === typeLocal && config === configLocal && userDefinedModules === modulesLocal) ||
    !name ||
    !modulesLocal;

  return (
    <Transition.Root show={show} as={Fragment}>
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
                  <Dialog.Title as="h3" className="text-lg font-semibold leading-6 text-white">
                    Select Aircraft Metadata
                  </Dialog.Title>
                </div>

                {/* Content */}
                <div className="mt-6 space-y-6">
                  {/* Aircraft Name */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">
                      Aircraft Name
                    </label>
                    <select
                      value={name}
                      onChange={(e) => handleNameChange(e.target.value)}
                      className="block w-full rounded-md border border-gray-600 bg-gray-800 px-3 py-2 text-white focus:outline-none focus:border-rf-orange"
                    >
                      {rapidFlightPlatforms.map((platform) => (
                        <option key={platform.name} value={platform.name}>
                          {platform.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Aircraft Modules */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">
                      Aircraft Modules
                    </label>
                    <div className="space-y-2">
                      {rapidFlightModules.map(({ name, bitPosition }, index) => (
                        <div key={index} className="flex items-center">
                          <input
                            type="checkbox"
                            id={"module-" + name}
                            checked={(modulesLocal & (1 << bitPosition)) !== 0}
                            onChange={() => handleModuleChange(bitPosition)}
                            className="w-4 h-4 rounded border-gray-600 bg-gray-800 text-rf-orange focus:ring-rf-orange"
                          />
                          <label
                            htmlFor={"module-" + name}
                            className="ml-2 text-sm text-gray-300"
                          >
                            {name}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-6 flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={disabledSave}
                    className={`inline-flex items-center justify-center rounded-md border border-transparent px-4 py-2 text-sm font-medium text-white bg-rf-orange hover:bg-rf-orange-hover focus:outline-none transition 
                      ${disabledSave ? "opacity-50 cursor-not-allowed" : ""}`}
                  >
                    Save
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
