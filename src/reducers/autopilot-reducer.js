import { createSlice } from "@reduxjs/toolkit";
import { connect } from "../services/aircraft-thunks.js";
import {
  uploadAutopilotFirmware,
  uploadLuaScripts,
  deleteLuaScripts,
  reboot,
} from "../services/autopilot-thunks.js";

const autopilotSlice = createSlice({
  name: "autopilot",
  initialState: {
    firmwareHash: null,
    boardType: null,
    uploadingInitialAutopilotFirmware: false,
    initialAutopilotFirmwareUploadSuccessful: false,
    uploadingAutopilotFirmware: false,
    autopilotFirmwareUploadSuccessful: false,
    uploadingLuaScripts: false,
    luaScriptsUploadSuccessful: false,
    luaScriptsOnboard: [],
    luaScriptsCommitSha: null,
    rebooting: false,
    error: null,
  },
  reducers: {
    setInitialAutopilotFirmwareUploadSuccessful(state, action) {
      state.initialAutopilotFirmwareUploadSuccessful = action.payload;
    },
    setAutopilotFirmwareUploadSuccessful(state, action) {
      state.autopilotFirmwareUploadSuccessful = action.payload;
    },
    setLuaScriptsUploadSuccessful(state, action) {
      state.luaScriptsUploadSuccessful = action.payload;
    },
    setError(state, action) {
      state.error = action.payload;
    },
    resetAutopilotState(state) {
      state.firmwareHash = null;
      state.boardType = null;
      state.uploadingAutopilotFirmware = false;
      state.autopilotFirmwareUploadSuccessful = false;
      state.uploadingLuaScripts = false;
      state.luaScriptsUploadSuccessful = false;
      state.luaScriptsOnboard = [];
      state.luaScriptsCommitSha = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(connect.fulfilled, (state, action) => {
        const { boardType, firmwareHash, luaScriptsOnboard, luaScriptsCommitSha } = action.payload;
        state.boardType = boardType;
        state.firmwareHash = firmwareHash;
        state.luaScriptsOnboard = luaScriptsOnboard;
        state.luaScriptsCommitSha = luaScriptsCommitSha;
      })
      .addCase(uploadAutopilotFirmware.pending, (state) => {
        state.uploadingAutopilotFirmware = true;
      })
      .addCase(uploadAutopilotFirmware.fulfilled, (state, action) => {
        state.uploadingAutopilotFirmware = false;
        state.autopilotFirmwareUploadSuccessful = true;
        state.firmwareHash = action.payload.firmwareHash;
      })
      .addCase(uploadAutopilotFirmware.rejected, (state, action) => {
        state.uploadingAutopilotFirmware = false;
        state.error = action.payload;
      })
      .addCase(uploadLuaScripts.pending, (state) => {
        state.uploadingLuaScripts = true;
      })
      .addCase(uploadLuaScripts.fulfilled, (state, action) => {
        const { luaScriptsOnboard, luaScriptsCommitSha } = action.payload;
        state.uploadingLuaScripts = false;
        state.luaScriptsUploadSuccessful = true;
        state.luaScriptsOnboard = luaScriptsOnboard;
        state.luaScriptsCommitSha = luaScriptsCommitSha
      })
      .addCase(uploadLuaScripts.rejected, (state, action) => {
        state.uploadingLuaScripts = false;
        state.error = action.payload;
      })
      .addCase(deleteLuaScripts.fulfilled, (state, action) => {
        const { luaScriptsOnboard, luaScriptsCommitSha } = action.payload;
        state.luaScriptsOnboard = luaScriptsOnboard;
        state.luaScriptsCommitSha = luaScriptsCommitSha;
      })
      .addCase(deleteLuaScripts.rejected, (state, action) => {
        state.error = action.payload;
      })
      .addCase(reboot.rejected, (state, action) => {
        state.error = action.payload;
      })
      .addCase(reboot.pending, (state) => {
        state.rebooting = true;
      })
      .addCase(reboot.fulfilled, (state) => {
        state.rebooting = false;
      });
  },
});

export const {
  setInitialAutopilotFirmwareUploadSuccessful,
  setAutopilotFirmwareUploadSuccessful,
  setLuaScriptsUploadSuccessful,
  setError,
  resetAutopilotState,
} = autopilotSlice.actions;
export default autopilotSlice.reducer;
