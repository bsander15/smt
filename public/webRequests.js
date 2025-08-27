import axios from "axios";

const MGRAPH_CLIENT_ID = process.env.REACT_APP_MGRAPH_CLIENT_ID || process.env.MGRAPH_CLIENT_ID;
const MGRAPH_CLIENT_SECRET = process.env.REACT_APP_MGRAPH_CLIENT_SECRET || process.env.MGRAPH_CLIENT_SECRET;
const RELEASES_SITE_ID =
  "rapidflight.sharepoint.com,a6195238-dec8-4349-a5df-f0f5267fa14a,d991f677-b6d0-4434-8398-4a7c29a1390a";
let RELEASES_DRIVE_IDS = {};
let GITLAB_ACCESS_TOKEN = "";
let PLATFORMS = [];
const METADATA_DRIVE_ID =
  "b!OFIZpsjeSUOl3_D1Jn-hSnf2kdnQtjREg5hKfCmhOQpJQMkuZSNRQ4TMcDvoKaVJ";

const GITLAB_PROJECT_IDS = {
  params: "209",
};

// Dataverse Configuration (using same tenant/app as Microsoft Graph)
const DATAVERSE_ENVIRONMENT_URL = "https://orgee45789a.crm.dynamics.com";
const DATAVERSE_TABLE_NAME = "fltops_atprecords"; // API endpoint name (plural)

const MAX_RETRIES = 3;
const TIMEOUT_MS = 5000;

async function sendRequest({ method, url, payload, config, retries = 0 }) {
  let response;
  try {
    switch (method) {
      case "POST":
        response = await axios.post(url, payload, {
          ...config,
          timeout: TIMEOUT_MS,
        });
        break;
      case "GET":
        response = await axios.get(url, { ...config, timeout: TIMEOUT_MS });
        break;
      case "PUT":
        response = await axios.put(url, payload, {
          ...config,
          timeout: TIMEOUT_MS,
        });
        break;
      default:
        console.log("No case defined for this method");
    }
    return response;
  } catch (err) {
    if (retries < MAX_RETRIES) {
      console.log(`Failed to reach ${url} with error ${err}\nRetrying...`);
      retries++;
      return sendRequest({ method, url, payload, config, retries });
    } else {
      throw err;
    }
  }
}

async function getAccessToken({
  tenantId = "e4d0c4fa-aacb-4e06-9f0f-17e3b6babb05", // Default tenant
  clientId = MGRAPH_CLIENT_ID,
  clientSecret = MGRAPH_CLIENT_SECRET,
  scope = "https://graph.microsoft.com/.default"
} = {}) {
  const url = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;
  const payload = new URLSearchParams({
    client_id: clientId,
    scope: scope,
    client_secret: clientSecret,
    grant_type: "client_credentials",
  });
  const config = {
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
  };
  const response = await sendRequest({ method: "POST", url, payload, config });

  return response.data.access_token;
}

export async function fetchItemContent({
  url,
  driveKey,
  driveId,
  itemId,
  responseType = "json",
  accessToken,
}) {
  if (!accessToken) accessToken = await getAccessToken();
  if (!url) {
    driveId = driveId || RELEASES_DRIVE_IDS[driveKey];
    url = `https://graph.microsoft.com/v1.0/sites/${RELEASES_SITE_ID}/drives/${driveId}/items/${itemId}/content`;
  }
  const config = {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    responseType: responseType, // This assumes the content is in JSON format. Adjust if necessary.
  };
  const contentResponse = await sendRequest({ method: "GET", url, config });

  return contentResponse.data; // Returns the content of the file
}

