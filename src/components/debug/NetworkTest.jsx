import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { COLORS, SPACING, FONT_SIZES } from '../../config/constants';
import { apiService } from '../../services/api';
import networkService from '../../services/networkService';

const NetworkTest = () => {
  const [testResults, setTestResults] = useState({
    networkState: null,
    backendReachable: null,
    apiWorking: null,
    lastTest: null,
  });
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    // Get initial network state
    const networkState = networkService.getNetworkState();
    setTestResults(prev => ({ ...prev, networkState }));
  }, []);

  const runNetworkTests = async () => {
    setTesting(true);
    const results = { ...testResults };

    try {
      // Test 1: Network connectivity
      console.log('🧪 Testing network connectivity...');
      const networkState = await networkService.checkConnection();
      results.networkState = networkState;
      console.log('📡 Network state:', networkState);

      // Test 2: Backend reachability
      console.log('🧪 Testing backend reachability...');
      try {
        const response = await fetch('https://skillhub-a00h.onrender.com', {
          method: 'GET',
          timeout: 5000,
        });
        results.backendReachable = response.ok;
        console.log('🏠 Backend reachable:', response.ok);
      } catch (error) {
        results.backendReachable = false;
        console.log('🏠 Backend not reachable:', error.message);
      }

      // Test 3: API endpoint
      console.log('🧪 Testing API endpoint...');
      try {
        // Test with a simple endpoint that doesn't require auth
        const apiResponse = await fetch(
          'https://skillhub-a00h.onrender.com/api/categories',
          {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
            },
            timeout: 5000,
          },
        );

        if (apiResponse.ok) {
          results.apiWorking = true;
          const data = await apiResponse.json();
          console.log('🔌 API working:', data);
        } else {
          results.apiWorking = false;
          console.log(
            '🔌 API returned error:',
            apiResponse.status,
            apiResponse.statusText,
          );
        }
      } catch (error) {
        results.apiWorking = false;
        console.log('🔌 API not working:', error.message);
      }

      results.lastTest = new Date().toLocaleTimeString();
      setTestResults(results);

      // Show results
      const message = `
Network: ${networkState.isConnected ? '✅ Connected' : '❌ Disconnected'} (${
        networkState.type
      })
Backend: ${results.backendReachable ? '✅ Reachable' : '❌ Not Reachable'}
API: ${results.apiWorking ? '✅ Working' : '❌ Not Working'}
      `;

      Alert.alert('Network Test Results', message);
    } catch (error) {
      console.error('🧪 Network test error:', error);
      Alert.alert('Test Error', error.message);
    } finally {
      setTesting(false);
    }
  };

  const getStatusIcon = status => {
    if (status === null) return '⏳';
    return status ? '✅' : '❌';
  };

  const getStatusText = status => {
    if (status === null) return 'Not tested';
    return status ? 'Working' : 'Failed';
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Network Debug Panel</Text>

      <View style={styles.testItem}>
        <Text style={styles.testLabel}>
          {getStatusIcon(testResults.networkState?.isConnected)} Network
          Connection
        </Text>
        <Text style={styles.testValue}>
          {testResults.networkState
            ? `${
                testResults.networkState.isConnected
                  ? 'Connected'
                  : 'Disconnected'
              } (${testResults.networkState.type})`
            : 'Unknown'}
        </Text>
      </View>

      <View style={styles.testItem}>
        <Text style={styles.testLabel}>
          {getStatusIcon(testResults.backendReachable)} Backend Server
        </Text>
        <Text style={styles.testValue}>
          {getStatusText(testResults.backendReachable)}
        </Text>
      </View>

      <View style={styles.testItem}>
        <Text style={styles.testLabel}>
          {getStatusIcon(testResults.apiWorking)} API Endpoints
        </Text>
        <Text style={styles.testValue}>
          {getStatusText(testResults.apiWorking)}
        </Text>
      </View>

      {testResults.lastTest && (
        <Text style={styles.lastTest}>Last tested: {testResults.lastTest}</Text>
      )}

      <TouchableOpacity
        style={[styles.testButton, testing && styles.testButtonDisabled]}
        onPress={runNetworkTests}
        disabled={testing}
      >
        <Text style={styles.testButtonText}>
          {testing ? 'Testing...' : 'Run Network Test'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    margin: SPACING.md,
    padding: SPACING.md,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  title: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
    textAlign: 'center',
  },
  testItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  testLabel: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    flex: 1,
  },
  testValue: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    flex: 1,
    textAlign: 'right',
  },
  lastTest: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SPACING.sm,
  },
  testButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: 8,
    marginTop: SPACING.md,
  },
  testButtonDisabled: {
    opacity: 0.6,
  },
  testButtonText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default NetworkTest;
