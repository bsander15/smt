import { createAsyncThunk } from "@reduxjs/toolkit";

export const getRapidFlightMetadata = createAsyncThunk(
    "rapidFlightMetadata/getRapidFlightMetadata",
    async (_, { rejectWithValue }) => {
        try {
        const metadata = await window.electronAPI.getRapidFlightMetadata();
        return metadata;
        } catch (error) {
        window.electronAPI.logError(error.stack);
        return rejectWithValue(error.message);
        }
    }
    );