async function queryPackageItems(accessToken, pkg, driveId) {
  const url = `https://graph.microsoft.com/v1.0/sites/${RELEASES_SITE_ID}/drives/${driveId}/items/${pkg.id}/children`;
  const config = {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  };
  const response = await sendRequest({ method: "GET", url, config });

  const items = await Promise.all(
    response.data.value.map(async (item) => {
      if (item.name === `build.info`) {
        const bulidInfo = await fetchItemContent({
          driveId,
          itemId: item.id,
          accessToken,
        });
        const lines = bulidInfo.split("\n");
        for (let line of lines) {
          if (line.startsWith("Commit SHA:")) {
            pkg.commit_sha = line.split("Commit SHA:")[1].trim().slice(0, 8);
          } else if (line.startsWith("COMMIT_TAG:")) {
            pkg.commit_tag = line.split("COMMIT_TAG:")[1].trim();
          }
        }
      } else if (item.name === "fileList.json") {
        const fileList = await fetchItemContent({
          driveId,
          itemId: item.id,
          accessToken,
        });
        pkg.fileList = fileList;
      }
      return { name: item.name, id: item.id };
    })
  );

  return {
    ...pkg,
    items,
  };
}

async function queryDrive({accessToken, driveId, aircraftFamily }) {
  const url = `https://graph.microsoft.com/v1.0/sites/${RELEASES_SITE_ID}/drives/${driveId}/root/children`;
  const config = {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  };
  const response = await sendRequest({ method: "GET", url, config });
  const items = response.data.value || [];
  const filteredItems = items //COMMENTED OUT .filter for folder, !firmware, !parameters bc I think structure changed and not necessarry
    .filter((item) => {
      const itemFamily = item.name.split("-")[1];
      return itemFamily.toLowerCase() === aircraftFamily.toLowerCase() || itemFamily.toLowerCase() === "common";
    })
    .sort((a, b) => new Date(b.createdDateTime) - new Date(a.createdDateTime));

  // Find index of latest flight-ready item (contains TST or REL but not EXP)
  const latestFlightReadyIndex = filteredItems.findIndex(item => {
    const name = item.name.toUpperCase();
    return (name.includes("TST") || name.includes("REL"));
  });

  return filteredItems.map((item, index) => ({
    id: item.id,
    number: item.name,
    name: item.name,
    createdDateTime: item.createdDateTime,
    createdDate: new Date(item.createdDateTime).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    latest: index === 0,
    latestFlightReady: index === latestFlightReadyIndex,
  }));
}

