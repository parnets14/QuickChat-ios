import React, { useState, useEffect } from 'react';
import { useNavigation } from '@react-navigation/native';
import IncomingCallModal from '../call/IncomingCallModal';
import incomingCallService from '../../services/incomingCallService';

const IncomingCallProvider = ({ children }) => {
  const navigation = useNavigation();

  const [showIncomingCall, setShowIncomingCall] = useState(false);
  const [callData, setCallData] = useState(null);

  useEffect(() => {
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
  }, []);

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
