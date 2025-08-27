import { createAsyncThunk } from "@reduxjs/toolkit";
import {
  getAircraftMetadata,
  getAircraftModuleNames,
  isAircraftMetadataSet,
} from "../utils.js";

export const syncParameterRepo = createAsyncThunk(
  "parameters/syncParameterRepo",
  async ({ authToken }, { rejectWithValue }) => {
    try {
      await window.electronAPI.syncParameterRepo(authToken);
    } catch (error) {
      window.electronAPI.logError(error.message);
      return rejectWithValue(error.message);
    }
  }
);

export const getParameterFiles = createAsyncThunk(
  "parameters/getParameterFiles",
  async (_, { getState, rejectWithValue }) => {
    try {
      const { type, config } = getState().aircraft;
      const files = await window.electronAPI.getParameterFiles(
        type,
        config
      );
      return files;
    } catch (error) {
      window.electronAPI.logError(error.stack);
      return rejectWithValue(error.message);
    }
  }
);

export const commitOnboardParameters = createAsyncThunk(
  "parameters/commitOnboardParameters",
  async (
    { aircraftType, aircraftConfig, aircraftSn, commitMessage, parameters },
    { rejectWithValue }
  ) => {
    try {
      if (isAircraftMetadataSet([aircraftType, aircraftConfig, aircraftSn])) {
        if (!commitMessage) commitMessage = "Onboard Parameters";
        await window.electronAPI.commitOnboardParameters(
          aircraftType,
          aircraftConfig,
          aircraftSn,
          commitMessage,
          parameters
        );
        return { committed: true };
      }
      return { committed: false };
    } catch (error) {
      window.electronAPI.logError(error.stack);
      return rejectWithValue(error.message);
    }
  }
);

export const downloadParameters = createAsyncThunk(
  "parameters/downloadParameters",
  async (_, { rejectWithValue }) => {
    try {
      const parametersOnboard = await window.electronAPI.downloadParameters();
      return { parametersOnboard };
    } catch (error) {
      window.electronAPI.logError(error.stack);
      return rejectWithValue(error.message);
    }
  }
);

const getConfigParameterData = async (type, config, userDefinedModules) => {
  let parameters = [];
  let filename = "";
  if (isAircraftMetadataSet([type, config, userDefinedModules])) {
    if (userDefinedModules === "0") {
      filename = "bootstrap.param";
    } else {
      const moduleNames = getAircraftModuleNames(userDefinedModules);
      filename = `${moduleNames.join("-")}.param`;
    }
    parameters = await window.electronAPI.getParametersFromFile(type, config, [
      filename,
    ]);
  }
  return { filename, parameters };
};

export const syncParameters = createAsyncThunk(
  "parameters/syncParameters",
  async ({ commitMessage }, { dispatch, rejectWithValue }) => {
    let parametersOnboard;
    let aircraftMetadata;
    try {
      const action = await dispatch(downloadParameters());
      parametersOnboard = action.payload.parametersOnboard;
      aircraftMetadata = getAircraftMetadata(parametersOnboard);
      const { type, config, sn, userDefinedModules } = aircraftMetadata;
      dispatch(
        commitOnboardParameters({
          aircraftType: type,
          aircraftConfig: config,
          aircraftSn: sn,
          commitMessage,
          parameters: parametersOnboard,
        })
      );
      const { filename: configFilename, parameters: configParameters } =
        await getConfigParameterData(type, config, userDefinedModules);
      return {
        aircraftMetadata,
        parametersOnboard,
        configParameters,
        configFilename,
      };
    } catch (error) {
      if (error.message.includes("ENOENT: no such file or directory")) {
        return {
          parametersOnboard,
          aircraftMetadata,
          configParameters: [],
          configFilename: "",
          noConfigFile: true,
        };
      }
      window.electronAPI.logError(error.stack);
      return rejectWithValue(error.message);
    }
  }
);

export const uploadParameters = createAsyncThunk(
  "parameters/uploadParameters",
  async (
    { commitMessage, parameters, silentUpload = false, noDownload = false },
    { getState, dispatch, rejectWithValue }
  ) => {
    try {
      const failedToWrite = await window.electronAPI.uploadParameters(
        parameters
      );
      const { parametersOnboard } = getState().parameters;
      const { parameters: parametersMetadata } = getState().rapidFlightMetadata;
      let rebootRequired = false;
      for (let param of parameters) {
        if (!param.ignore && parametersMetadata[param?.name]?.rebootrequired) {
          const onboardValue = parametersOnboard.find(paramOnboard => paramOnboard.name === param?.name)?.value;
          if (param.value !== onboardValue) {
            rebootRequired = true;
            break;
          }
        }
      }
      if (!rebootRequired && !noDownload) dispatch(syncParameters({ commitMessage }));
      return {
        failedToWrite,
        rebootRequired,
        silentUpload,
      };
    } catch (error) {
      window.electronAPI.logError(error.stack);
      return rejectWithValue(error.message);
    }
  }
);

export const createParameterMergeRequest = createAsyncThunk(
  "parameters/createParameterMergeRequest",
  async (
    {
      fileId,
      filepathComponents,
      description,
      author,
      parameters,
    },
    { getState, rejectWithValue }
  ) => {
    try {
      const { type, config } = getState().aircraft;
      await window.electronAPI.createParameterMergeRequest(
        type,
        config,
        filepathComponents,
        description,
        author,
        parameters
      );
      return { fileId };
    } catch (error) {
      window.electronAPI.logError(error.stack);
      return rejectWithValue({ error, fileId });
    }
  }
);