function extractPackageChanges(releaseNotes) {
  // Remove the initial header line if it starts with # Release Notes
  releaseNotes = releaseNotes.replace(/^# Release Notes.*\n+/m, "");

  // Regex to match each version section with the version, including optional suffixes
  const releaseRegex =
    /^#\s*(\d+\.\d+(?:-[^\s]+)?)\s*\n([\s\S]*?)(?=^#\s*\d+\.\d+(?:-[^\s]+)?\s*$|^$)/gm;

  const changes = {};

  let match;

  while ((match = releaseRegex.exec(releaseNotes)) !== null) {
    const version = match[1].trim();
    const content = match[2].trim();

    // Store the content under the version key
    changes[version] = content;
  }

  return changes;
}

export async function getPackages(pkgTypes, aircraftType, aircraftConfig) {
  const accessToken = await getAccessToken();
  const platformConfig = PLATFORMS.find(
    (platform) => platform.type === aircraftType && platform.config === aircraftConfig
  );
  const aircraftFamily = platformConfig?.family;
  // Step 1: Fetch all packages for all package types in parallel
  const allPackagesPromises = pkgTypes.map(async (pkgType) => {
    const driveId = RELEASES_DRIVE_IDS[pkgType];
    let packages = await queryDrive({accessToken, driveId, aircraftFamily});
    // Query package items in parallel and add packageType and family
    packages = await Promise.all(
      packages.map(async (pkg) => {
        pkg = await queryPackageItems(accessToken, pkg, driveId);
        pkg.packageType = pkgType;
        return pkg;
      })
    );

    return { packageType: pkgType, driveId, packages };
  });

  const allPackageResults = await Promise.all(allPackagesPromises);

  // Step 2: Extract all unique release notes IDs across all package types
  const releaseNotesIds = new Set();
  const packagesByReleaseNotes = new Map(); // Map release notes IDs to packages

  allPackageResults.forEach(({ packageType, driveId, packages }) => {
    // Filter and sort once
    const commonPackages = packages
      .filter(pkg => pkg.name.toLowerCase().includes("common"))
      .sort((a, b) => new Date(b.createdDateTime) - new Date(a.createdDateTime));

    const familyPackages = packages
      .filter(pkg => {
        const pkgFamily = pkg.name.split("-")[1];
        return pkgFamily.toLowerCase() === aircraftFamily.toLowerCase();
      })
      .sort((a, b) => new Date(b.createdDateTime) - new Date(a.createdDateTime));

    const latestCommonPackage = commonPackages[0];
    const latestFamilyPackage = familyPackages[0];

    // Get release notes IDs
    const commonReleaseNotesItemId = latestCommonPackage?.items.find((item) =>
      item.name.includes("ReleaseNotes")
    )?.id;
    const familyReleaseNotesItemId = latestFamilyPackage?.items.find((item) =>
      item.name.includes("ReleaseNotes")
    )?.id;

    // Create unique key for this combination of release notes
    const releaseNotesKey = `${commonReleaseNotesItemId || 'none'}-${familyReleaseNotesItemId || 'none'}-${driveId}`;
    
    if (commonReleaseNotesItemId) releaseNotesIds.add(`${driveId}:${commonReleaseNotesItemId}`);
    if (familyReleaseNotesItemId) releaseNotesIds.add(`${driveId}:${familyReleaseNotesItemId}`);

    // Group packages by their release notes configuration
    if (!packagesByReleaseNotes.has(releaseNotesKey)) {
      packagesByReleaseNotes.set(releaseNotesKey, {
        commonReleaseNotesItemId,
        familyReleaseNotesItemId,
        driveId,
        packageGroups: []
      });
    }
    packagesByReleaseNotes.get(releaseNotesKey).packageGroups.push({ packageType, packages });
  });

  // Step 3: Fetch all unique release notes in parallel
  const releaseNotesPromises = Array.from(releaseNotesIds).map(async (idKey) => {
    const [driveId, itemId] = idKey.split(':');
    const content = await fetchItemContent({
      driveId,
      itemId,
      accessToken,
      responseType: "text",
    });
    return { idKey, content };
  });

  const releaseNotesResults = await Promise.all(releaseNotesPromises);
  const releaseNotesCache = new Map();
  releaseNotesResults.forEach(({ idKey, content }) => {
    releaseNotesCache.set(idKey, content);
  });

  // Step 4: Process packages with cached release notes
  const packagesObject = {};
  
  for (const [releaseNotesKey, config] of packagesByReleaseNotes) {
    const { commonReleaseNotesItemId, familyReleaseNotesItemId, driveId, packageGroups } = config;

    // Get cached release notes
    const commonReleaseNotes = commonReleaseNotesItemId 
      ? releaseNotesCache.get(`${driveId}:${commonReleaseNotesItemId}`) || ""
      : "";
    const familyReleaseNotes = familyReleaseNotesItemId 
      ? releaseNotesCache.get(`${driveId}:${familyReleaseNotesItemId}`) || ""
      : "";

    const releaseNotes = commonReleaseNotes + "\n" + familyReleaseNotes;
    const packageChanges = extractPackageChanges(releaseNotes);

    // Apply changes to all package groups sharing these release notes
    packageGroups.forEach(({ packageType, packages }) => {
      packagesObject[packageType] = packages.map((pkg) => {
        const parts = pkg.name.split("-");
        const pkgNameNoPhase = `${parts[0]}-${parts[1]}`;
        pkg.changes = packageChanges[pkgNameNoPhase];
        return pkg;
      });
    });
  }

  return packagesObject;
}

export async function getRapidFlightMetadata() {
  const accessToken = await getAccessToken();
  const driveUrl = `https://graph.microsoft.com/v1.0/sites/${RELEASES_SITE_ID}/drives/${METADATA_DRIVE_ID}/root/children`;
  const config = {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  };
  const response = await sendRequest({ method: "GET", url: driveUrl, config });
  const metadataId = response.data.value.find(
    (item) => item.name === "rapidflight-metadata.json"
  )?.id;

  const contentUrl = `https://graph.microsoft.com/v1.0/sites/${RELEASES_SITE_ID}/drives/${METADATA_DRIVE_ID}/items/${metadataId}/content`;
  const metadataJson = await fetchItemContent({
    url: contentUrl,
    accessToken: accessToken,
  });

  RELEASES_DRIVE_IDS = metadataJson.releasesDriveIds;
  PLATFORMS = metadataJson.platforms;
  GITLAB_ACCESS_TOKEN = process.env.REACT_APP_GITLAB_ACCESS_TOKEN || process.env.GITLAB_ACCESS_TOKEN || metadataJson.gitlabToken;
  return metadataJson;
}

export async function createMergeRequest(
  project,
  sourceBranch,
  title,
  description
) {
  const url = `https://gitlab.rapidflight.aero/api/v4/projects/${GITLAB_PROJECT_IDS[project]}/merge_requests`;
  const payload = {
    source_branch: sourceBranch,
    target_branch: "main",
    title,
    description,
  };
  const config = {
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${GITLAB_ACCESS_TOKEN}`,
    },
  };
  const response = await sendRequest({ method: "POST", url, payload, config });

  if (response.status !== 201) {
    throw new Error("Failed to create merge request");
  }
}

// SharePoint folder and file management functions

/**
 * Get folder ID by path
 * @param {string} siteId - SharePoint site ID
 * @param {string} driveId - Drive ID
 * @param {string} folderPath - Path to the folder (e.g., "Reports/ATP")
 * @param {string} accessToken - Access token
 * @returns {Promise<string|null>} Folder ID or null if not found
 */
async function getFolderId(siteId, driveId, folderPath, accessToken) {
  try {
    const url = `https://graph.microsoft.com/v1.0/sites/${siteId}/drives/${driveId}/root:/${folderPath}`;
    const config = {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    };
    const response = await sendRequest({ method: "GET", url, config });
    return response.data.id;
  } catch (error) {
    console.log(`Folder ${folderPath} not found:`, error.message);
    return null;
  }
}

/**
 * Create a folder in SharePoint
 * @param {string} siteId - SharePoint site ID  
 * @param {string} driveId - Drive ID
 * @param {string} folderName - Name of the folder to create
 * @param {string} parentFolderPath - Path to parent folder (optional)
 * @param {string} accessToken - Access token
 * @returns {Promise<string|null>} Created folder ID or null if failed
 */
export async function createSharePointFolder(siteId, driveId, folderName, parentFolderPath = null, accessToken = null) {
  if (!accessToken) accessToken = await getAccessToken();

  try {
    let url;
    if (parentFolderPath) {
      const parentFolderId = await getFolderId(siteId, driveId, parentFolderPath, accessToken);
      if (!parentFolderId) {
        throw new Error(`Parent folder ${parentFolderPath} not found`);
      }
      url = `https://graph.microsoft.com/v1.0/sites/${siteId}/drives/${driveId}/items/${parentFolderId}/children`;
    } else {
      url = `https://graph.microsoft.com/v1.0/sites/${siteId}/drives/${driveId}/root/children`;
    }

    const folderData = {
      name: folderName,
      folder: {},
      "@microsoft.graph.conflictBehavior": "rename",
    };

    const config = {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    };

    const response = await sendRequest({ 
      method: "POST", 
      url, 
      payload: folderData, 
      config 
    });

    if (response.status === 201) {
      console.log(`Folder '${folderName}' created successfully`);
      return response.data.id;
    } else {
      console.error("Failed to create folder:", response.data);
      return null;
    }
  } catch (error) {
    console.error(`Error creating folder '${folderName}':`, error);
    return null;
  }
}

/**
 * Internal SharePoint file upload helper
 * @param {string} siteId - SharePoint site ID
 * @param {string} driveId - Drive ID  
 * @param {string} folderPath - Path to the target folder
 * @param {string} filename - Name of the file
 * @param {Blob|ArrayBuffer|string} fileContents - File content
 * @param {string} contentType - Content type (e.g., "application/pdf")
 * @param {string} accessToken - Access token
 * @returns {Promise<boolean>} Success status
 */
async function uploadFileToSharePointInternal(siteId, driveId, folderPath, filename, fileContents, contentType, accessToken = null) {
  if (!accessToken) accessToken = await getAccessToken();

  try {
    // Get or create folder
    let folderId = await getFolderId(siteId, driveId, folderPath, accessToken);
    
    if (!folderId) {
      // Create the folder directly in the document library root
      folderId = await createSharePointFolder(siteId, driveId, folderPath, null, accessToken);
      if (!folderId) {
        throw new Error(`Failed to create folder: ${folderPath}`);
      }
    }

    // Check if file already exists
    try {
      const existingFileUrl = `https://graph.microsoft.com/v1.0/sites/${siteId}/drives/${driveId}/items/${folderId}:/${filename}`;
      const existingFileConfig = {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      };
      await sendRequest({ method: "GET", url: existingFileUrl, config: existingFileConfig });
      console.log(`File '${filename}' already exists`);
      return false;
    } catch (error) {
      // File doesn't exist, proceed with upload
    }

    // Upload file
    const uploadUrl = `https://graph.microsoft.com/v1.0/sites/${siteId}/drives/${driveId}/items/${folderId}:/${filename}:/content`;
    const config = {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": contentType,
      },
    };

    const response = await sendRequest({ 
      method: "PUT", 
      url: uploadUrl, 
      payload: fileContents, 
      config 
    });

    if (response.status === 201) {
      console.log(`File '${filename}' uploaded successfully`);
      return true;
    } else {
      console.error("Failed to upload file:", response.data);
      return false;
    }
  } catch (error) {
    console.error(`Error uploading file '${filename}':`, error);
    return false;
  }
}

