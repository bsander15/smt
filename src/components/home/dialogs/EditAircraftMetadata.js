import { useState, useEffect, Fragment } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { useSelector, useDispatch } from "react-redux";
import { setMetadata } from "../../../services/aircraft-thunks.js";
import {
  AIRCRAFT_METADATA_STATE,
  getAircraftName,
  getAircraftConfig,
  getAircraftType,
  isAircraftMetadataSet,
} from "../../../utils.js";
const { UNASSIGNED } = AIRCRAFT_METADATA_STATE;

export default function EditAircraftMetadata({ show }) {
  const { type, config, sn, userDefinedModules } = useSelector((state) => state.aircraft);
  const { syncingParameters } = useSelector((state) => state.parameters);
  const { platforms: rapidFlightPlatforms, modules: rapidFlightModules } =
    useSelector((state) => state.rapidFlightMetadata);
  const dispatch = useDispatch();

  const [name, setName] = useState("");
  const [typeLocal, setTypeLocal] = useState("");
  const [configLocal, setConfigLocal] = useState("");
  const [snLocal, setSnLocal] = useState("");
  const [modulesLocal, setModulesLocal] = useState("0");

  useEffect(() => {
    let name;
    if (type !== UNASSIGNED && config !== UNASSIGNED) {
      name = getAircraftName(type, config);
    } else {
      name = rapidFlightPlatforms[0]?.name;
    }
    setName(name);
    setTypeLocal(type);
    setConfigLocal(config);
  }, [type, config, rapidFlightPlatforms]);

  useEffect(() => {
    if (!isAircraftMetadataSet([sn])) {
      setSnLocal("");
    } else if (sn) {
      setSnLocal(sn);
    }
  }, [sn]);

  useEffect(() => {
    if (!isAircraftMetadataSet([userDefinedModules])) {
      setModulesLocal("0");
    } else {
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
    dispatch(
      setMetadata({
        type: typeLocal,
        config: configLocal,
        sn: snLocal,
        modules: modulesLocal,
      })
    );
  }

  return (
    <Transition.Root show={show} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={()=>{}}>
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
                <div className="flex items-start justify-between pb-4 border-b border-gray-700">
                  <h3 className="text-lg font-medium leading-6 text-white">
                    Edit Aircraft Metadata
                  </h3>
                </div>
                <div className="mt-4 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-300">
                      Aircraft Name
                    </label>
                    <select
                      value={name}
                      onChange={(e) => handleNameChange(e.target.value)}
                      className="block w-full px-3 py-2 mt-1 text-white bg-gray-800 border border-gray-600 rounded-md focus:outline-none foucs:border focus:border-rf-orange"
                    >
                      {rapidFlightPlatforms.map((platform) => (
                        <option key={platform.name} value={platform.name}>
                          {platform.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-300">
                      Aircraft Serial Number
                    </label>
                    <input
                      type="number"
                      value={snLocal}
                      onChange={(e) => setSnLocal(e.target.value)}
                      className="block w-full px-3 py-2 mt-1 text-white bg-gray-800 border border-gray-600 rounded-md focus:outline-none focus:border focus:border-rf-orange"
                    />
                  </div>
                </div>
                <div>
                  <label className="block mt-2 text-sm font-medium text-gray-300">
                    Aircraft Modules
                  </label>
                  <div className="space-y-2 mt-2">
                    {rapidFlightModules.map(({ name, bitPosition }, index) => (
                      <div key={index} className="flex items-center">
                        <input
                          type="checkbox"
                          id={"module-" + name}
                          checked={(modulesLocal & (1 << bitPosition)) !== 0}
                          onChange={() => handleModuleChange(bitPosition)}
                          className="w-4 h-4 text-blue-600 bg-gray-800 border-gray-600 rounded"
                        />
                        <label
                          htmlFor={name}
                          className="ml-2 text-sm text-gray-300"
                        >
                          {name}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex justify-end mt-2 space-x-2">
                  <button
                    type="button"
                    className="inline-flex justify-center w-full px-4 py-2 text-base font-medium text-white bg-rf-orange border border-transparent rounded-md shadow-sm hover:bg-rf-orange-hover focus:outline-none sm:w-auto sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                    onClick={handleSave}
                    disabled={
                      (type === typeLocal &&
                        config === configLocal &&
                        sn === snLocal &&
                        userDefinedModules === modulesLocal) ||
                      !name ||
                      !snLocal ||
                      !modulesLocal ||
                      snLocal > 2147483647 ||
                      snLocal < 0 ||
                      syncingParameters
                    }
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
