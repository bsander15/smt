import { createSlice } from "@reduxjs/toolkit";
import { getRapidFlightMetadata } from "../services/rapidflight-metadata-thunks.js";

const rapidFlightMetadataSlice = createSlice({
  name: "rapidFlightMetadata",
  initialState: {
    platforms: [],
    modules: [],
    programs: [],
    gitlabToken: "",
    parameters: {},
    firmware: {},
    serializer: {},
    qmsSiteId: "",
    qmsDriveId: "",
    error: null,
  },
  reducers: {
    setError(state, action) {
      state.error = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(getRapidFlightMetadata.fulfilled, (state, action) => {
        const { platforms, modules, programs, gitlabToken, parameters, firmware, serializer, qmsSiteId, qmsDriveId } = action.payload;
        state.platforms = platforms;
        state.modules = modules;
        state.programs = programs;
        state.gitlabToken = gitlabToken;
        state.parameters = parameters;
        state.firmware = firmware;
        state.serializer = serializer;
        state.qmsSiteId = qmsSiteId;
        state.qmsDriveId = qmsDriveId;
      })
      .addCase(getRapidFlightMetadata.rejected, (state, action) => {
        state.error = action.payload;
      })
  },
});

export const { setError } = rapidFlightMetadataSlice.actions;
export default rapidFlightMetadataSlice.reducer;