/**
 * Upload file to SharePoint with flexible folder structure
 * @param {string} folderPath - Path for the target folder (e.g., "ATP-Reports/record-123")
 * @param {string} filename - Name of the file
 * @param {Blob|ArrayBuffer|string} fileContents - File content
 * @param {string} contentType - Content type (e.g., "application/pdf")
 * @param {string} siteId - SharePoint site ID (optional, defaults to RELEASES_SITE_ID)
 * @param {string} driveId - Drive ID (optional, defaults to METADATA_DRIVE_ID)
 * @returns {Promise<{success: boolean, message: string, sharePointUrl?: string}>}
 */
export async function uploadFileToSharePoint(folderPath, filename, fileContents, contentType, siteId = null, driveId = null) {
  try {
    console.log(`Uploading file ${filename} to SharePoint folder ${folderPath}...`);
    
    // Use default site and drive if not specified
    const targetSiteId = siteId || RELEASES_SITE_ID;
    const targetDriveId = driveId || METADATA_DRIVE_ID;
    
    const success = await uploadFileToSharePointInternal(
      targetSiteId,
      targetDriveId,
      folderPath,
      filename,
      fileContents,
      contentType
    );

    if (success) {
      // Construct SharePoint URL for the uploaded file
      const sharePointUrl = `https://rapidflight.sharepoint.com/sites/rapidflight/_layouts/15/Doc.aspx?sourcedoc=${encodeURIComponent(filename)}&file=${encodeURIComponent(filename)}`;
      
      return {
        success: true,
        message: `File uploaded to SharePoint successfully`,
        sharePointUrl: sharePointUrl
      };
    } else {
      return {
        success: false,
        message: "Failed to upload file to SharePoint"
      };
    }
  } catch (error) {
    console.error(`Error uploading file ${filename} to SharePoint:`, error);
    return {
      success: false,
      message: `Failed to upload file: ${error.message}`
    };
  }
}

