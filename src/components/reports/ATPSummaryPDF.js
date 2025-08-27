import React from 'react';
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';

// Styles for the PDF
const styles = StyleSheet.create({
  page: {
    flexDirection: 'column',
    backgroundColor: '#FFFFFF',
    padding: 30,
    fontSize: 10,
    fontFamily: 'Helvetica',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 10,
    borderBottomWidth: 2,
    borderBottomColor: '#FF6B35',
  },
  
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1F2937',
  },
  subtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  section: {
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
    paddingBottom: 3,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 10,
  },
  infoItem: {
    width: '50%',
    flexDirection: 'row',
    marginBottom: 4,
  },
  infoLabel: {
    width: '40%',
    fontWeight: 'bold',
    color: '#374151',
  },
  infoValue: {
    width: '60%',
    color: '#1F2937',
  },
  testStep: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    backgroundColor: '#F9FAFB',
    borderRadius: 4,
  },
  testStepNumber: {
    width: 25,
    fontWeight: 'bold',
    color: '#6B7280',
  },
  testStepName: {
    flex: 1,
    color: '#1F2937',
  },
  testStepStatus: {
    width: 50,
    textAlign: 'center',
    fontWeight: 'bold',
    fontSize: 9,
  },
  passStatus: {
    color: '#059669',
  },
  failStatus: {
    color: '#DC2626',
  },
  skipStatus: {
    color: '#D97706',
  },
  summary: {
    backgroundColor: '#F0F9FF',
    padding: 12,
    borderRadius: 6,
    borderLeftWidth: 4,
    borderLeftColor: '#0EA5E9',
    marginBottom: 15,
  },
  summaryTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#0F172A',
    marginBottom: 6,
  },
  summaryText: {
    fontSize: 10,
    color: '#334155',
    lineHeight: 1.3,
  },
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 30,
    right: 30,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 8,
    color: '#6B7280',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingTop: 10,
  },
  issues: {
    backgroundColor: '#FEF2F2',
    padding: 8,
    borderRadius: 4,
    borderLeftWidth: 3,
    borderLeftColor: '#EF4444',
    marginTop: 8,
  },
  issueText: {
    fontSize: 9,
    color: '#7F1D1D',
    lineHeight: 1.3,
  },
  quantitativeSection: {
    marginBottom: 15,
  },
  quantitativeTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 8,
    paddingBottom: 3,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 10,
  },
  metricItem: {
    width: '50%',
    flexDirection: 'row',
    marginBottom: 4,
  },
  metricLabel: {
    width: '40%',
    fontWeight: 'bold',
    color: '#374151',
  },
  metricValue: {
    width: '60%',
    color: '#1F2937',
  },
  metricUnit: {
    width: '40%',
    color: '#6B7280',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderTopColor: '#D1D5DB',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  tableCell: {
    flex: 1,
    fontSize: 9,
  },
  tableHeaderCell: {
    flex: 1,
    fontSize: 9,
    fontWeight: 'bold',
    color: '#374151',
  },
});

// Mock data for ATP Summary (updated structure)
const mockATPData = {
  aircraft: {
    name: 'Skyfire-X8 Attack',
    serialNumber: 'RF001234',
    program: 'USAF-2024',
  },
  test: {
    date: '2024-01-15',
    technician: 'John Smith',
    environment: 'Production',
  },
  steps: [
    { id: 1, name: 'Firmware', status: 'PASS' },
    { id: 2, name: 'Surfaces', status: 'PASS' },
    { id: 3, name: 'Sensors', status: 'PASS' },
    { id: 4, name: 'Motor', status: 'PASS' },
  ],
  firmware: [
    { component: 'RfArdupilot', version: 'v4.5.2', hash: 'a1b2c3d45e6f7890', status: 'CURRENT' },
    { component: 'AirDataModule', version: 'v2.0.1', hash: 'm3n4o5p6q7r8s9t0', status: 'CURRENT' },
    { component: 'PowerController', version: 'v1.3.2', hash: 'i9j0k1l2m3n4o5p6', status: 'CURRENT' },
    { component: 'VmsController', version: 'v1.8.4', hash: 'q7r8s9t0u1v2w3x4', status: 'CURRENT' },
  ],
  verificationData: {
    firmware: {
      onboardHash: 'a1b2c3d45e6f7890',
      expectedHash: 'a1b2c3d45e6f7890',
      modules: {
        AirDataModule: { firmware: 'v2.0.1', hash: 'm3n4o5p6q7r8s9t0' },
        PowerController: { firmware: 'v1.3.2', hash: 'i9j0k1l2m3n4o5p6' },
        VmsController: { firmware: 'v1.8.4', hash: 'q7r8s9t0u1v2w3x4' },
      },
    },
    surfaces: {
      trimDeltas: {
        aileron_left: { original: 1500, new: 1485, delta: -15 },
        aileron_right: { original: 1500, new: 1520, delta: 20 },
        elevator: { original: 1500, new: 1495, delta: -5 },
        rudder: { original: 1500, new: 1510, delta: 10 },
      },
    },
    motor: {
      maxRPM: 4500,
      responseTime: 2.8,
      directionTest: 'pass',
    },
    sensors: {
      satelliteCount: 11,
      hdop: 1.2,
    },
  },
  results: {
    overall: 'PASS',
    totalSteps: 4,
    passedSteps: 4,
    failedSteps: 0,
    skippedSteps: 0,
    issues: [],
  },
  notes: 'All systems functioning within nominal parameters. Aircraft ready for operational deployment.',
};

