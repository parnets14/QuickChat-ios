import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import messaging from '@react-native-firebase/messaging';
import firebaseNotificationService from '../../services/firebaseNotificationService';
import api from '../../services/api';
import { useSelector } from 'react-redux';

const NotificationTestScreen = ({ navigation }) => {
  const [fcmToken, setFcmToken] = useState(null);
  const [permissionStatus, setPermissionStatus] = useState('unknown');
  const [testResults, setTestResults] = useState([]);
  const { user } = useSelector((state) => state.auth);

  useEffect(() => {
    checkPermission();
    getCurrentToken();
  }, []);

  const addResult = (test, status, message) => {
    setTestResults((prev) => [
      ...prev,
      { test, status, message, timestamp: new Date().toISOString() },
    ]);
  };

  const checkPermission = async () => {
    try {
      if (Platform.OS === 'android' && Platform.Version >= 33) {
        const granted = await PermissionsAndroid.check(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
        );
        setPermissionStatus(granted ? 'granted' : 'denied');
        addResult(
          'Permission Check',
          granted ? 'success' : 'error',
          `Notification permission: ${granted ? 'Granted' : 'Denied'}`
        );
      } else {
        const authStatus = await messaging().hasPermission();
        const enabled =
          authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
          authStatus === messaging.AuthorizationStatus.PROVISIONAL;
        setPermissionStatus(enabled ? 'granted' : 'denied');
        addResult(
          'Permission Check',
          enabled ? 'success' : 'error',
          `Firebase permission: ${enabled ? 'Granted' : 'Denied'}`
        );
      }
    } catch (error) {
      addResult('Permission Check', 'error', error.message);
    }
  };

  const getCurrentToken = async () => {
    try {
      const token = await messaging().getToken();
      setFcmToken(token);
      addResult(
        'Get FCM Token',
        'success',
        `Token: ${token.substring(0, 20)}...`
      );
    } catch (error) {
      addResult('Get FCM Token', 'error', error.message);
    }
  };

  const requestPermission = async () => {
    try {
      if (Platform.OS === 'android' && Platform.Version >= 33) {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
        );
        const success = granted === PermissionsAndroid.RESULTS.GRANTED;
        setPermissionStatus(success ? 'granted' : 'denied');
        addResult(
          'Request Permission',
          success ? 'success' : 'error',
          success ? 'Permission granted' : 'Permission denied'
        );
      } else {
        const authStatus = await messaging().requestPermission();
        const enabled =
          authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
          authStatus === messaging.AuthorizationStatus.PROVISIONAL;
        setPermissionStatus(enabled ? 'granted' : 'denied');
        addResult(
          'Request Permission',
          enabled ? 'success' : 'error',
          enabled ? 'Permission granted' : 'Permission denied'
        );
      }
    } catch (error) {
      addResult('Request Permission', 'error', error.message);
    }
  };

  const registerToken = async () => {
    try {
      const success = await firebaseNotificationService.registerTokenAfterLogin();
      addResult(
        'Register Token',
        success ? 'success' : 'error',
        success ? 'Token registered with backend' : 'Failed to register token'
      );
    } catch (error) {
      addResult('Register Token', 'error', error.message);
    }
  };

  const checkBackendTokens = async () => {
    try {
      if (!user?._id) {
        addResult('Check Backend', 'error', 'User not logged in');
        return;
      }

      const response = await api.get(
        `/test/check-fcm-tokens/${user._id}?userType=user`
      );
      const data = response.data.data;
      addResult(
        'Check Backend',
        data.fcmTokenCount > 0 ? 'success' : 'warning',
        `Backend has ${data.fcmTokenCount} token(s)`
      );
    } catch (error) {
      addResult('Check Backend', 'error', error.message);
    }
  };

  const sendTestNotification = async () => {
    try {
      if (!user?._id) {
        addResult('Send Test', 'error', 'User not logged in');
        return;
      }

      const response = await api.post('/test/send-notification', {
        userId: user._id,
        userType: 'user',
        title: 'Test Notification',
        message: 'This is a test notification from the app',
      });

      addResult(
        'Send Test',
        response.data.success ? 'success' : 'error',
        response.data.message
      );
    } catch (error) {
      addResult('Send Test', 'error', error.message);
    }
  };

  const refreshToken = async () => {
    try {
      await messaging().deleteToken();
      addResult('Refresh Token', 'info', 'Old token deleted');
      
      const newToken = await messaging().getToken();
      setFcmToken(newToken);
      addResult(
        'Refresh Token',
        'success',
        `New token: ${newToken.substring(0, 20)}...`
      );
      
      // Register new token
      await registerToken();
    } catch (error) {
      addResult('Refresh Token', 'error', error.message);
    }
  };

  const clearResults = () => {
    setTestResults([]);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'success':
        return '#10b981';
      case 'error':
        return '#ef4444';
      case 'warning':
        return '#f59e0b';
      case 'info':
        return '#3b82f6';
      default:
        return '#6b7280';
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>
        <Text style={styles.title}>🔔 Notification Test</Text>
        <Text style={styles.subtitle}>Debug Firebase Notifications</Text>
      </View>

      {/* Status Cards */}
      <View style={styles.statusContainer}>
        <View style={styles.statusCard}>
          <Text style={styles.statusLabel}>Permission</Text>
          <Text
            style={[
              styles.statusValue,
              { color: permissionStatus === 'granted' ? '#10b981' : '#ef4444' },
            ]}
          >
            {permissionStatus.toUpperCase()}
          </Text>
        </View>

        <View style={styles.statusCard}>
          <Text style={styles.statusLabel}>FCM Token</Text>
          <Text
            style={[
              styles.statusValue,
              { color: fcmToken ? '#10b981' : '#ef4444' },
            ]}
          >
            {fcmToken ? 'OBTAINED' : 'MISSING'}
          </Text>
        </View>

        <View style={styles.statusCard}>
          <Text style={styles.statusLabel}>User ID</Text>
          <Text style={styles.statusValue}>
            {user?._id ? user._id.substring(0, 8) + '...' : 'N/A'}
          </Text>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Actions</Text>

        <TouchableOpacity
          style={styles.button}
          onPress={checkPermission}
        >
          <Text style={styles.buttonText}>1. Check Permission</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.button}
          onPress={requestPermission}
        >
          <Text style={styles.buttonText}>2. Request Permission</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.button}
          onPress={getCurrentToken}
        >
          <Text style={styles.buttonText}>3. Get FCM Token</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.button}
          onPress={registerToken}
        >
          <Text style={styles.buttonText}>4. Register with Backend</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.button}
          onPress={checkBackendTokens}
        >
          <Text style={styles.buttonText}>5. Check Backend Tokens</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.primaryButton]}
          onPress={sendTestNotification}
        >
          <Text style={[styles.buttonText, styles.primaryButtonText]}>
            📤 Send Test Notification
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.button, styles.warningButton]}
          onPress={refreshToken}
        >
          <Text style={[styles.buttonText, styles.warningButtonText]}>
            🔄 Refresh Token
          </Text>
        </TouchableOpacity>
      </View>

      {/* Test Results */}
      <View style={styles.section}>
        <View style={styles.resultsHeader}>
          <Text style={styles.sectionTitle}>Test Results</Text>
          <TouchableOpacity onPress={clearResults}>
            <Text style={styles.clearButton}>Clear</Text>
          </TouchableOpacity>
        </View>

        {testResults.length === 0 ? (
          <Text style={styles.noResults}>No tests run yet</Text>
        ) : (
          testResults.map((result, index) => (
            <View
              key={index}
              style={[
                styles.resultCard,
                { borderLeftColor: getStatusColor(result.status) },
              ]}
            >
              <View style={styles.resultHeader}>
                <Text style={styles.resultTest}>{result.test}</Text>
                <Text
                  style={[
                    styles.resultStatus,
                    { color: getStatusColor(result.status) },
                  ]}
                >
                  {result.status.toUpperCase()}
                </Text>
              </View>
              <Text style={styles.resultMessage}>{result.message}</Text>
              <Text style={styles.resultTime}>
                {new Date(result.timestamp).toLocaleTimeString()}
              </Text>
            </View>
          ))
        )}
      </View>

      {/* Token Display */}
      {fcmToken && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Current FCM Token</Text>
          <View style={styles.tokenCard}>
            <Text style={styles.tokenText} selectable>
              {fcmToken}
            </Text>
          </View>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  header: {
    backgroundColor: '#1f2937',
    padding: 20,
    paddingTop: 40,
  },
  backButton: {
    marginBottom: 8,
  },
  backArrow: {
    fontSize: 24,
    color: '#ffffff',
    fontWeight: 'bold',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#9ca3af',
  },
  statusContainer: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
  },
  statusCard: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  statusLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 4,
  },
  statusValue: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  section: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 12,
  },
  button: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  buttonText: {
    fontSize: 16,
    color: '#1f2937',
    fontWeight: '500',
  },
  primaryButton: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  primaryButtonText: {
    color: '#fff',
  },
  warningButton: {
    backgroundColor: '#f59e0b',
    borderColor: '#f59e0b',
  },
  warningButtonText: {
    color: '#fff',
  },
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  clearButton: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '600',
  },
  noResults: {
    textAlign: 'center',
    color: '#6b7280',
    padding: 20,
    backgroundColor: '#fff',
    borderRadius: 8,
  },
  resultCard: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderLeftWidth: 4,
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  resultTest: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
  },
  resultStatus: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  resultMessage: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 4,
  },
  resultTime: {
    fontSize: 11,
    color: '#9ca3af',
  },
  tokenCard: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  tokenText: {
    fontSize: 11,
    color: '#1f2937',
    fontFamily: 'monospace',
  },
});

export default NotificationTestScreen;