// Helper function to safely get nested values
const getSafeValue = (obj, path, defaultValue = null) => {
  try {
    return path.split('.').reduce((current, key) => current?.[key], obj) ?? defaultValue;
  } catch {
    return defaultValue;
  }
};

// Transform ATP summary data for Dataverse (Production version)
function transformAtpDataForDataverse(summaryData) {
  const now = new Date();
  
  // Helper function to get step result as Boolean
  const getStepResult = (stepName) => {
    const step = summaryData.stepResults?.find(s => 
      s.stepName.toLowerCase().includes(stepName.toLowerCase())
    );
    return step?.result === "pass";
  };
  
  // Helper function to safely convert to number (for Integer/Decimal fields)
  const toNumber = (value) => {
    if (value === null || value === undefined || value === '') return null;
    const num = Number(value);
    return isNaN(num) ? null : num;
  };
  
  const payload = {
    // Date (DateTime field)
    fltops_date: now.toISOString(),
    
    // Ardupilot Firmware Information (String fields)
    fltops_ardupilotfirmware: getSafeValue(summaryData, 'verificationData.firmware.RfArdupilot.version'),
    fltops_ardupilothash: getSafeValue(summaryData, 'verificationData.firmware.RfArdupilot.hash'),
    
    // LuaScripts fields - REMOVED (don't exist in Dataverse schema)
    // fltops_luascriptsfirmware: getSafeValue(summaryData, 'verificationData.firmware.LuaScripts.version'),
    // fltops_luascriptshash: getSafeValue(summaryData, 'verificationData.firmware.LuaScripts.hash'),
    
    // Module Firmware Information (String fields)
    fltops_adufirmware: getSafeValue(summaryData, 'verificationData.firmware.AirDataModule.version'),
    fltops_aduhash: getSafeValue(summaryData, 'verificationData.firmware.AirDataModule.hash'),
    fltops_powercontrollerfirmware: getSafeValue(summaryData, 'verificationData.firmware.PowerController.version'),
    fltops_powercontrollerhash: getSafeValue(summaryData, 'verificationData.firmware.PowerController.hash'),
    fltops_vmsfirmware: getSafeValue(summaryData, 'verificationData.firmware.VmsController.version'),
    fltops_vmshash: getSafeValue(summaryData, 'verificationData.firmware.VmsController.hash'),
    
    // Test Results (Boolean fields) - Pass/Fail from step results
    fltops_surfacedeflectiontest: getStepResult("surfaces"),
    fltops_gpstest: getStepResult("sensors"), 
    fltops_compasstest: getStepResult("sensors"),
    fltops_adutest: getStepResult("sensors"),
    // fltops_esctemptest: getStepResult("motor"), // REMOVED (doesn't exist in Dataverse schema)
    
    // GPS Data - Integer and Decimal fields
    fltops_gpsnumsats: toNumber(getSafeValue(summaryData, 'verificationData.sensors.satelliteCount')), // Integer
    fltops_gpshdop: toNumber(getSafeValue(summaryData, 'verificationData.sensors.hdop')), // Decimal
    
    // EKF Data (Decimal fields) - from motor test verification
    fltops_ekfvelocitypeak: toNumber(getSafeValue(summaryData, 'verificationData.motor.maximums.ekf.velocityVariance')),
    fltops_ekfvelocityavg: toNumber(getSafeValue(summaryData, 'verificationData.motor.averages.ekf.velocityVariance')),
    fltops_ekfpositionhorizpeak: toNumber(getSafeValue(summaryData, 'verificationData.motor.maximums.ekf.horizontalPositionVariance')),
    fltops_ekfpositionhorizavg: toNumber(getSafeValue(summaryData, 'verificationData.motor.averages.ekf.horizontalPositionVariance')),
    fltops_ekfpositionvertpeak: toNumber(getSafeValue(summaryData, 'verificationData.motor.maximums.ekf.verticalPositionVariance')),
    fltops_ekfpositionvertavg: toNumber(getSafeValue(summaryData, 'verificationData.motor.averages.ekf.verticalPositionVariance')),
    fltops_ekfcompasspeak: toNumber(getSafeValue(summaryData, 'verificationData.motor.maximums.ekf.compassVariance')),
    fltops_ekfcompassavg: toNumber(getSafeValue(summaryData, 'verificationData.motor.averages.ekf.compassVariance')),
    
    // Vibration Data (Decimal fields) - from motor test verification
    fltops_vibexpeak: toNumber(getSafeValue(summaryData, 'verificationData.motor.maximums.vibration.x')),
    fltops_vibexavg: toNumber(getSafeValue(summaryData, 'verificationData.motor.averages.vibration.x')),
    fltops_vibeypeak: toNumber(getSafeValue(summaryData, 'verificationData.motor.maximums.vibration.y')),
    fltops_vibeyavg: toNumber(getSafeValue(summaryData, 'verificationData.motor.averages.vibration.y')),
    fltops_vibezpeak: toNumber(getSafeValue(summaryData, 'verificationData.motor.maximums.vibration.z')),
    fltops_vibezavg: toNumber(getSafeValue(summaryData, 'verificationData.motor.averages.vibration.z')),
    
    // System Data
    fltops_batteryvoltage: toNumber(getSafeValue(summaryData, 'verificationData.system.batteryVoltage')), // Decimal
    fltops_weightlbs: String(getSafeValue(summaryData, 'vehicleWeight') || ''), // String field - convert to string
    fltops_cglocation: toNumber(getSafeValue(summaryData, 'vehicleCg')), // Decimal field
    
    // Aircraft Information (lookup field using @odata.bind syntax)
    "fltops_Aircraft@odata.bind": `/fltops_aircrafts(fltops_serialnumber='${getSafeValue(summaryData, 'aircraftSerial')}')`
    
    // Note: SharePoint folder URL will be updated separately after folder creation
    // Note: Removed non-existent fields (luascripts, esctemptest) based on actual Dataverse schema
  };
  console.log("Payload: ", payload);
  return payload;
}


