import { createAsyncThunk } from "@reduxjs/toolkit";
import { syncParameters } from "./parameters-thunks.js";
import { extractLuaCommitSHA } from "../utils.js";

export const connect = createAsyncThunk(
  "aircraft/connect",
  async (_, { dispatch, rejectWithValue }) => {
    try {
      const portPath = await window.electronAPI.connectToAutopilot();
      console.log("portPath", portPath);
      if (portPath) {
        const { firmwareHash, boardType } =
          await window.electronAPI.getAutopilotVersion();
          console.log("firmwareHash", firmwareHash);
          console.log("boardType", boardType);
        await window.electronAPI.resetSessions();
        console.log("resetSessions");
        const luaScriptsOnboard =
          portPath === "/tmp/ttySMT"
          ? []
          : await window.electronAPI.listAutopilotDirectory("/APM/scripts");
          console.log("luaScriptsOnboard", luaScriptsOnboard);
          let luaScriptsCommitSha = null;
          const buildVersion = luaScriptsOnboard.find(
            (script) => script.label === "lua_build_version.lua" || script.label === "build.info"
          );
          if (buildVersion) {
          const content = await window.electronAPI.downloadAutopilotFiles([
            `/APM/scripts/${buildVersion.label}`,
          ]);
          luaScriptsCommitSha = extractLuaCommitSHA(content[0]);
        }
        await dispatch(syncParameters({ commitMessage: "Onboard parameters" }));
        return {
          portPath,
          firmwareHash,
          boardType,
          luaScriptsOnboard,
          luaScriptsCommitSha,
        };
      } else {
        return rejectWithValue("Unable to connect");
      }
    } catch (error) {
      window.electronAPI.logError(error.stack);
      return rejectWithValue("Error connecting to aircraft");
    }
  }
);

export const disconnect = createAsyncThunk(
  "aircraft/disconnect",
  async (_, { rejectWithValue }) => {
    try {
      await window.electronAPI.disconnectFromAutopilot();
    } catch (error) {
      window.electronAPI.logError(error.stack);
      return rejectWithValue("Error disconnecting from aircraft");
    }
  }
);

export const setMetadata = createAsyncThunk(
  "aircraft/setMetadata",
  async (metadata, { dispatch, rejectWithValue }) => {
    try {
      await window.electronAPI.setAircraftMetadata(metadata);
      dispatch(syncParameters({ commitMessage: "Aircraft metadata edited" }));
    } catch (error) {
      window.electronAPI.logError(error.stack);
      return rejectWithValue("Error setting metadata");
    }
  }
);

export const manualControl = createAsyncThunk(
  "aircraft/manualControl",
  async ({axis, value}, { rejectWithValue }) => {
    try {
      console.log("manualControl", axis, value);
      await window.electronAPI.manualControl(axis, value);
    } catch (error) {
      window.electronAPI.logError(error.stack);
      return rejectWithValue("Error controlling aircraft");
    }
  }
);

export const setMode = createAsyncThunk(
  "aircraft/setMode",
  async (mode, { rejectWithValue }) => {
    try {
      await window.electronAPI.setMode(mode);
    } catch (error) {
      window.electronAPI.logError(error.stack);
      return rejectWithValue("Error setting mode");
    }
  }
);