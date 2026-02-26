import React, { useState, useEffect, useRef } from 'react';
import { useNavigation } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import { Modal, Animated } from 'react-native';
import { useTranslation } from 'react-i18next';
import IncomingCallScreen from '../call/IncomingCallScreen';
import CallCutModal from '../call/CallCutModal';
import incomingCallService from '../../services/incomingCallService';
import {
  selectIsAuthenticated,
  selectIsGuest,
} from '../../store/slices/authSlice';

const IncomingCallProvider = ({ children }) => {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isGuest = useSelector(selectIsGuest);

  const [showIncomingCall, setShowIncomingCall] = useState(false);
  const [callData, setCallData] = useState(null);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  // Call cut modal state
  const [showCallCutModal, setShowCallCutModal] = useState(false);
  const [callCutData, setCallCutData] = useState(null);

  useEffect(() => {
    // CRITICAL FIX: Only initialize incoming call service when user is authenticated
    // This prevents socket connection attempts during registration/login flow
    if (!isAuthenticated && !isGuest) {
      console.log(
        '📞 IncomingCallProvider: User not authenticated, skipping initialization',
      );
      return;
    }

    console.log(
      '📞 IncomingCallProvider: User authenticated, initializing incoming call service',
    );

    // Initialize incoming call service
    incomingCallService.initialize();

    // Set up listeners
    const unsubscribeIncomingCall = incomingCallService.addListener(
      'incoming_call',
      handleIncomingCall,
    );

    const unsubscribeCallCancelled = incomingCallService.addListener(
      'call_cancelled',
      handleCallCancelled,
    );

    const unsubscribeCallTimeout = incomingCallService.addListener(
      'call_timeout',
      handleCallTimeout,
    );

    const unsubscribeCallAccepted = incomingCallService.addListener(
      'call_accepted',
      handleCallAccepted,
    );

    return () => {
      unsubscribeIncomingCall();
      unsubscribeCallCancelled();
      unsubscribeCallTimeout();
      unsubscribeCallAccepted();
    };
  }, [isAuthenticated, isGuest]); // Re-run when authentication state changes

  const handleIncomingCall = incomingCallData => {
    console.log('📞 IncomingCallProvider: Showing incoming call modal');
    setCallData(incomingCallData);
    setShowIncomingCall(true);
  };

  const handleCallCancelled = (data) => {
    console.log('📞 IncomingCallProvider: Call was cancelled', data);
    setShowIncomingCall(false);
    setCallData(null);

    // Show call cut modal with cancellation info
    if (data) {
      setCallCutData({
        cancelledByName: data.cancelledByName || 'Other party',
        cancelledByRole: data.cancelledBy || 'user',
        reason: data.reason || 'manual_cancel',
      });
      setShowCallCutModal(true);

      // Auto-close modal after 3 seconds
      setTimeout(() => {
        setShowCallCutModal(false);
        setCallCutData(null);
      }, 3000);
    }
  };

  const handleCallTimeout = (data) => {
    console.log('📞 IncomingCallProvider: Call timed out', data);
    setShowIncomingCall(false);
    setCallData(null);

    // Show call cut modal for timeout
    setCallCutData({
      cancelledByName: 'System',
      cancelledByRole: 'system',
      reason: data?.reason || 'timeout',
    });
    setShowCallCutModal(true);

    // Auto-close modal after 3 seconds
    setTimeout(() => {
      setShowCallCutModal(false);
      setCallCutData(null);
    }, 3000);
  };

  const handleCallAccepted = acceptedCallData => {
    console.log(
      '📞 IncomingCallProvider: Call accepted, navigating to consultation room',
    );

    // Hide modal
    setShowIncomingCall(false);
    setCallData(null);

    // Navigate to consultation room with correct parameters
    // The mobile user is the PROVIDER receiving the call
    // The web user (from) is the CLIENT making the call
    navigation.navigate('ConsultationRoom', {
      consultationId: acceptedCallData.consultationId,
      providerId: acceptedCallData.to, // Mobile user is the provider
      clientId: acceptedCallData.from, // Web user is the client
      providerName: acceptedCallData.fromName || 'Client', // Use client name as partner name
      clientName: acceptedCallData.fromName, // Web user name
      mode: acceptedCallData.callType || acceptedCallData.type || 'audio',
      consultationType:
        acceptedCallData.callType || acceptedCallData.type || 'audio',
      rate: acceptedCallData.rate || acceptedCallData.amount || 0,
      isIncomingCall: true,
      callAccepted: true, // Mark that call was accepted
      isProvider: true, // Mobile user is acting as provider
    });

    // DEBUG: Log navigation parameters
    console.log('📞 Navigating to ConsultationRoom with params:', {
      consultationId: acceptedCallData.consultationId,
      mode: acceptedCallData.callType || acceptedCallData.type || 'audio',
      consultationType: acceptedCallData.callType || acceptedCallData.type || 'audio',
      callType: acceptedCallData.callType,
      type: acceptedCallData.type,
      isProvider: true,
    });
  };

  const handleAcceptCall = () => {
    console.log('📞 IncomingCallProvider: User accepted call');

    // Prevent duplicate acceptance calls
    if (!callData) {
      console.log(
        '⚠️ No call data available, call may have already been processed',
      );
      return;
    }

    // Smooth fade out animation before transitioning
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      incomingCallService.acceptCall();
      // Reset fade animation for next call
      fadeAnim.setValue(1);
    });
  };

  const handleRejectCall = () => {
    console.log('📞 IncomingCallProvider: User rejected call');
    incomingCallService.rejectCall();
    setShowIncomingCall(false);
    setCallData(null);
  };

  const handleIgnoreCall = () => {
    console.log('📞 IncomingCallProvider: User ignored call');
    incomingCallService.ignoreCall();
    setShowIncomingCall(false);
    setCallData(null);
  };

  return (
    <>
      {children}

      {/* Global Incoming Call Screen - Full Screen Experience */}
      <Modal
        visible={showIncomingCall}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={handleRejectCall}
      >
        {showIncomingCall && callData && (
          <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
            <IncomingCallScreen
              callerName={callData.fromName || callData.clientName || t('provider.unknownCaller')}
              callerPhoto={callData.fromPhoto || callData.clientPhoto || callData.profilePhoto}
              callType={callData.callType || callData.type || 'video'}
              onAccept={handleAcceptCall}
              onReject={handleRejectCall}
            />
          </Animated.View>
        )}
      </Modal>

      {/* Call Cut Modal */}
      <CallCutModal
        visible={showCallCutModal}
        cancelledByName={callCutData?.cancelledByName}
        cancelledByRole={callCutData?.cancelledByRole}
        reason={callCutData?.reason}
        onClose={() => {
          setShowCallCutModal(false);
          setCallCutData(null);
        }}
      />
    </>
  );
};

export default IncomingCallProvider;