// Helper function to create aircraft record if it doesn't exist
async function createAircraftIfNeeded(aircraftSerial, aircraftName, accessToken) {
  if (!aircraftSerial || !aircraftSerial.trim()) {
    console.log("No aircraft serial provided, skipping aircraft creation");
    return false;
  }

  // Declare variables outside try block for error handling access
  const aircraftUrl = `${DATAVERSE_ENVIRONMENT_URL}/api/data/v9.2/fltops_aircrafts`;
  const aircraftPayload = {
    fltops_serialnumber: aircraftSerial.trim()
  };
  
  // Add aircraft model lookup if aircraft name is provided and valid
  if (aircraftName) {
    // URL encode the aircraft name for the lookup (critical for special characters like hyphens)
    const encodedAircraftName = encodeURIComponent(aircraftName.trim());
    // CORRECT: EntitySetName is fltops_aircraftmodelses, field is fltops_modelname
    aircraftPayload["fltops_AircraftModel@odata.bind"] = `/fltops_aircraftmodelses(fltops_modelname='${encodedAircraftName}')`;
    console.log(`Including aircraft model lookup: ${aircraftName} (encoded: ${encodedAircraftName})`);
  } else {
    console.log(`Aircraft name '${aircraftName}' is not valid for model lookup, creating aircraft without model`);
  }
  
  const aircraftConfig = {
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "OData-MaxVersion": "4.0",
      "OData-Version": "4.0",
    },
  };

  try {
    console.log(`Creating aircraft record for serial: ${aircraftSerial}, model: ${aircraftName}`);
    
    const aircraftResponse = await sendRequest({
      method: "POST",
      url: aircraftUrl,
      payload: aircraftPayload,
      config: aircraftConfig
    });
    
    console.log(`Successfully created aircraft record for serial: ${aircraftSerial}`);
    return true;
    
  } catch (aircraftError) {
    console.error(`Failed to create aircraft record for serial ${aircraftSerial}:`, aircraftError);
    console.error("Aircraft creation payload was:", JSON.stringify(aircraftPayload, null, 2));
    
    // Log detailed error information
    if (aircraftError.response) {
      console.error("Response status:", aircraftError.response.status);
      console.error("Response data:", JSON.stringify(aircraftError.response.data, null, 2));
    }
    
    // Check if aircraft already exists (might be a duplicate key error)
    if (aircraftError.response?.status === 400) {
      const errorMessage = aircraftError.response?.data?.error?.message || "";
      if (errorMessage.toLowerCase().includes("duplicate") || 
          errorMessage.toLowerCase().includes("already exists")) {
        console.log(`Aircraft with serial ${aircraftSerial} already exists`);
        return true; // Aircraft exists, so we can proceed
      }
      
      // Check if it's a model lookup error
      if (errorMessage.toLowerCase().includes("does not exist") && 
          errorMessage.toLowerCase().includes("aircraftmodel")) {
        console.log(`Aircraft model '${aircraftName}' not found, creating aircraft without model...`);
        
        // Retry without the model lookup
        const simpleAircraftPayload = {
          fltops_serialnumber: aircraftSerial.trim()
        };
        
        try {
          const retryResponse = await sendRequest({
            method: "POST",
            url: aircraftUrl,
            payload: simpleAircraftPayload,
            config: aircraftConfig
          });
          
          console.log(`Successfully created aircraft record without model for serial: ${aircraftSerial}`);
          return true;
          
        } catch (retryError) {
          console.error("Failed to create aircraft even without model:", retryError);
          throw new Error(`Failed to create aircraft record: ${retryError.message}`);
        }
      }
    }
    
    throw new Error(`Failed to create aircraft record: ${aircraftError.message}`);
  }
}

