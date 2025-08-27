import { createAsyncThunk } from "@reduxjs/toolkit";
import { getComponentSerialNumber, registerFirmwareVersion } from "../utils.js";
import { setSerialNumberMissing, setComponentNotSerialized, setFirmwareRegistrationFailed } from "../reducers/aircraft-reducer.js";

export const uploadFirmware = createAsyncThunk(
  "commonAvionics/flashFirmware",
  async (
    { zipId, pkgPath, pkgMetadata, aircraftMetadata },
    { getState, dispatch, rejectWithValue }
  ) => {
    try {
      // Check for component serial number - show warning if not found but continue
      const state = getState();
      const aircraftSerialNumber = state.aircraft.sn;
      let componentInfo = null;
      let serialNumberWarning = null; // Store warning to show after upload
      
      if (!aircraftSerialNumber) {
        console.warn("No aircraft serial number available - proceeding with upload but skipping firmware registration");
        serialNumberWarning = 'missing';
      } else if (!pkgMetadata.type) {
        console.warn("No package type specified - proceeding with upload but skipping firmware registration");
        serialNumberWarning = 'notSerialized';
      } else {
        try {
          componentInfo = await getComponentSerialNumber(aircraftSerialNumber, pkgMetadata.type);
          
          if (!componentInfo) {
            console.warn(`Component serial number not found for ${pkgMetadata.type} (Aircraft SN: ${aircraftSerialNumber}) - proceeding with upload but skipping firmware registration`);
            serialNumberWarning = 'notSerialized';
          }
        } catch (error) {
          console.warn("Error looking up component serial number:", error);
          serialNumberWarning = 'notSerialized';
        }
      }
      
      await window.electronAPI.uploadPackage({
        zipId,
        pkgPath,
        pkgMetadata,
        aircraftMetadata,
      });
      
      // Register firmware version only if we found the component info
      if (componentInfo) {
        try {
          console.log(`Registering firmware version for ${pkgMetadata.type} with component serial number...`);
          await registerFirmwareVersion(componentInfo.component, pkgMetadata.commit_tag);
        } catch (error) {
          console.warn("Failed to register firmware version:", error);
          dispatch(setFirmwareRegistrationFailed(true));
        }
      }
      
      // Show serial number warnings AFTER upload completes
      if (serialNumberWarning === 'missing') {
        dispatch(setSerialNumberMissing(true));
      } else if (serialNumberWarning === 'notSerialized') {
        dispatch(setComponentNotSerialized(true));
      }
      
    } catch (error) {
      window.electronAPI.logError(error.stack);
      const reason = error.message.split(":")[1]?.trim() || error.message;
      return rejectWithValue(reason);
    }
  }
);
