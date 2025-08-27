// packages-slice.js
import { createSlice } from "@reduxjs/toolkit";
import { queryPackages } from "../services/packages-thunks.js";

const packagesSlice = createSlice({
  name: "packages",
  initialState: {
    packages: {},
    loading: false,
    error: null,
  },
  reducers: {
    resetPackagesState: (state) => {
      state.packages = {};
      state.loading = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(queryPackages.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(queryPackages.fulfilled, (state, action) => {
        const { packages } = action.payload;
        state.loading = false;
        // Merge all packageTypes from the returned packages object
        state.packages = { ...state.packages, ...packages };
      })
      .addCase(queryPackages.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { resetPackagesState } = packagesSlice.actions;
export default packagesSlice.reducer;
