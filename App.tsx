import React, { useState } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { 
  initialize, 
  requestPermission, 
  readRecords, 
  getSdkStatus,
  SdkAvailabilityStatus 
} from 'react-native-health-connect';

const DATA_TYPES = [
  'Steps',
  'HeartRate',
  'TotalCaloriesBurned',
  'Distance',
  'SleepSession',
] as const;

export default function App() {
  const [loading, setLoading] = useState(false);
  const [healthData, setHealthData] = useState<Record<string, any[]>>({});

  const fetchHealthData = async () => {
    setLoading(true);
    try {
      // 1. Availability Check (New Syntax)
      const status = await getSdkStatus();
      if (status !== SdkAvailabilityStatus.SDK_AVAILABLE) {
        alert("Health Connect is not available on this device.");
        return;
      }

      // No 'Async' suffix required
      await initialize();

      // 2. Permission Request (New Syntax expects 'recordType')
      await requestPermission(
        DATA_TYPES.map((recordType) => ({ 
          recordType, 
          accessType: 'read' 
        }))
      );

      // 3. Time Range
      const startTime = new Date();
      startTime.setHours(0, 0, 0, 0);
      const endTime = new Date().toISOString();

      const results: Record<string, any[]> = {};

      // 4. Batch Fetch
      for (const type of DATA_TYPES) {
        const { records } = await readRecords(type, {
          timeRangeFilter: {
            operator: 'between',
            startTime: startTime.toISOString(),
            endTime,
          },
        });
        results[type] = records;
      }

      setHealthData(results);
    } catch (error) {
      console.error("Health Connect Error:", error);
      alert("Failed to sync data. Check permissions in Android Settings.");
    } finally {
      setLoading(false);
    }
  };

  // Helper to extract a readable value from complex records
  const formatValue = (type: string, records: any[]) => {
    if (!records || records.length === 0) return "No data for today";

    switch (type) {
      case 'Steps':
        const totalSteps = records.reduce((sum, r) => sum + (r.count || 0), 0);
        return `${totalSteps.toLocaleString()} steps`;
      case 'HeartRate':
        const lastRecord = records[records.length - 1];
        const lastBPM = lastRecord.samples?.[lastRecord.samples.length - 1]?.beatsPerMinute;
        return lastBPM ? `${lastBPM} BPM (Last)` : "No samples";
      case 'Distance':
        const totalMeters = records.reduce((sum, r) => sum + (r.distance?.inMeters || 0), 0);
        return `${(totalMeters / 1000).toFixed(2)} km`;
      case 'TotalCaloriesBurned':
        const totalKcal = records.reduce((sum, r) => sum + (r.energy?.inKilocalories || 0), 0);
        return `${Math.round(totalKcal)} kcal`;
      case 'SleepSession':
        return `${records.length} session(s) recorded`;
      default:
        return `${records.length} records found`;
    }
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Health Connect Hub</Text>
          <Text style={styles.headerSub}>Google Data Sync</Text>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          <TouchableOpacity 
            style={styles.syncButton} 
            onPress={fetchHealthData}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.syncButtonText}>Sync All Data</Text>
            )}
          </TouchableOpacity>

          {DATA_TYPES.map((type) => (
            <View key={type} style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{type.replace(/([A-Z])/g, ' $1').trim()}</Text>
                <View style={styles.dot} />
              </View>
              <Text style={styles.cardValue}>{formatValue(type, healthData[type])}</Text>
              <Text style={styles.cardMeta}>
                Raw Records: {healthData[type]?.length || 0}
              </Text>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA' },
  header: { padding: 20, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#EEE' },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#1A73E8' },
  headerSub: { fontSize: 14, color: '#666', marginTop: 4 },
  scrollContent: { padding: 16 },
  syncButton: { backgroundColor: '#1A73E8', padding: 18, borderRadius: 12, alignItems: 'center', marginBottom: 20, elevation: 2 },
  syncButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: '#E0E0E0', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  cardTitle: { fontSize: 14, fontWeight: '600', color: '#5F6368', textTransform: 'uppercase' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#34A853', marginLeft: 8 },
  cardValue: { fontSize: 22, fontWeight: 'bold', color: '#202124' },
  cardMeta: { fontSize: 12, color: '#9AA0A6', marginTop: 8 },
});