import { createAsyncThunk } from "@reduxjs/toolkit";

export const queryPackages = createAsyncThunk(
  "packages/queryPackages",
  async (pkgTypes, { rejectWithValue, getState }) => {
    try {
      console.log("queryPackages", pkgTypes);
      const aircraftType = getState().aircraft.type;
      const aircraftConfig = getState().aircraft.config;
      const packages = await window.electronAPI.queryPackages(
        pkgTypes,
        aircraftType,
        aircraftConfig
      );
      return { pkgTypes, packages };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);