// Upload ATP summary to Dataverse
export async function uploadAtpSummary(summaryData) {
  try {
    console.log("Getting Dataverse access token...");
    const accessToken = await getAccessToken({
      scope: `${DATAVERSE_ENVIRONMENT_URL}/.default`
    });
    
    console.log("Transforming ATP data for Dataverse...");
    const dataverseData = transformAtpDataForDataverse(summaryData);
    
    const url = `${DATAVERSE_ENVIRONMENT_URL}/api/data/v9.2/${DATAVERSE_TABLE_NAME}`;
    const config = {
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "OData-MaxVersion": "4.0",
        "OData-Version": "4.0",
      },
    };
    
    console.log("Sending ATP summary to Dataverse...");
    
    try {
      // First attempt to upload ATP summary
      const response = await sendRequest({ 
        method: "POST", 
        url, 
        payload: dataverseData, 
        config 
      });
      
      // Extract the record ID from the response headers
      const recordId = response.headers["odata-entityid"]?.split("(")[1]?.split(")")[0];
      
      return {
        success: true,
        recordId: recordId,
        message: "ATP summary uploaded successfully to Dataverse",
      };
      
    } catch (firstAttemptError) {
      // Check if error is due to missing aircraft reference
      const errorMessage = firstAttemptError.response?.data?.error?.message || "";
      const isAircraftNotFoundError = errorMessage.toLowerCase().includes("does not exist") && 
                                     errorMessage.toLowerCase().includes("fltops_aircraft");
      
      if (firstAttemptError.response?.status === 404 && isAircraftNotFoundError) {
        console.log("Aircraft not found, attempting to create aircraft record first...");
        
        // Extract aircraft serial and name from the summary data
        const aircraftSerial = getSafeValue(summaryData, 'aircraftSerial');
        const aircraftName = getSafeValue(summaryData, 'aircraftName');
        
        // Create aircraft record
        await createAircraftIfNeeded(aircraftSerial, aircraftName, accessToken);
        
        // Retry ATP summary upload
        console.log("Retrying ATP summary upload after creating aircraft...");
        const retryResponse = await sendRequest({ 
          method: "POST", 
          url, 
          payload: dataverseData, 
          config 
        });
        
        // Extract the record ID from the response headers
        const recordId = retryResponse.headers["odata-entityid"]?.split("(")[1]?.split(")")[0];
        
        return {
          success: true,
          recordId: recordId,
          message: "ATP summary uploaded successfully to Dataverse (aircraft record created)",
        };
      } else {
        // Re-throw the original error if it's not aircraft-related
        throw firstAttemptError;
      }
    }
    
  } catch (error) {
    console.error("Error uploading ATP summary to Dataverse:", error);
    
    // Provide more specific error messages
    if (error.response?.status === 401) {
      throw new Error("Authentication failed. Please check Dataverse credentials.");
    } else if (error.response?.status === 403) {
      throw new Error("Permission denied. Please check Dataverse permissions.");
    } else if (error.response?.status === 404) {
      throw new Error(`Dataverse table '${DATAVERSE_TABLE_NAME}' not found.`);
    } else if (error.response?.data?.error) {
      throw new Error(`Dataverse error: ${error.response.data.error.message}`);
    } else {
      throw new Error(`Failed to upload ATP summary: ${error.message}`);
    }
  }
}