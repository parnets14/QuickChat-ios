import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
} from 'react-native';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import VectorIcon from '../common/VectorIcon';
import incomingCallService from '../../services/incomingCallService';

const IncomingCallTest = () => {
  const [testRunning, setTestRunning] = useState(false);
  const [debugInfo, setDebugInfo] = useState(null);

  const testIncomingCall = () => {
    setTestRunning(true);

    console.log('🧪 Testing incoming call modal...');

    // Use the debug method
    incomingCallService.debugIncomingCall();

    setTimeout(() => {
      setTestRunning(false);
      Alert.alert('Test Complete', 'Incoming call modal should have appeared');
    }, 1000);
  };

  const testVideoCall = () => {
    setTestRunning(true);

    const testCallData = {
      consultationId: 'TEST_VIDEO_' + Date.now(),
      from: '6943aa41a517365ff302e849',
      to: 'current_user_id', // Will be replaced with actual current user ID
      fromName: 'Shubham Choudhary',
      toName: 'Test User',
      callType: 'video',
      rate: 50,
      amount: 50,
      clientPhoto: null,
    };

    console.log('🧪 Testing video call modal...');
    incomingCallService.debugIncomingCall(testCallData);

    setTimeout(() => {
      setTestRunning(false);
    }, 1000);
  };

  const testSocketConnection = async () => {
    try {
      console.log('🧪 Testing socket connection...');

      // Initialize incoming call service
      incomingCallService.initialize();

      // Get debug info
      const info = incomingCallService.getDebugInfo();
      setDebugInfo(info);

      Alert.alert(
        'Socket Test',
        'Check console for socket connection status and debug info below',
      );
    } catch (error) {
      console.error('Socket test error:', error);
      Alert.alert('Socket Error', error.message);
    }
  };

  const refreshDebugInfo = () => {
    const info = incomingCallService.getDebugInfo();
    setDebugInfo(info);
  };

  const testRealCall = () => {
    setTestRunning(true);

    // Test with real-looking data that matches web app format
    const realCallData = {
      consultationId: 'TEST_REAL_' + Date.now(),
      from: '6943aa41a517365ff302e849', // Shubham's ID from web
      to: 'current_user_id', // Will be replaced
      fromName: 'Shubham Choudhary',
      callType: 'audio',
      rate: 0,
      amount: 0,
      isFreeCall: true,
      clientPhoto: null,
    };

    console.log('🧪 Testing real call format...');
    incomingCallService.debugIncomingCall(realCallData);

    setTimeout(() => {
      setTestRunning(false);
    }, 1000);
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Incoming Call Test</Text>
      <Text style={styles.subtitle}>Debug incoming call functionality</Text>

      <TouchableOpacity
        style={[styles.button, styles.audioButton]}
        onPress={testIncomingCall}
        disabled={testRunning}
      >
        <VectorIcon name="call" size={20} color={COLORS.surface} />
        <Text style={styles.buttonText}>Test Audio Call</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, styles.videoButton]}
        onPress={testVideoCall}
        disabled={testRunning}
      >
        <VectorIcon name="videocam" size={20} color={COLORS.surface} />
        <Text style={styles.buttonText}>Test Video Call</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, styles.realButton]}
        onPress={testRealCall}
        disabled={testRunning}
      >
        <VectorIcon name="call-outline" size={20} color={COLORS.surface} />
        <Text style={styles.buttonText}>Test Real Call Format</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, styles.socketButton]}
        onPress={testSocketConnection}
        disabled={testRunning}
      >
        <VectorIcon name="wifi" size={20} color={COLORS.surface} />
        <Text style={styles.buttonText}>Test Socket</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, styles.debugButton]}
        onPress={refreshDebugInfo}
      >
        <VectorIcon
          name="information-circle"
          size={20}
          color={COLORS.surface}
        />
        <Text style={styles.buttonText}>Refresh Debug Info</Text>
      </TouchableOpacity>

      {testRunning && <Text style={styles.status}>Running test...</Text>}

      {debugInfo && (
        <View style={styles.debugInfo}>
          <Text style={styles.debugTitle}>Debug Information</Text>
          <Text style={styles.debugText}>
            Initialized: {debugInfo.isInitialized ? 'Yes' : 'No'}
          </Text>
          <Text style={styles.debugText}>
            Socket Connected: {debugInfo.socketConnected ? 'Yes' : 'No'}
          </Text>
          <Text style={styles.debugText}>
            Socket ID: {debugInfo.socketId || 'None'}
          </Text>
          <Text style={styles.debugText}>
            Has Current Call: {debugInfo.hasCurrentCall ? 'Yes' : 'No'}
          </Text>
          <Text style={styles.debugText}>
            Current User ID: {debugInfo.currentUser?.id || 'None'}
          </Text>
          <Text style={styles.debugText}>
            Current User Name: {debugInfo.currentUser?.name || 'None'}
          </Text>
          <Text style={styles.debugText}>
            Listeners Count: {debugInfo.listenersCount}
          </Text>

          {debugInfo.currentCall && (
            <View style={styles.currentCallInfo}>
              <Text style={styles.debugSubtitle}>Current Call:</Text>
              <Text style={styles.debugText}>
                From: {debugInfo.currentCall.fromName}
              </Text>
              <Text style={styles.debugText}>
                Type: {debugInfo.currentCall.callType}
              </Text>
              <Text style={styles.debugText}>
                Consultation ID: {debugInfo.currentCall.consultationId}
              </Text>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    margin: SPACING.lg,
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
  },

  title: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },

  subtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.lg,
  },

  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.md,
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },

  audioButton: {
    backgroundColor: COLORS.success,
  },

  videoButton: {
    backgroundColor: COLORS.primary,
  },

  realButton: {
    backgroundColor: '#8B5CF6', // Purple
  },

  socketButton: {
    backgroundColor: COLORS.warning,
  },

  debugButton: {
    backgroundColor: '#6B7280', // Gray
  },

  buttonText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },

  status: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    textAlign: 'center',
    marginTop: SPACING.md,
    fontStyle: 'italic',
  },

  debugInfo: {
    marginTop: SPACING.lg,
    padding: SPACING.md,
    backgroundColor: '#F3F4F6',
    borderRadius: BORDER_RADIUS.md,
  },

  debugTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },

  debugSubtitle: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: SPACING.sm,
    marginBottom: SPACING.xs,
  },

  debugText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },

  currentCallInfo: {
    marginTop: SPACING.sm,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
});

export default IncomingCallTest;
