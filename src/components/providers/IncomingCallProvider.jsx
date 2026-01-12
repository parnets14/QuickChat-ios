import React, { useState, useEffect } from 'react';
import { useNavigation } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import IncomingCallModal from '../call/IncomingCallModal';
import incomingCallService from '../../services/incomingCallService';
import {
  selectIsAuthenticated,
  selectIsGuest,
} from '../../store/slices/authSlice';

const IncomingCallProvider = ({ children }) => {
  const navigation = useNavigation();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isGuest = useSelector(selectIsGuest);

  const [showIncomingCall, setShowIncomingCall] = useState(false);
  const [callData, setCallData] = useState(null);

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

  const handleCallCancelled = () => {
    console.log('📞 IncomingCallProvider: Call was cancelled');
    setShowIncomingCall(false);
    setCallData(null);
  };

  const handleCallTimeout = () => {
    console.log('📞 IncomingCallProvider: Call timed out');
    setShowIncomingCall(false);
    setCallData(null);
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

    incomingCallService.acceptCall();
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

      {/* Global Incoming Call Modal */}
      <IncomingCallModal
        visible={showIncomingCall}
        callData={callData}
        onAccept={handleAcceptCall}
        onReject={handleRejectCall}
        onIgnore={handleIgnoreCall}
      />
    </>
  );
};

export default IncomingCallProvider;
