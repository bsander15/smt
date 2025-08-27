import React, { useState, useRef, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import {
  resetAircraftState,
  setDetectedModules,
} from "../../reducers/aircraft-reducer.js";
import UploadingDialog from "../UploadingDialog.js";
import UploadSuccessfulDialog from "../UploadSuccessfulDialog.js";
import DisplayManager from "../firmware/index.js";
import ParameterFiles from "../parameter-files/index.js";
import UploadingParametersDialog from "../parameters/dialogs/UploadingParametersDialog.js";
import UploadParametersSuccess from "../parameters/dialogs/UploadParametersSuccess.js";
import IncompatibleFirmware from "./dialogs/IncompatibleFirmware.js";
import { resetAutopilotState } from "../../reducers/autopilot-reducer.js";
import { resetParametersState } from "../../reducers/parameters-reducer.js";
import EditAircraftMetadata from "./dialogs/EditAircraftMetadata.js";
import NoAircraft from "./dialogs/NoAircraft.js";
import ConnectionStatus from "./ConnectionStatus.js";
import Configure from "../configure/index.js";
import { AIRCRAFT_METADATA_STATE } from "../../utils.js";
import Atp from "../atp/index.js";
const { UNASSIGNED } = AIRCRAFT_METADATA_STATE;

const NAV_COMPONENTS = {
  Firmware: <DisplayManager />,
  "Parameter Files": <ParameterFiles />,
  Configure: <Configure />,
  ATP: <Atp />,
};

export default function Home({ currentTab }) {
  const { type, config, sn, userDefinedModules } = useSelector(
    (state) => state.aircraft
  );
  const { uploadingAutopilotFirmware } = useSelector(
    (state) => state.autopilot
  );
  const dispatch = useDispatch();

  const [showEditAircraftMetadata, setShowEditAircraftMetadata] =
    useState(false);
  const [showNoAircaft, setShowNoAircraft] = useState(false);

  const uploadingAutopilotFirmwareRef = useRef(uploadingAutopilotFirmware);

  useEffect(() => {
    uploadingAutopilotFirmwareRef.current = uploadingAutopilotFirmware;
  }, [uploadingAutopilotFirmware]);

  useEffect(() => {
    window.electronAPI.onAutopilotTimeout(() => {
      if (
        !uploadingAutopilotFirmwareRef.current
      ) {
        dispatch(resetAircraftState());
        dispatch(resetAutopilotState());
        dispatch(resetParametersState());
      }
    });

    window.electronAPI.onModuleVersion((_, data) => {
      dispatch(setDetectedModules(data));
    });

    return () => {
      window.electronAPI.offAutopilotTimeout();
      window.electronAPI.offModuleVersion();
    };
    
  }, [dispatch]);

  useEffect(() => {
    if (
      type === UNASSIGNED ||
      config === UNASSIGNED ||
      sn === UNASSIGNED ||
      userDefinedModules === UNASSIGNED
    ) {
      setShowEditAircraftMetadata(true);
    } else {
      setShowEditAircraftMetadata(false);
    }
  }, [type, config, sn, userDefinedModules]);

  return (
    <div className="flex flex-col h-full">
      <ConnectionStatus setShowNoAircraftDialog={setShowNoAircraft} />
      <div className="flex-1 min-h-0">
        {!type || !config || !userDefinedModules ? (
          <div
            className="flex flex-col items-center h-full justify-center space-y-6 p-4
               bg-gradient-to-r from-[#111827] via-[#1b202c] to-[#111827]
               animate-subtle-gradient"
            style={{ backgroundSize: "200% 200%" }}
          >
            <h1 className="text-4xl font-semibold text-white text-center">
              No Aircraft Connected
            </h1>
            <div className="flex flex-col space-y-4">
              <button
                className="inline-flex items-center justify-center gap-x-2
                   rounded-md px-3.5 py-2.5 text-sm font-semibold
                   text-rf-orange shadow-sm hover:border-rf-orange-hover
                   hover:ring-rf-orange-hover hover:text-rf-orange-hover
                   focus-visible:outline focus-visible:outline-2
                   focus-visible:outline-offset-2 focus-visible:outline-rf-orange
                   disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={() => setShowNoAircraft(true)}
              >
                Use Without Aircraft
              </button>
            </div>
          </div>
        ) : (
          NAV_COMPONENTS[currentTab]
        )}
      </div>
      <NoAircraft
        show={showNoAircaft}
        handleClose={() => setShowNoAircraft(false)}
      />
      <EditAircraftMetadata show={showEditAircraftMetadata} />
      <IncompatibleFirmware />
      <UploadingDialog />
      <UploadSuccessfulDialog />
      <UploadingParametersDialog />
      <UploadParametersSuccess />
    </div>
  );
}
