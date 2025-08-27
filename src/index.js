import React from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.js";
import reportWebVitals from "./reportWebVitals.js";
import { Provider } from "react-redux";
import { ErrorBoundary } from "react-error-boundary";
import ErrorFallback from "./components/ErrorFallback.js";
import { configureStore } from "@reduxjs/toolkit";
import aircraftReducer, { resetAircraftState } from "./reducers/aircraft-reducer.js";
import autopilotReducer, {
  resetAutopilotState,
} from "./reducers/autopilot-reducer.js";
import commonAvionicsReducer, {
  resetCommonAvionicsState,
} from "./reducers/commonAvionics-reducer.js";
import packagesReducer from "./reducers/packages-reducer.js";
import parametersReducer, { resetParametersState } from "./reducers/parameters-reducer.js";
import rapidFlightMetadataReducer from "./reducers/rapidflight-metadata-reducer.js";
import { ThemeProvider, createTheme } from "@mui/material/styles/index.js";

export const store = configureStore({
  reducer: {
    aircraft: aircraftReducer,
    autopilot: autopilotReducer,
    commonAvionics: commonAvionicsReducer,
    packages: packagesReducer,
    parameters: parametersReducer,
    rapidFlightMetadata: rapidFlightMetadataReducer,
  },
});

const theme = createTheme();

const root = createRoot(document.getElementById("root"));
root.render(
  <ThemeProvider theme={theme}>
    <Provider store={store}>
      <ErrorBoundary
        FallbackComponent={ErrorFallback}
        onError={(error, errorInfo) => {
          // Log detailed error information to electron logs
          const errorDetails = [
            `Error: ${error.name}: ${error.message}`,
            `Stack: ${error.stack}`,
            `Component Stack: ${errorInfo.componentStack}`,
            `Time: ${new Date().toISOString()}`,
          ].join("\n");

          console.error("Application Error Boundary Caught:", errorDetails);

          // Send to electron for logging
          if (window.electronAPI && window.electronAPI.logError) {
            window.electronAPI.logError(`React Error Boundary: ${errorDetails}`);
          }
        }}
        onReset={() => {
          store.dispatch(resetAircraftState());
          store.dispatch(resetAutopilotState());
          store.dispatch(resetParametersState());
          store.dispatch(resetCommonAvionicsState());
        }}
      >
        <App />
      </ErrorBoundary>
    </Provider>
  </ThemeProvider>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
