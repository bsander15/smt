// Final results page
import React, { useState, useEffect, Fragment } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Dialog, Transition } from "@headlessui/react";
import { uploadParameters } from "../../../services/parameters-thunks.js";
import { STEPS } from "../index.js";
import { getAircraftName } from "../../../utils.js";
import ATPSummaryPDF from "../../reports/ATPSummaryPDF.js";
import { PDFDownloadLink, pdf } from '@react-pdf/renderer';
import { 
  FaCheck, 
  FaTimes, 
  FaExclamationTriangle, 
  FaQuestion,
  FaExclamationCircle,
  FaSpinner,
  FaCheckCircle,
  FaClipboardList,
  FaChartBar,
  FaCloudDownloadAlt,
  FaExternalLinkAlt,
  FaClipboard,
  FaCogs,
  FaGlobe,
  FaCog,
  FaDownload,
  FaFileAlt
} from 'react-icons/fa';

export default function SummaryStep({ stepResult, verificationData, selectedEnvironment, selectedProgram }) {
  const dispatch = useDispatch();
  const [isRestoringFailsafes, setIsRestoringFailsafes] = useState(false);
  const [failsafesRestored, setFailsafesRestored] = useState(false);
  const [failsafesSkipped, setFailsafesSkipped] = useState(false);
  const [isUploadingAtp, setIsUploadingAtp] = useState(false);
  const [atpUploadResult, setAtpUploadResult] = useState(null);
  const [showFailsafeDialog, setShowFailsafeDialog] = useState(false);
  const [failsafeError, setFailsafeError] = useState(null);
  
  // Weight, CG, and technician dialog state
  const [showWeightCgDialog, setShowWeightCgDialog] = useState(false);
  const [vehicleWeight, setVehicleWeight] = useState('');
  const [vehicleCg, setVehicleCg] = useState('');
  const [technicianName, setTechnicianName] = useState('');
  const [weightCgError, setWeightCgError] = useState('');
  
  const { parametersOnboard } = useSelector((s) => s.parameters);
  const { type: aircraftType, config: aircraftConfig, sn: aircraftSerial } = useSelector((s) => s.aircraft);
  const { qmsSiteId, qmsDriveId } = useSelector((s) => s.rapidFlightMetadata);

  // Calculate summary statistics
  const totalSteps = STEPS.length;
  const passedSteps = stepResult.filter(result => result === "pass").length;
  const failedSteps = stepResult.filter(result => result === "fail").length;
  const skippedSteps = stepResult.filter(result => result === "skip" || !result).length;
  
  const passRate = totalSteps > 0 ? Math.round((passedSteps / totalSteps) * 100) : 0;
  const overallStatus = failedSteps > 0 ? "failed" : passedSteps === totalSteps ? "passed" : "incomplete";

  // Show failsafe restoration dialog when component mounts
  useEffect(() => {
    if (!failsafesRestored && !failsafesSkipped && !isRestoringFailsafes) {
      setShowFailsafeDialog(true);
    }
  }, []);

  const handleRestoreFailsafes = async () => {
    if (!parametersOnboard || parametersOnboard.length === 0) {
      setFailsafeError("Parameters not loaded for failsafe restoration");
      return;
    }

    setIsRestoringFailsafes(true);
    setFailsafeError(null);
    setFailsafesSkipped(false); // Reset skipped state if user decides to restore
    
    try {
      // Find the failsafe parameters and set their values to re-enable
      const failsafeParams = [
        { name: "FS_GCS_ENABL", value: 3 },
        { name: "FS_LONG_ACTN", value: 1 },
        { name: "FS_SHORT_ACTN", value: 0 },
        { name: "THR_FAILSAFE", value: 1 },
      ];

      const parametersToUpload = [];

      for (const param of failsafeParams) {
        const onboardParam = parametersOnboard.find(
          (p) => p.name === param.name
        );
        if (onboardParam) {
          parametersToUpload.push({
            ...onboardParam,
            value: param.value.toString(),
          });
        } else {
          console.warn(
            `Parameter ${param.name} not found in onboard parameters`
          );
        }
      }

      if (parametersToUpload.length === 0) {
        throw new Error("No failsafe parameters found to update");
      }

      await dispatch(
        uploadParameters({
          commitMessage: "Restore failsafes after verification testing",
          parameters: parametersToUpload,
          silentUpload: true,
        })
      ).unwrap();


      setFailsafesRestored(true);
      setShowFailsafeDialog(false);
    } catch (error) {
      console.error("Error restoring failsafes:", error);
      setFailsafeError(error.message || "Failed to restore failsafes");
    } finally {
      setIsRestoringFailsafes(false);
    }
  };



  const handleFinishAtp = () => {
    setShowWeightCgDialog(true);
    setWeightCgError('');
  };

  const handleWeightCgSubmit = () => {
    // Validate inputs
    if (!technicianName.trim()) {
      setWeightCgError('Technician name is required');
      return;
    }
    if (!vehicleWeight.trim()) {
      setWeightCgError('Vehicle weight is required');
      return;
    }
    if (!vehicleCg.trim()) {
      setWeightCgError('Vehicle CG is required');
      return;
    }
    
    const weight = parseFloat(vehicleWeight);
    const cg = parseFloat(vehicleCg);
    
    if (isNaN(weight) || weight <= 0) {
      setWeightCgError('Please enter a valid weight (positive number)');
      return;
    }
    if (isNaN(cg)) {
      setWeightCgError('Please enter a valid CG (number)');
      return;
    }

    // Close dialog and proceed with upload
    setShowWeightCgDialog(false);
    handleUploadAtpSummary(weight, cg, technicianName.trim());
  };

  const handleUploadAtpSummary = async (weight, cg, technician) => {
    setIsUploadingAtp(true);
    setAtpUploadResult(null);
    
    try {
      // Structure the ATP summary data for PDF
      const aircraftName = getAircraftName(aircraftType, aircraftConfig);
      const environment = selectedEnvironment === 'REL' ? 'Production' : 'Test';

      
      const atpPdfData = {
        aircraft: {
          name: aircraftName,
          serialNumber: aircraftSerial,
          program: selectedProgram, // Only show in production
        },
        test: {
          date: new Date().toLocaleDateString(),
          technician: technician,
          environment: environment,
        },
        steps: STEPS.map((step, idx) => ({
          id: idx + 1,
          name: step.title,
          status: stepResult[idx] === 'pass' ? 'PASS' : 
                  stepResult[idx] === 'fail' ? 'FAIL' : 
                  stepResult[idx] === 'skip' ? 'SKIP' : 'PENDING'
        })),
        firmware: [
          // This would need to be populated from actual firmware data
          // For now using placeholder structure
        ],
        verificationData: verificationData,
        results: {
          overall: overallStatus.toUpperCase(),
          totalSteps,
          passedSteps,
          failedSteps,
          skippedSteps,
          issues: failedSteps > 0 ? [`${failedSteps} test step(s) failed`] : [],
        },
        notes: `ATP completed by ${technician} on ${new Date().toLocaleDateString()}. Aircraft weight: ${weight}lbs, CG: ${cg}% MAC.`,
      };

      // Structure the ATP summary data for Dataverse upload first to get record ID
      const atpSummaryData = {
        overallStatus,
        passRate,
        totalSteps,
        passedSteps,
        failedSteps,
        skippedSteps,
        stepResults: STEPS.map((step, idx) => ({
          stepName: step.title,
          result: stepResult[idx] || "not_completed",
          description: step.description
        })),
        verificationData,
        timestamp: new Date().toISOString(),
        failsafesRestored,
        aircraftType,
        aircraftConfig,
        aircraftSerial,
        aircraftName,
        vehicleWeight: weight,
        vehicleCg: cg,
        technicianName: technician
      };

      const result = await window.electronAPI.sendAtpSummary(atpSummaryData);
      
      // Now upload PDF to SharePoint using the record ID as folder name
      let sharePointResult = { success: false };
      if (result.recordId) {
        try {
          const pdfBlob = await pdf(<ATPSummaryPDF data={atpPdfData} />).toBlob();
          const filename = `ATP-Summary-${aircraftName.replace(/[^a-zA-Z0-9]/g, '_')}-${new Date().toISOString().split('T')[0]}.pdf`;
          
          // Convert blob to ArrayBuffer for IPC transmission
          const pdfArrayBuffer = await pdfBlob.arrayBuffer();
          
          // Use ATP record ID as folder name in QMS document library
          const folderPath = result.recordId;
          
          sharePointResult = await window.electronAPI.uploadFileToSharePoint(
            folderPath, 
            filename, 
            pdfArrayBuffer, 
            "application/pdf",
            qmsSiteId,
            qmsDriveId
          );
        } catch (sharePointError) {
          console.error("SharePoint upload failed:", sharePointError);
          sharePointResult = { 
            success: false, 
            message: `SharePoint upload failed: ${sharePointError.message}` 
          };
        }
      }
      
      setAtpUploadResult({
        success: true,
        message: sharePointResult.success ? 
          "ATP summary uploaded to Dataverse and PDF uploaded to SharePoint" : 
          "ATP summary uploaded to Dataverse (SharePoint upload failed)",
        recordId: result.recordId,
        pdfData: atpPdfData,
        sharePointUrl: sharePointResult.sharePointUrl,
        sharePointSuccess: sharePointResult.success
      });
      
    } catch (error) {
      console.error("Error uploading ATP summary:", error);
      setAtpUploadResult({
        success: false,
        message: error.message || "Failed to upload ATP summary"
      });
    } finally {
      setIsUploadingAtp(false);
    }
  };

  // Get status icon and color
  const getStatusIcon = (status) => {
    switch (status) {
      case "pass":
        return <FaCheck className="w-5 h-5 text-green-400" />;
      case "fail":
        return <FaTimes className="w-5 h-5 text-red-400" />;
      case "skip":
        return <FaExclamationTriangle className="w-5 h-5 text-yellow-400" />;
      default:
        return <FaQuestion className="w-5 h-5 text-gray-400" />;
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case "pass": return "Passed";
      case "fail": return "Failed";
      case "skip": return "Skipped";
      default: return "Not Completed";
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "pass": return "text-green-400";
      case "fail": return "text-red-400";
      case "skip": return "text-yellow-400";
      default: return "text-gray-400";
    }
  };

  const failsafeParams = [
    { name: "FS_GCS_ENABL", value: 3, description: "Ground Control Station failsafe" },
    { name: "FS_LONG_ACTN", value: 1, description: "Long failsafe action" },
    { name: "FS_SHORT_ACTN", value: 0, description: "Short failsafe action" },
    { name: "THR_FAILSAFE", value: 1, description: "Throttle failsafe" },
  ];

  return (
    <>
      {/* Failsafe Restoration Dialog */}
      <Transition appear show={showFailsafeDialog} as={Fragment}>
        <Dialog as="div" className="relative z-50" onClose={() => {}}>
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-black bg-opacity-50" />
          </Transition.Child>

          <div className="fixed inset-0 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4 text-center">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-300"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="ease-in duration-200"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
              >
                <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-gray-800 border border-gray-700 p-6 text-left align-middle shadow-xl transition-all">
                  <Dialog.Title
                    as="h3"
                    className="text-lg font-medium leading-6 text-white flex items-center"
                  >
                    <div className="w-10 h-10 bg-yellow-500/20 rounded-lg flex items-center justify-center mr-3">
                      <FaExclamationTriangle className="w-6 h-6 text-yellow-400" />
                    </div>
                    Restore Aircraft Safety Systems
                  </Dialog.Title>
                  
                  <div className="mt-4">
                    <p className="text-sm text-gray-300 mb-4">
                      Verification testing has been completed. For safety, we need to restore the aircraft's failsafe systems that were disabled during testing.
                    </p>

                    <div className="bg-gray-900/50 border border-gray-600 rounded-lg p-4 mb-4">
                      <h4 className="text-sm font-medium text-white mb-2">Parameters to be restored:</h4>
                      <div className="space-y-2">
                        {failsafeParams.map((param) => (
                          <div key={param.name} className="flex justify-between items-center text-xs">
                            <span className="text-gray-300">{param.name}</span>
                            <span className="text-gray-400">{param.description}</span>
                            <span className="text-rf-orange font-mono">{param.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {failsafeError && (
                      <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                        <div className="flex items-start space-x-2">
                          <FaExclamationCircle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="text-sm font-medium text-red-300">Error</p>
                            <p className="text-xs text-red-200 mt-1">{failsafeError}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className="mt-6 w-full inline-flex justify-center items-center rounded-lg border border-rf-orange/40 bg-rf-orange/10 px-6 py-2 text-sm font-medium text-rf-orange hover:bg-rf-orange/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    onClick={handleRestoreFailsafes}
                    disabled={isRestoringFailsafes}
                  >
                    {isRestoringFailsafes ? (
                      <>
                        <FaSpinner className="w-4 h-4 animate-spin mr-2" />
                        Restoring...
                      </>
                    ) : (
                      <>
                        <FaCheckCircle className="w-4 h-4 mr-2" />
                        Restore Failsafes
                      </>
                    )}
                  </button>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>

      {/* Weight and CG Input Dialog */}
      <Transition appear show={showWeightCgDialog} as={Fragment}>
        <Dialog as="div" className="relative z-50" onClose={() => setShowWeightCgDialog(false)}>
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-black bg-opacity-50" />
          </Transition.Child>

          <div className="fixed inset-0 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4 text-center">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-300"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="ease-in duration-200"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
              >
                <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-gray-800 border border-gray-700 p-6 text-left align-middle shadow-xl transition-all">
                  <Dialog.Title
                    as="h3"
                    className="text-lg font-medium leading-6 text-white flex items-center"
                  >
                    <div className="w-10 h-10 bg-rf-orange/20 rounded-lg flex items-center justify-center mr-3">
                      <FaClipboardList className="w-6 h-6 text-rf-orange" />
                    </div>
                    Complete ATP Submission
                  </Dialog.Title>
                  
                  <div className="mt-4">
                    <p className="text-sm text-gray-300 mb-4">
                      Please enter your name, vehicle weight and center of gravity (CG) to complete the ATP submission.
                    </p>

                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                          Technician Name
                        </label>
                        <input
                          type="text"
                          value={technicianName}
                          onChange={(e) => setTechnicianName(e.target.value)}
                          className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-rf-orange/50 focus:border-rf-orange"
                          placeholder="e.g., John Doe"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                          Vehicle Weight (lbs)
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={vehicleWeight}
                          onChange={(e) => setVehicleWeight(e.target.value)}
                          className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-rf-orange/50 focus:border-rf-orange"
                          placeholder="e.g., 55.2"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-300 mb-2">
                          Vehicle CG (% MAC)
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          value={vehicleCg}
                          onChange={(e) => setVehicleCg(e.target.value)}
                          className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-rf-orange/50 focus:border-rf-orange"
                          placeholder="e.g., 25.5"
                        />
                      </div>
                    </div>

                    {weightCgError && (
                      <div className="mt-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                        <div className="flex items-start space-x-2">
                          <FaExclamationCircle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="text-sm font-medium text-red-300">Error</p>
                            <p className="text-xs text-red-200 mt-1">{weightCgError}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-6 flex space-x-3">
                    <button
                      type="button"
                      className="flex-1 inline-flex justify-center items-center rounded-lg border border-rf-orange/40 bg-rf-orange/10 px-4 py-2 text-sm font-medium text-rf-orange hover:bg-rf-orange/20 transition-colors"
                      onClick={handleWeightCgSubmit}
                    >
                      <FaCloudDownloadAlt className="w-4 h-4 mr-2" />
                      Upload ATP Summary
                    </button>
                    
                    <button
                      type="button"
                      className="inline-flex justify-center rounded-lg border border-gray-600 bg-gray-700 px-4 py-2 text-sm font-medium text-gray-300 hover:bg-gray-600 transition-colors"
                      onClick={() => setShowWeightCgDialog(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>

      <div className="flex flex-col h-full bg-gray-900 text-white">
      {/* Header */}
      <div className="border-b border-gray-800 px-8 py-6 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              ATP Summary
            </h1>
            <p className="text-gray-400 text-sm mt-1">
              Complete overview of all verification steps and results
            </p>
          </div>
          <div className={`flex items-center space-x-2 px-4 py-2 rounded-xl border ${
            overallStatus === "passed" 
              ? "border-green-500/30 bg-green-500/10"
              : overallStatus === "failed"
              ? "border-red-500/30 bg-red-500/10"
              : "border-yellow-500/30 bg-yellow-500/10"
          }`}>
            {overallStatus === "passed" && <FaCheck className="w-5 h-5 text-green-400" />}
            {overallStatus === "failed" && <FaTimes className="w-5 h-5 text-red-400" />}
            {overallStatus === "incomplete" && <FaExclamationTriangle className="w-5 h-5 text-yellow-400" />}
            <span className={`font-semibold text-sm ${
              overallStatus === "passed" ? "text-green-300" :
              overallStatus === "failed" ? "text-red-300" : "text-yellow-300"
            }`}>
              {overallStatus === "passed" ? "All Tests Passed" :
               overallStatus === "failed" ? "Some Tests Failed" : "Verification Incomplete"}
            </span>
          </div>
        </div>
      </div>

      <div className="flex-1 px-8 py-6 overflow-y-auto">
        {/* Safety Restoration Status - Only show if skipped or restoring or error */}
        {(failsafesSkipped || isRestoringFailsafes || failsafeError) && (
          <div className={`mb-6 p-4 rounded-xl border ${
            isRestoringFailsafes
              ? "border-yellow-500/30 bg-yellow-500/10"
              : "border-red-500/30 bg-red-500/10"
          }`}>
            <div className="flex items-start space-x-3">
              {isRestoringFailsafes ? (
                <div className="w-5 h-5 mt-0.5">
                  <FaSpinner className="w-5 h-5 text-yellow-400 animate-spin" />
                </div>
              ) : (
                <FaExclamationCircle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
              )}
              <div className="flex-1">
                <h3 className={`font-semibold text-sm ${
                  isRestoringFailsafes ? "text-yellow-300" : "text-red-300"
                }`}>
                  {isRestoringFailsafes ? "🔄 Restoring Safety Systems..." : "⚠️ Safety Systems Not Restored"}
                </h3>
                <p className="text-xs text-gray-300 mt-1">
                  {isRestoringFailsafes 
                    ? "Re-enabling aircraft failsafe systems..." 
                    : failsafesSkipped 
                    ? "Aircraft failsafe restoration was skipped. Manual restoration may be required before flight."
                    : "Failsafe restoration failed. Manual intervention may be required."}
                </p>
                {!isRestoringFailsafes && (
                  <button
                    onClick={() => setShowFailsafeDialog(true)}
                    className="mt-2 px-3 py-1 bg-rf-orange text-white text-xs rounded-lg hover:bg-rf-orange-hover transition-colors"
                  >
                    Open Failsafe Restoration
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Upload Result */}
        {atpUploadResult && (
          <div className={`mb-6 p-4 rounded-xl border ${
            atpUploadResult.success
              ? "border-green-500/30 bg-green-500/10"
              : "border-red-500/30 bg-red-500/10"
          }`}>
            <div className="flex items-start space-x-3">
              {atpUploadResult.success ? (
                <FaCheckCircle className="w-5 h-5 text-green-400 mt-0.5 flex-shrink-0" />
              ) : (
                <FaExclamationCircle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
              )}
              <div className="flex-1">
                <h3 className={`font-semibold text-sm ${
                  atpUploadResult.success ? "text-green-300" : "text-red-300"
                }`}>
                  {atpUploadResult.success ? "✅ ATP Summary Uploaded Successfully" : "❌ ATP Upload Failed"}
                </h3>
                <p className="text-xs text-gray-300 mt-1">
                  {atpUploadResult.message}
                </p>
                {atpUploadResult.success && atpUploadResult.recordId && (
                  <p className="text-xs text-gray-400 mt-1">
                    Record ID: {atpUploadResult.recordId}
                  </p>
                )}
                {atpUploadResult.success && (
                  <div className="mt-3 space-y-2">
                    {/* Download PDF button */}
                    {atpUploadResult.pdfData && (
                      <div>
                        <PDFDownloadLink 
                          document={<ATPSummaryPDF data={atpUploadResult.pdfData} />} 
                          fileName={`ATP-Summary-${atpUploadResult.pdfData.aircraft.name.replace(/[^a-zA-Z0-9]/g, '_')}-${new Date().toISOString().split('T')[0]}.pdf`}
                          className="inline-flex items-center px-3 py-1.5 bg-green-600 text-white text-xs rounded-lg hover:bg-green-700 transition-colors mr-2"
                        >
                          {({ loading }) => (
                            loading ? 
                            <>
                              <FaSpinner className="w-3 h-3 animate-spin mr-1.5" />
                              Generating...
                            </> : 
                            <>
                              <FaDownload className="w-3 h-3 mr-1.5" />
                              Download PDF Report
                            </>
                          )}
                        </PDFDownloadLink>
                      </div>
                    )}
                    {/* SharePoint status and link */}
                    {atpUploadResult.sharePointSuccess && atpUploadResult.sharePointUrl && (
                      <div className="flex items-center space-x-2">
                        <div className="flex items-center text-xs text-green-300">
                          <FaCheck className="w-3 h-3 mr-1" />
                          PDF uploaded to SharePoint
                        </div>
                        <a 
                          href={atpUploadResult.sharePointUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center px-2 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 transition-colors"
                        >
                          <FaExternalLinkAlt className="w-3 h-3 mr-1" />
                          View in SharePoint
                        </a>
                      </div>
                    )}
                    {atpUploadResult.sharePointSuccess === false && (
                      <div className="text-xs text-yellow-300">
                        ⚠️ PDF upload to SharePoint failed - you can still download the PDF locally
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Summary Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-400">Total Steps</p>
                <p className="text-2xl font-bold text-white">{totalSteps}</p>
              </div>
              <div className="w-10 h-10 bg-gray-700/50 rounded-lg flex items-center justify-center">
                <FaClipboard className="w-5 h-5 text-gray-400" />
              </div>
            </div>
          </div>

          <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-green-300">Passed</p>
                <p className="text-2xl font-bold text-green-400">{passedSteps}</p>
              </div>
              <div className="w-10 h-10 bg-green-500/20 rounded-lg flex items-center justify-center">
                <FaCheck className="w-5 h-5 text-green-400" />
              </div>
            </div>
          </div>

          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-red-300">Failed</p>
                <p className="text-2xl font-bold text-red-400">{failedSteps}</p>
              </div>
              <div className="w-10 h-10 bg-red-500/20 rounded-lg flex items-center justify-center">
                <FaTimes className="w-5 h-5 text-red-400" />
              </div>
            </div>
          </div>

          <div className="bg-rf-orange/10 border border-rf-orange/30 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-rf-orange">Success Rate</p>
                <p className="text-2xl font-bold text-white">{passRate}%</p>
              </div>
              <div className="w-10 h-10 bg-rf-orange/20 rounded-lg flex items-center justify-center">
                <FaChartBar className="w-5 h-5 text-rf-orange" />
              </div>
            </div>
          </div>
        </div>

        {/* Detailed Results */}
        <div className="bg-gray-800/30 border border-gray-700/50 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
            <FaClipboardList className="w-5 h-5 text-rf-orange mr-2" />
            Detailed Results
          </h3>

          <div className="space-y-3">
            {STEPS.map((step, idx) => (
              <div key={idx} className="flex items-center justify-between p-3 bg-gray-800/50 border border-gray-700/30 rounded-lg hover:bg-gray-800/70 transition-colors duration-200">
                <div className="flex items-center space-x-3">
                  {getStatusIcon(stepResult[idx])}
                  <div>
                    <h4 className="font-medium text-white">{step.title}</h4>
                    {step.description && (
                      <p className="text-sm text-gray-400">{step.description}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className={`text-sm font-medium ${getStatusColor(stepResult[idx])}`}>
                    {getStatusText(stepResult[idx])}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Additional Verification Data */}
        {verificationData && (
          <div className="mt-6 bg-gray-800/30 border border-gray-700/50 rounded-xl p-6">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
              <FaFileAlt className="w-5 h-5 text-rf-orange mr-2" />
              Verification Data
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Firmware Data */}
              {verificationData.firmware && (
                <div className="bg-gray-800/50 border border-gray-700/30 rounded-lg p-4">
                  <h4 className="font-medium text-white mb-3 flex items-center">
                    <FaCog className="w-4 h-4 text-blue-400 mr-2" />
                    Firmware Versions
                  </h4>
                  <div className="space-y-3 text-sm">
                    {verificationData.firmware.RfArdupilot && (
                      <div>
                        <div className="flex justify-between items-center">
                          <span className="text-gray-400">RfArdupilot:</span>
                          <span className="text-white font-mono">{verificationData.firmware.RfArdupilot.version}</span>
                        </div>
                        <div className="text-xs text-gray-500 font-mono mt-1">
                          Hash: {verificationData.firmware.RfArdupilot.hash}
                        </div>
                      </div>
                    )}
                    {verificationData.firmware.LuaScripts && (
                      <div>
                        <div className="flex justify-between items-center">
                          <span className="text-gray-400">Lua Scripts:</span>
                          <span className="text-white font-mono">{verificationData.firmware.LuaScripts.version}</span>
                        </div>
                        <div className="text-xs text-gray-500 font-mono mt-1">
                          Hash: {verificationData.firmware.LuaScripts.hash}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Motor Test Data */}
              {verificationData.motor && (
                <div className="bg-gray-800/50 border border-gray-700/30 rounded-lg p-4">
                  <h4 className="font-medium text-white mb-3 flex items-center">
                    <FaCogs className="w-4 h-4 text-rf-orange mr-2" />
                    Motor Test Results
                  </h4>
                  <div className="space-y-3 text-sm">
                    {verificationData.motor.averages && (
                      <div>
                        <div className="text-gray-400 text-xs font-medium mb-2">Average Values:</div>
                        <div className="space-y-1 pl-2">
                          {verificationData.motor.averages.vibration && (
                            <div className="grid grid-cols-3 gap-2 text-xs">
                              <div>
                                <span className="text-gray-500">Vib X:</span>
                                <span className="text-white font-mono ml-1">{verificationData.motor.averages.vibration.x.toFixed(3)}</span>
                              </div>
                              <div>
                                <span className="text-gray-500">Vib Y:</span>
                                <span className="text-white font-mono ml-1">{verificationData.motor.averages.vibration.y.toFixed(3)}</span>
                              </div>
                              <div>
                                <span className="text-gray-500">Vib Z:</span>
                                <span className="text-white font-mono ml-1">{verificationData.motor.averages.vibration.z.toFixed(3)}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                    {verificationData.motor.maximums && (
                      <div>
                        <div className="text-gray-400 text-xs font-medium mb-2">Maximum Values:</div>
                        <div className="space-y-1 pl-2">
                          {verificationData.motor.maximums.vibration && (
                            <div className="grid grid-cols-3 gap-2 text-xs">
                              <div>
                                <span className="text-gray-500">Vib X:</span>
                                <span className="text-white font-mono ml-1">{verificationData.motor.maximums.vibration.x.toFixed(3)}</span>
                              </div>
                              <div>
                                <span className="text-gray-500">Vib Y:</span>
                                <span className="text-white font-mono ml-1">{verificationData.motor.maximums.vibration.y.toFixed(3)}</span>
                              </div>
                              <div>
                                <span className="text-gray-500">Vib Z:</span>
                                <span className="text-white font-mono ml-1">{verificationData.motor.maximums.vibration.z.toFixed(3)}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Sensors Data */}
              {verificationData.sensors && (
                <div className="bg-gray-800/50 border border-gray-700/30 rounded-lg p-4">
                  <h4 className="font-medium text-white mb-3 flex items-center">
                    <FaGlobe className="w-4 h-4 text-green-400 mr-2" />
                    GPS/Sensor Data
                  </h4>
                  <div className="space-y-2 text-sm">
                    {verificationData.sensors.satelliteCount !== null && verificationData.sensors.satelliteCount !== undefined && (
                      <div className="flex justify-between">
                        <span className="text-gray-400">Satellites:</span>
                        <span className={`font-mono ${
                          verificationData.sensors.satelliteCount >= 6 ? 'text-green-400' : 
                          verificationData.sensors.satelliteCount >= 4 ? 'text-yellow-400' : 'text-red-400'
                        }`}>
                          {verificationData.sensors.satelliteCount}
                        </span>
                      </div>
                    )}
                    {verificationData.sensors.hdop !== null && verificationData.sensors.hdop !== undefined && (
                      <div className="flex justify-between">
                        <span className="text-gray-400">HDOP:</span>
                        <span className={`font-mono ${
                          verificationData.sensors.hdop <= 2 ? 'text-green-400' : 
                          verificationData.sensors.hdop <= 5 ? 'text-yellow-400' : 'text-red-400'
                        }`}>
                          {verificationData.sensors.hdop.toFixed(2)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}


            </div>
          </div>
        )}
      </div>

      {/* Bottom Bar with Finish ATP Button */}
      <div className="border-t border-gray-800 px-8 py-4 flex-shrink-0 bg-gray-900/50">
        <div className="flex justify-end">
          <button
            onClick={handleFinishAtp}
            disabled={isUploadingAtp || atpUploadResult?.success}
            className={`px-6 py-3 rounded-lg font-medium transition-all duration-200 ${
              isUploadingAtp
                ? "border-gray-700/50 bg-gray-800/50 text-gray-500 cursor-not-allowed"
                : atpUploadResult?.success
                ? "border-green-500/30 bg-green-500/10 text-green-400 cursor-not-allowed"
                : "border-rf-orange/40 bg-rf-orange/10 text-rf-orange hover:border-rf-orange/60 hover:bg-rf-orange/20"
            } border`}
          >
            {isUploadingAtp ? (
              <div className="flex items-center space-x-2">
                <FaSpinner className="w-4 h-4 animate-spin" />
                <span>Uploading ATP...</span>
              </div>
            ) : atpUploadResult?.success ? (
              <div className="flex items-center space-x-2">
                <FaCheck className="w-5 h-5" />
                <span>ATP Completed</span>
              </div>
            ) : (
              <div className="flex items-center space-x-2">
                <FaCheckCircle className="w-5 h-5" />
                <span>Finish ATP</span>
              </div>
            )}
          </button>
        </div>
      </div>
    </div>
    </>
  );
} 