const ATPSummaryPDF = ({ data = mockATPData }) => {
  const getStatusStyle = (status) => {
    switch (status.toLowerCase()) {
      case 'pass':
        return styles.passStatus;
      case 'fail':
        return styles.failStatus;
      case 'skip':
        return styles.skipStatus;
      default:
        return {};
    }
  };

  return (
    <Document>
      <Page size="A4" style={styles.page}>
                  {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Aircraft Test Procedure Summary</Text>
              <Text style={styles.subtitle}>Automated Test Report</Text>
            </View>
          <View>
            <Text style={{ fontSize: 8, color: '#6B7280' }}>Generated: {new Date().toLocaleDateString()}</Text>
            <Text style={{ fontSize: 8, color: '#6B7280' }}>Report ID: ATP-{Date.now()}</Text>
          </View>
        </View>

        {/* Aircraft Information (Simplified) */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Aircraft Information</Text>
          <View style={styles.infoGrid}>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Aircraft:</Text>
              <Text style={styles.infoValue}>{data.aircraft.name}</Text>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Serial Number:</Text>
              <Text style={styles.infoValue}>{data.aircraft.serialNumber}</Text>
            </View>
            {/* Only show program if production environment */}
            {data.test.environment === 'Production' && (
              <View style={styles.infoItem}>
                <Text style={styles.infoLabel}>Program:</Text>
                <Text style={styles.infoValue}>{data.aircraft.program}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Test Information (Simplified) */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Test Information</Text>
          <View style={styles.infoGrid}>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Date:</Text>
              <Text style={styles.infoValue}>{data.test.date}</Text>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Technician:</Text>
              <Text style={styles.infoValue}>{data.test.technician}</Text>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Environment:</Text>
              <Text style={styles.infoValue}>{data.test.environment}</Text>
            </View>
          </View>
        </View>

        {/* Summary */}
        <View style={styles.summary}>
          <Text style={styles.summaryTitle}>Test Results Summary</Text>
          <Text style={styles.summaryText}>
            Overall Status: {data.results.overall} | Total Steps: {data.results.totalSteps} | Passed: {data.results.passedSteps} | Failed: {data.results.failedSteps} | Skipped: {data.results.skippedSteps}
          </Text>
        </View>

        {/* Verification Data - Firmware Hash */}
        {data.verificationData?.firmware && (
          <View style={styles.quantitativeSection}>
            <Text style={styles.quantitativeTitle}>Firmware Verification</Text>
            <View style={styles.metricsGrid}>
              <View style={{ width: '100%', marginBottom: 8 }}>
                <Text style={styles.metricLabel}>Hash Comparison</Text>
                <Text style={{ ...styles.metricValue, fontSize: 8, fontFamily: 'Courier' }}>
                  Expected: {data.verificationData.firmware.expectedHash?.substring(0, 16)}...
                </Text>
                <Text style={{ ...styles.metricValue, fontSize: 8, fontFamily: 'Courier' }}>
                  Onboard:  {data.verificationData.firmware.onboardHash?.substring(0, 16)}...
                </Text>
                <Text style={{
                  ...styles.metricValue,
                  color: data.verificationData.firmware.onboardHash === data.verificationData.firmware.expectedHash ? '#059669' : '#DC2626',
                  fontWeight: 'bold'
                }}>
                  {data.verificationData.firmware.onboardHash === data.verificationData.firmware.expectedHash ? "✓ Match" : "✗ Mismatch"}
                </Text>
              </View>
              {data.verificationData.firmware.modules && Object.entries(data.verificationData.firmware.modules).map(([module, info]) => (
                <View key={module} style={styles.metricItem}>
                  <Text style={styles.metricLabel}>{module}</Text>
                  <Text style={styles.metricValue}>{info.firmware || 'N/A'}</Text>
                  <Text style={styles.metricUnit}>{info.hash?.substring(0, 8) || 'N/A'}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Verification Data - Surface Trim Deltas */}
        {data.verificationData?.surfaces?.trimDeltas && Object.keys(data.verificationData.surfaces.trimDeltas).length > 0 && (
          <View style={styles.quantitativeSection}>
            <Text style={styles.quantitativeTitle}>Surface Trim Adjustments</Text>
            <View style={styles.metricsGrid}>
              {Object.entries(data.verificationData.surfaces.trimDeltas).map(([surface, trimData]) => (
                <View key={surface} style={styles.metricItem}>
                  <Text style={styles.metricLabel}>{surface.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}</Text>
                  <Text style={{
                    ...styles.metricValue,
                    color: trimData.delta >= 0 ? '#059669' : '#DC2626'
                  }}>
                    {trimData.delta >= 0 ? '+' : ''}{trimData.delta}
                  </Text>
                  <Text style={styles.metricUnit}>μs</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Verification Data - Motor Performance */}
        {data.verificationData?.motor && (
          <View style={styles.quantitativeSection}>
            <Text style={styles.quantitativeTitle}>Motor Performance</Text>
            <View style={styles.metricsGrid}>
              {data.verificationData.motor.maxRPM && (
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>Max RPM</Text>
                  <Text style={styles.metricValue}>{data.verificationData.motor.maxRPM.toString()}</Text>
                  <Text style={styles.metricUnit}>rpm</Text>
                </View>
              )}
              {data.verificationData.motor.responseTime && (
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>Response Time</Text>
                  <Text style={styles.metricValue}>{data.verificationData.motor.responseTime.toString()}</Text>
                  <Text style={styles.metricUnit}>sec</Text>
                </View>
              )}
              {data.verificationData.motor.directionTest && (
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>Direction Test</Text>
                  <Text style={{
                    ...styles.metricValue,
                    color: data.verificationData.motor.directionTest === 'pass' ? '#059669' : '#DC2626'
                  }}>
                    {data.verificationData.motor.directionTest === 'pass' ? 'PASS' : 'FAIL'}
                  </Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Verification Data - Sensor Data */}
        {data.verificationData?.sensors && (data.verificationData.sensors.satelliteCount || data.verificationData.sensors.hdop) && (
          <View style={styles.quantitativeSection}>
            <Text style={styles.quantitativeTitle}>Sensor Data</Text>
            <View style={styles.metricsGrid}>
              {data.verificationData.sensors.satelliteCount && (
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>Satellites</Text>
                  <Text style={{
                    ...styles.metricValue,
                    color: data.verificationData.sensors.satelliteCount >= 6 ? '#059669' :
                           data.verificationData.sensors.satelliteCount >= 4 ? '#D97706' : '#DC2626'
                  }}>
                    {data.verificationData.sensors.satelliteCount.toString()}
                  </Text>
                </View>
              )}
              {data.verificationData.sensors.hdop && (
                <View style={styles.metricItem}>
                  <Text style={styles.metricLabel}>HDOP</Text>
                  <Text style={{
                    ...styles.metricValue,
                    color: data.verificationData.sensors.hdop <= 2 ? '#059669' :
                           data.verificationData.sensors.hdop <= 5 ? '#D97706' : '#DC2626'
                  }}>
                    {data.verificationData.sensors.hdop.toFixed(1)}
                  </Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Test Steps (Condensed) */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Test Steps</Text>
          {data.steps.map((step) => (
            <View key={step.id} style={styles.testStep}>
              <Text style={styles.testStepNumber}>{step.id}</Text>
              <Text style={styles.testStepName}>{step.name}</Text>
              <Text style={[styles.testStepStatus, getStatusStyle(step.status)]}>{step.status}</Text>
            </View>
          ))}
        </View>

        {/* Firmware Table (Condensed) */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Firmware Versions</Text>
          <View style={styles.tableHeader}>
            <Text style={styles.tableHeaderCell}>Component</Text>
            <Text style={styles.tableHeaderCell}>Version</Text>
            <Text style={styles.tableHeaderCell}>Hash</Text>
            <Text style={styles.tableHeaderCell}>Status</Text>
          </View>
          {data.firmware.map((fw, index) => (
            <View key={index} style={styles.tableRow}>
              <Text style={styles.tableCell}>{fw.component}</Text>
              <Text style={styles.tableCell}>{fw.version}</Text>
              <Text style={styles.tableCell}>{fw.hash.substring(0, 8)}</Text>
              <Text style={[styles.tableCell, getStatusStyle(fw.status === 'CURRENT' ? 'pass' : 'fail')]}>{fw.status}</Text>
            </View>
          ))}
        </View>

        {/* Issues (if any) */}
        {data.results.issues && data.results.issues.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Issues & Warnings</Text>
            <View style={styles.issues}>
              {data.results.issues.map((issue, index) => (
                <Text key={index} style={styles.issueText}>• {issue}</Text>
              ))}
            </View>
          </View>
        )}

        {/* Notes */}
        {data.notes && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Notes</Text>
            <Text style={styles.summaryText}>{data.notes}</Text>
          </View>
        )}

        {/* Footer */}
        <View style={styles.footer}>
          <Text>Rapid Flight LLC - Aircraft Test Procedure Report</Text>
          <Text>Page 1 of 1</Text>
        </View>
      </Page>
    </Document>
  );
};

export default ATPSummaryPDF; 