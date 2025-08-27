import { createSlice } from "@reduxjs/toolkit";
import {
  syncParameterRepo,
  getParameterFiles,
  downloadParameters,
  commitOnboardParameters,
  syncParameters,
  uploadParameters,
  createParameterMergeRequest,
} from "../services/parameters-thunks.js";
import { reboot } from "../services/autopilot-thunks.js";
import { removeEmptyObjects } from "../utils.js";

const parametersSlice = createSlice({
  name: "parameters",
  initialState: {
    syncingParameters: false,
    pullFailed: false,
    pushFailed: false,
    parametersOnboard: [],
    configParameters: [],
    configFilename: "",
    noConfigFile: false,
    outOfSync: false,
    files: [],
    fileEdits: {},
    uploading: false,
    uploadSuccessful: false,
    failedToWrite: [],
    rebootRequired: false,
    mergeRequestPending: false,
    mergeRequestCreated: false,
    mergeRequestFailed: false,
    onboardDownloadPending: false,
    onboardDownloadSuccess: false,
    onboardDownloadFailed: false,
    onboardCommitPending: false,
    onboardCommitSuccess: false,
    onboardCommitFailed: false,
    error: null,
  },
  reducers: {
    setPushFailed(state, action) {
      state.pushFailed = action.payload;
    },
    setPullFailed(state, action) {
      state.pullFailed = action.payload;
    },
    setOutOfSync(state, action) {
      state.outOfSync = action.payload;
    },
    setFileEdits(state, action) {
      const fileEdits = removeEmptyObjects(action.payload);
      state.fileEdits = fileEdits;
    },
    setUploadSuccessful(state, action) {
      state.uploadSuccessful = action.payload;
    },
    setFailedToWrite(state, action) {
      state.failedToWrite = action.payload;
    },
    setOnboardDownloadSuccess(state, action) {
      state.onboardDownloadSuccess = action.payload;
    },
    setMergeRequestCreated(state, action) {
      state.mergeRequestCreated = action.payload;
    },
    setMergeRequestFailed(state, action) {
      state.mergeRequestFailed = action.payload;
    },
    setOnboardCommitSuccess(state, action) {
      state.onboardCommitSuccess = action.payload;
    },
    setOnboardCommitFailed(state, action) {
      state.onboardCommitFailed = action.payload;
    },
    setError(state, action) {
      state.error = action.payload;
    },
    resetParametersState(state) {
      state.syncingParameters = false;
      state.pullFailed = false;
      state.pushFailed = false;
      state.parametersOnboard = [];
      state.configParameters = [];
      state.configFilename = "";
      state.noConfigFile = false;
      state.outOfSync = false;
      state.files = [];
      state.fileEdits = {};
      state.uploading = false;
      state.uploadSuccessful = false;
      state.failedToWrite = [];
      state.rebootRequired = false;
      state.onboardDownloadPending = false;
      state.onboardDownloadSuccess = false;
      state.onboardDownloadFailed = false;
      state.mergeRequestPending = false;
      state.mergeRequestCreated = false;
      state.mergeRequestFailed = false;
      state.onboardCommitPending = false;
      state.onboardCommitSuccess = false;
      state.onboardCommitFailed = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(syncParameterRepo.rejected, (state, action) => {
        if (action.payload.includes("pull")) {
          state.pullFailed = true;
        } else if (action.payload.includes("push")) {
          state.pushFailed = true;
        } else if (action.payload.includes("merge request")) {
          state.mergeRequestFailed = true;
        } else {
          state.error = action.payload;
        }
        console.log("sync repo error", action.payload);
      })
      .addCase(getParameterFiles.fulfilled, (state, action) => {
        state.files = action.payload;
      })
      .addCase(getParameterFiles.rejected, (state, action) => {
        state.error = action.payload;
        console.log("get files error", action.payload);
      })
      .addCase(downloadParameters.pending, (state) => {
        state.onboardDownloadPending = true;
      })
      .addCase(downloadParameters.fulfilled, (state) => {
        state.onboardDownloadSuccess = true;
        state.onboardDownloadPending = false;
      })
      .addCase(downloadParameters.rejected, (state, action) => {
        state.onboardDownloadPending = false;
        state.error = action.payload;
        console.log("download params error", action.payload);
      })
      .addCase(syncParameters.pending, (state) => {
        state.syncingParameters = true;
      })
      .addCase(syncParameters.fulfilled, (state, action) => {
        state.syncingParameters = false;
        const {
          parametersOnboard,
          configFilename,
          configParameters,
          noConfigFile,
        } = action.payload;
        state.parametersOnboard = parametersOnboard;
        state.configFilename = configFilename;
        state.configParameters = configParameters;
        if (noConfigFile) {
          state.noConfigFile = true;
        } else {
          state.noConfigFile = false;
        }
      })
      .addCase(syncParameters.rejected, (state, action) => {
        console.log("sync params error", action.payload);
        state.error = action.payload;
      })
      .addCase(uploadParameters.pending, (state, action) => {
        const { silentUpload } = action.meta.arg;
        state.uploading = !silentUpload;
        state.uploadSuccessful = false;
      })
      .addCase(uploadParameters.fulfilled, (state, action) => {
        const { failedToWrite, rebootRequired, silentUpload } = action.payload;
        state.uploading = false;
        state.uploadSuccessful = !silentUpload; //don't show the success dialog
        state.failedToWrite = failedToWrite;
        state.rebootRequired = rebootRequired;
      })
      .addCase(uploadParameters.rejected, (state) => {
        state.uploading = false;
        state.error = true;
      })
      .addCase(commitOnboardParameters.pending, (state) => {
        state.onboardCommitPending = true;
      })
      .addCase(commitOnboardParameters.fulfilled, (state, action) => {
        const { committed } = action.payload;
        state.onboardCommitPending = false;
        state.onboardCommitSuccess = committed;
      })
      .addCase(commitOnboardParameters.rejected, (state) => {
        state.onboardCommitPending = false;
        state.onboardCommitFailed = true;
      })
      .addCase(createParameterMergeRequest.pending, (state) => {
        state.mergeRequestPending = true;
      })
      .addCase(createParameterMergeRequest.fulfilled, (state, action) => {
        const { fileId } = action.payload;
        const { [fileId]: _, ...fileEdits } = state.fileEdits; //remove the commited file from edits
        state.fileEdits = fileEdits;
        state.mergeRequestPending = false;
        state.mergeRequestCreated = true;
      })
      .addCase(createParameterMergeRequest.rejected, (state, action) => {
        const { error, fileId } = action.payload;
        const { [fileId]: _, ...fileEdits } = state.fileEdits; //remove the commited file from edits
        state.fileEdits = fileEdits;
        state.mergeRequestPending = false;
        if (error.message.includes("Unable to create merge request")) {
          state.mergeRequestFailed = true;
        } else {
          state.error = action.payload;
        }
      })
      .addCase(reboot.fulfilled, (state) => {
        state.rebootRequired = false;
        state.failedToWrite = [];
        state.uploadSuccessful = false;
      });
  },
});

export default parametersSlice.reducer;
export const {
  setPushFailed,
  setPullFailed,
  setOutOfSync,
  setFileEdits,
  setUploadSuccessful,
  setFailedToWrite,
  setOnboardDownloadSuccess,
  setMergeRequestCreated,
  setMergeRequestFailed,
  setOnboardCommitSuccess,
  setOnboardCommitFailed,
  setError,
  resetParametersState,
} = parametersSlice.actions;
