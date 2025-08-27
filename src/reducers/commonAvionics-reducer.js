import { createSlice } from "@reduxjs/toolkit";
import { uploadFirmware } from "../services/commonAvionics-thunks.js";

const commonAvionicsSlice = createSlice({
  name: "commonAvionics",
  initialState: {
    uploading: false,
    uploadSuccessful: false,
    uploadFailed: false,
  },
  reducers: {
    setUploadSuccessful: (state, action) => {
      state.uploadSuccessful = action.payload;
    },
    setUploadFailed: (state, action) => {
      state.uploadFailed = action.payload;
    },
    resetCommonAvionicsState: (state) => {
      state.uploading = false;
      state.uploadSuccessful = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(uploadFirmware.pending, (state) => {
        state.uploading = true;
      })
      .addCase(uploadFirmware.fulfilled, (state) => {
        state.uploading = false;
        state.uploadSuccessful = true;
      })
      .addCase(uploadFirmware.rejected, (state, action) => {
        state.uploading = false;
        state.uploadFailed = action.payload;
      });
  },
});

export const { setUploadSuccessful, setUploadFailed, resetCommonAvionicsState } =
  commonAvionicsSlice.actions;
export default commonAvionicsSlice.reducer;
