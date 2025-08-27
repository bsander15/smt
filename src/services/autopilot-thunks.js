import { createAsyncThunk } from "@reduxjs/toolkit";
import { syncParameters } from "./parameters-thunks.js";
import { extractLuaCommitSHA, getComponentSerialNumber, registerFirmwareVersion } from "../utils.js";
import { connect } from "./aircraft-thunks.js";
import { setSerialNumberMissing, setComponentNotSerialized, setFirmwareRegistrationFailed } from "../reducers/aircraft-reducer.js";

//Maybe refactor initialLoad to be its own method
export const uploadAutopilotFirmware = createAsyncThunk(
  "aircraft/uploadAutopilotFirmware",
  async (
    {
      zipId,
      pkgPath,
      pkgMetadata,
      aircraftMetadata,
      initialLoad,
    },
    { getState, dispatch, rejectWithValue }
  ) => {
    try {
      if (initialLoad) {
        const { aircraftType } = aircraftMetadata;
        const packages = await window.electronAPI.queryPackages(
          ["RfArdupilot"],
          aircraftType
        );
        const rfArdupilotPackages = packages.RfArdupilot || [];
        const latestPackage = rfArdupilotPackages.find((pkg) => pkg.latestFlightReady);
        
        if (latestPackage) {
          pkgMetadata = {
            type: "RfArdupilot",
            commit_sha: latestPackage.commit_sha,
            commit_tag: latestPackage.commit_tag,
            location: "package"
          };
          zipId = latestPackage.items.find((item) =>
            item.name.includes("zip")
          )?.id;
        }
      }
      
      // Check for component serial number - show warning if not found but continue
      const state = getState();
      const aircraftSerialNumber = state.aircraft.sn;
      let componentInfo = null;
      let serialNumberWarning = null; // Store warning to show after upload
      
      if (!aircraftSerialNumber) {
        console.warn("No aircraft serial number available - proceeding with upload but skipping firmware registration");
        serialNumberWarning = 'missing';
      } else {
        try {
          componentInfo = await getComponentSerialNumber(aircraftSerialNumber, "RfArdupilot");
          
          if (!componentInfo) {
            console.warn(`Component serial number not found for RfArdupilot (Aircraft SN: ${aircraftSerialNumber}) - proceeding with upload but skipping firmware registration`);
            serialNumberWarning = 'notSerialized';
          }
        } catch (error) {
          console.warn("Error looking up component serial number:", error);
          serialNumberWarning = 'notSerialized';
        }
      }
      
      const resultCode = await window.electronAPI.uploadPackage({
        zipId,
        pkgPath,
        pkgMetadata,
        aircraftMetadata,
      });
      
      if (resultCode === 0) {
        const { firmwareHash } = await window.electronAPI.getAutopilotVersion();
        
        // Register firmware version only if we found the component info
        if (componentInfo) {
          try {
            console.log("Registering firmware version with component serial number...");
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
        
        dispatch(
          syncParameters({ commitMessage: "Uploaded Autopilot Firmware" })
        );
        return {
          firmwareHash,
        };
      } else {
        return rejectWithValue("Error uploading ArduPilot firmware");
      }
    } catch (error) {
      console.log(error);
      window.electronAPI.logError(error.stack);
      return rejectWithValue("Error uploading ArduPilot firmware");
    }
  }
);

export const uploadLuaScripts = createAsyncThunk(
  "aircraft/uploadLuaScripts",
  async (
    { zipId, pkgPath, pkgMetadata, aircraftMetadata },
    { rejectWithValue }
  ) => {
    try {
      await window.electronAPI.uploadPackage({
        zipId,
        pkgPath,
        pkgMetadata,
        aircraftMetadata,
      });
      const luaScriptsOnboard = await window.electronAPI.listAutopilotDirectory(
        "/APM/scripts"
      );
      let luaScriptsCommitSha = null;
      const buildVersion = luaScriptsOnboard.find(
        (script) =>
          script.label === "lua_build_version.lua" ||
          script.label === "build.info"
      );
      if (buildVersion) {
        const content = await window.electronAPI.downloadAutopilotFiles([
          `/APM/scripts/${buildVersion.label}`,
        ]);
        luaScriptsCommitSha = extractLuaCommitSHA(content[0]);
      }
      return { luaScriptsOnboard, luaScriptsCommitSha };
    } catch (error) {
      console.log(error);
      window.electronAPI.logError(error.stack);
      return rejectWithValue("Error uploading Lua scripts");
    }
  }
);

export const deleteLuaScripts = createAsyncThunk(
  "aircraft/deleteLuaScript",
  async (luaScripts, { rejectWithValue }) => {
    try {
      await window.electronAPI.deleteLuaScripts(luaScripts);
      const luaScriptsOnboard = await window.electronAPI.listAutopilotDirectory(
        "APM/scripts"
      );
      let luaScriptsCommitSha = null;
      const buildVersion = luaScriptsOnboard.find(
        (script) =>
          script.label === "lua_build_version.lua" ||
          script.label === "build.info"
      );
      if (buildVersion) {
        const content = await window.electronAPI.downloadAutopilotFiles([
          `/APM/scripts/${buildVersion.label}`,
        ]);
        luaScriptsCommitSha = extractLuaCommitSHA(content[0]);
      }
      return { luaScriptsOnboard, luaScriptsCommitSha };
    } catch (error) {
      window.electronAPI.logError(error.stack);
      return rejectWithValue("Error deleting Lua script");
    }
  }
);

export const reboot = createAsyncThunk(
  "aircraft/reboot",
  async (_, { dispatch, rejectWithValue }) => {
    try {
      await window.electronAPI.rebootAutopilot();
      await dispatch(connect({ commitMessage: "Rebooted aircraft" }));
    } catch (error) {
      window.electronAPI.logError(error.stack);
      return rejectWithValue("Error rebooting aircraft");
    }
  }
);
