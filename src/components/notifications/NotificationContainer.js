import React, { useState, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import PendingNotification from "./PendingNotification.js";
import SuccessfulNotification from "./SuccessfulNotification.js";
import FailedNotification from "./FailedNotification.js";
import { setMetadataSaved, setSerialNumberMissing, setComponentNotSerialized, setFirmwareRegistrationFailed } from "../../reducers/aircraft-reducer.js";
import {
  setPushFailed,
  setPullFailed,
  setMergeRequestCreated,
  setMergeRequestFailed,
  setOnboardCommitSuccess,
  setOnboardCommitFailed,
} from "../../reducers/parameters-reducer.js";

export default function NotificationContainer() {
  const { metadataPending, metadataSaved, serialNumberMissing, componentNotSerialized, firmwareRegistrationFailed } = useSelector(
    (state) => state.aircraft
  );
  const {
    pushFailed,
    pullFailed,
    mergeRequestPending,
    mergeRequestCreated,
    mergeRequestFailed,
    onboardCommitSuccess,
    onboardCommitFailed,
    onboardDownloadPending,
  } = useSelector((state) => state.parameters);
  const dispatch = useDispatch();

  const [notifications, setNotifications] = useState([]);

  const removeNotification = (notification) => {
    setNotifications((prev) => prev.filter((notif) => notif !== notification));
  };

  useEffect(() => {
    const addTimedNotification = (Component, props) => {
      const newNotification = (
        <Component
          {...props}
          key={Date.now()}
          removeNotification={() => removeNotification(newNotification)}
        />
      );
      setNotifications((prev) => [newNotification, ...prev]);
    };

    if (metadataSaved) {
      addTimedNotification(SuccessfulNotification, {
        title: "Aircraft Metadata Saved",
      });
      dispatch(setMetadataSaved(false));
    }

    // Serial number warning notifications
    if (serialNumberMissing) {
      addTimedNotification(FailedNotification, {
        title: "Serial Number Missing",
        message: "Aircraft serial number not available. Firmware uploaded but registration skipped.",
      });
      dispatch(setSerialNumberMissing(false));
    }

    if (componentNotSerialized) {
      addTimedNotification(FailedNotification, {
        title: "Component Not Serialized",
        message: "Component serial number not found. Firmware uploaded but registration skipped.",
      });
      dispatch(setComponentNotSerialized(false));
    }

    if (firmwareRegistrationFailed) {
      addTimedNotification(FailedNotification, {
        title: "Firmware Registration Failed",
        message: "Firmware uploaded successfully but failed to register version.",
      });
      dispatch(setFirmwareRegistrationFailed(false));
    }

    if (pushFailed) {
      addTimedNotification(FailedNotification, {
        title: "Parameter Push Failed",
        message: "Check your internet connection and retry",
      });
      dispatch(setPushFailed(false));
    }

    if (pullFailed) {
      addTimedNotification(FailedNotification, {
        title: "Parameter Pull Failed",
        message: "Check your internet connection and retry",
      });
      dispatch(setPullFailed(false));
    }

    if (mergeRequestCreated) {
      addTimedNotification(SuccessfulNotification, {
        title: "Merge Request Created",
      });
      dispatch(setMergeRequestCreated(false));
    }
    if (mergeRequestFailed) {
      addTimedNotification(FailedNotification, {
        title: "Merge Request Failed",
        message: "Queued for retry",
      });
      dispatch(setMergeRequestFailed(false));
    }
    if (onboardCommitSuccess) {
      addTimedNotification(SuccessfulNotification, {
        title: "Onboard Parameters Committed",
      });
      dispatch(setOnboardCommitSuccess(false));
    }
    if (onboardCommitFailed) {
      addTimedNotification(FailedNotification, {
        title: "Onboard Parameters Commit Failed",
        message: "Check your internet connection and retry",
      });
      dispatch(setOnboardCommitFailed(false));
    }
  }, [
    metadataSaved,
    serialNumberMissing,
    componentNotSerialized,
    firmwareRegistrationFailed,
    pushFailed,
    pullFailed,
    mergeRequestCreated,
    mergeRequestFailed,
    onboardCommitSuccess,
    onboardCommitFailed,
    dispatch,
  ]);

  return (
    <div
      aria-live="assertive"
      className="pointer-events-none fixed inset-0 flex items-end px-4 py-6 sm:items-end sm:p-6"
    >
      <div className="flex w-full flex-col items-center space-y-4 sm:items-end">
        {/* Persistent Notifications */}
        <PendingNotification
          show={metadataPending}
          title={"Saving Aircraft Metadata"}
        />
        <PendingNotification
          show={mergeRequestPending}
          title={"Creating Merge Request"}
        />
        <PendingNotification
          show={onboardDownloadPending}
          title={"Downloading Parameters"}
        />

        {/* Timed Notifications */}
        {notifications}
      </div>
    </div>
  );
}
