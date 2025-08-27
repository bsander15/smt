import { createSlice } from "@reduxjs/toolkit";
import {
  connect,
  disconnect,
  setMetadata,
} from "../services/aircraft-thunks.js";
import { syncParameters } from "../services/parameters-thunks.js";

const aircraftSlice = createSlice({
  name: "aircraft",
  initialState: {
    type: null,
    config: null,
    sn: null,
    userDefinedModules: null,
    detectedModules: [],
    connected: false, 
    portPath: "",
    metadataPending: false,
    metadataSaved: false,
    loading: false,
    error: null,
    // Serial number warnings
    serialNumberMissing: false,
    componentNotSerialized: false,
    firmwareRegistrationFailed: false,
  },
  reducers: {
    setNoAircraftMetadata(state, action) {
      const { type, config, userDefinedModules } = action.payload;
      state.type = type;
      state.config = config;
      state.userDefinedModules = userDefinedModules;
    },
    setDetectedModules(state, action) {
      // Remove any existing module with the same name, then add the new/updated one
      const newModule = action.payload;
      state.detectedModules = [
        ...state.detectedModules.filter(module => module.module !== newModule.module),
        newModule
      ];
    },
    setMetadataSaved(state, action) {
      state.metadataSaved = action.payload;
    },
    setError(state, action) {
      state.error = action.payload;
    },
    resetAircraftState(state) {
      state.type = null;
      state.config = null;
      state.sn = null;
      state.userDefinedModules = null;
      state.detectedModules = [];
      state.connected = false;
      state.portPath = "";
      state.metadataPending = false;
      state.metadataSaved = false;
      state.loading = false;
      state.error = null;
      state.serialNumberMissing = false;
      state.componentNotSerialized = false;
      state.firmwareRegistrationFailed = false;
    },
    // Serial number warning actions
    setSerialNumberMissing: (state, action) => {
      state.serialNumberMissing = action.payload;
    },
    setComponentNotSerialized: (state, action) => {
      state.componentNotSerialized = action.payload;
    },
    setFirmwareRegistrationFailed: (state, action) => {
      state.firmwareRegistrationFailed = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(connect.pending, (state) => {
        state.loading = true;
      })
      .addCase(connect.fulfilled, (state, action) => {
        state.loading = false;
        state.connected = true;
        state.portPath = action.payload.portPath;
      })
      .addCase(connect.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(disconnect.fulfilled, (state) => {
        resetAircraftState(state);
      })
      .addCase(disconnect.pending, (state) => {
        state.loading = true;
      })
      .addCase(disconnect.rejected, (state, action) => {
        state.error = action.payload;
      })
      .addCase(syncParameters.fulfilled, (state, action) => {
        const {
          aircraftMetadata: { type, config, sn, userDefinedModules },
        } = action.payload;
        state.type = type;
        state.config = config;
        state.sn = sn;
        state.userDefinedModules = userDefinedModules;
      })
      .addCase(setMetadata.pending, (state) => {
        state.metadataPending = true;
      })
      .addCase(setMetadata.fulfilled, (state) => {
        state.metadataPending = false;
        state.metadataSaved = true;
      })
      .addCase(setMetadata.rejected, (state, action) => {
        state.error = action.payload;
        state.metadataPending = false;
      });
  },
});

export const {
  setNoAircraftMetadata,
  setDetectedModules,
  setMetadataSaved,
  setError,
  resetAircraftState,
  setSerialNumberMissing,
  setComponentNotSerialized,
  setFirmwareRegistrationFailed,
} = aircraftSlice.actions;
export default aircraftSlice.reducer;
