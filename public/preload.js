const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  logInfo: (infoMessage) => ipcRenderer.send("log-info", infoMessage),
  logError: (errorMessage) => ipcRenderer.send("log-error", errorMessage),
  openDirectoryDialog: () => ipcRenderer.invoke("open-directory-dialog"),
  setAircraftMetadata: (metadata) =>
    ipcRenderer.invoke("set-aircraft-metadata", metadata),
  onAutopilotTimeout: (callback) =>
    ipcRenderer.on("autopilot-timeout", callback),
  connectToAutopilot: () => ipcRenderer.invoke("connect-to-autopilot"),
  getAutopilotVersion: () => ipcRenderer.invoke("get-autopilot-version"),
  disconnectFromAutopilot: () =>
    ipcRenderer.invoke("disconnect-from-autopilot"),
  rebootAutopilot: () => ipcRenderer.invoke("reboot-autopilot"),
  queryPackages: (packageTypes, aircraftType, aircraftConfig) =>
    ipcRenderer.invoke("query-packages", packageTypes, aircraftType, aircraftConfig),
  deleteLuaScripts: (luaScripts) =>
    ipcRenderer.invoke("delete-lua-scripts", luaScripts),
  uploadPackage: ({ zipId, pkgPath, pkgMetadata, aircraftMetadata }) =>
    ipcRenderer.invoke("upload-package", {
      zipId,
      pkgPath,
      pkgMetadata,
      aircraftMetadata,
    }),
      downloadPackageFile: ({ pkgType, items, packageNumber }) =>
        ipcRenderer.invoke("download-package-file", {
          pkgType,
          items,
          packageNumber,
        }),
        onUploadProgress: (callback) => ipcRenderer.on("upload-progress", callback),
        downloadAutopilotFiles: (files) =>
          ipcRenderer.invoke("download-autopilot-files", files),
        listAutopilotDirectory: (path) =>
          ipcRenderer.invoke("list-autopilot-directory", path),
        resetSessions: () => ipcRenderer.invoke("reset-sessions"),
  syncParameterRepo: (authToken) =>
    ipcRenderer.invoke("sync-parameter-repo", authToken),
  getParameterFiles: (aircraftType, aircraftConfig) =>
    ipcRenderer.invoke("get-parameter-files", aircraftType, aircraftConfig),
  getParametersFromFile: (aircraftType, aircraftConfig, filepathComponents) =>
    ipcRenderer.invoke(
      "get-parameters-from-file",
      aircraftType,
      aircraftConfig,
      filepathComponents
    ),
  downloadParameters: () => ipcRenderer.invoke("download-parameters"),
  uploadParameters: (parameters) =>
    ipcRenderer.invoke("upload-parameters", parameters),
  onUploadParametersProgress: (callback) =>
    ipcRenderer.on("upload-parameters-progress", callback),
  commitOnboardParameters: (
    aircraftType,
    aircraftConfig,
    aircraftSn,
    commitMessge,
    parameters
  ) =>
    ipcRenderer.invoke(
      "commit-onboard-parameters",
      aircraftType,
      aircraftConfig,
      aircraftSn,
      commitMessge,
      parameters
    ),
    getRapidFlightMetadata: () => ipcRenderer.invoke("get-rapidflight-metadata"),
  createParameterMergeRequest: (
    aircraftType,
    aircraftConfig,
    filepathComponents,
    description,
    author,
    parameters
  ) =>
    ipcRenderer.invoke(
      "create-parameter-merge-request",
      aircraftType,
      aircraftConfig,
      filepathComponents,
      description,
      author,
      parameters
    ),
    manualControl: (axis, value) =>
      ipcRenderer.invoke("manual-control", axis, value),
    arm: () => ipcRenderer.invoke("arm"),
  disarm: () => ipcRenderer.invoke("disarm"),
  onModuleVersion: (callback) => ipcRenderer.on("module-version", callback),
  onAttitude: (callback) => ipcRenderer.on("attitude", callback),
  onGpsRawInt: (callback) => ipcRenderer.on("gps-raw-int", callback),
  onVfrHud: (callback) => ipcRenderer.on("vfr-hud", callback),
  onSysStatus: (callback) => ipcRenderer.on("sys-status", callback),
  onEkfStatusReport: (callback) => ipcRenderer.on("ekf-status-report", callback),
  onVibration: (callback) => ipcRenderer.on("vibration", callback),
  setMode: (mode) => ipcRenderer.invoke("set-mode", mode),
  onHeartbeatData: (callback) => ipcRenderer.on("heartbeat-data", callback),
  
  // Cleanup functions for event listeners
  offAutopilotTimeout: (callback) => ipcRenderer.removeListener("autopilot-timeout", callback),
  offModuleVersion: (callback) => ipcRenderer.removeListener("module-version", callback),
  offUploadProgress: (callback) => ipcRenderer.removeListener("upload-progress", callback),
  offUploadParametersProgress: (callback) => ipcRenderer.removeListener("upload-parameters-progress", callback),
  offAttitude: (callback) => ipcRenderer.removeListener("attitude", callback),
  offGpsRawInt: (callback) => ipcRenderer.removeListener("gps-raw-int", callback),
  offVfrHud: (callback) => ipcRenderer.removeListener("vfr-hud", callback),
  offSysStatus: (callback) => ipcRenderer.removeListener("sys-status", callback),
  offEkfStatusReport: (callback) => ipcRenderer.removeListener("ekf-status-report", callback),
  offVibration: (callback) => ipcRenderer.removeListener("vibration", callback),
  offHeartbeatData: (callback) => ipcRenderer.removeListener("heartbeat-data", callback),
  offAppUpdateDownloaded: (callback) => ipcRenderer.removeListener("app-update-downloaded", callback),
  offError: (callback) => ipcRenderer.removeListener("error", callback),

  checkForUpdate: (authToken) =>
    ipcRenderer.invoke("check-for-update", authToken),
  onAppUpdateDownloaded: (callback) =>
    ipcRenderer.on("app-update-downloaded", callback),
  updateApp: () => ipcRenderer.invoke("update-app"),
  onError: (callback) => ipcRenderer.on("error", callback),
  sendAtpSummary: (summaryData) =>
    ipcRenderer.invoke("send-atp-summary", summaryData),
  uploadFileToSharePoint: (folderPath, filename, fileContents, contentType, siteId, driveId) =>
    ipcRenderer.invoke("upload-file-to-sharepoint", folderPath, filename, fileContents, contentType, siteId, driveId),
});
