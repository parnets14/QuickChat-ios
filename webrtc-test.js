
// Simple WebRTC Test
// Add this to your App.js to test WebRTC availability

import React, { useEffect } from 'react';

const testWebRTC = () => {
  try {
    console.log('🔍 Testing WebRTC availability...');
    
    const webrtc = require('react-native-webrtc');
    
    if (webrtc && webrtc.RTCPeerConnection) {
      console.log('✅ WebRTC is available!');
      
      // Test peer connection creation
      const testConfig = {
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
      };
      
      const pc = new webrtc.RTCPeerConnection(testConfig);
      console.log('✅ Peer connection created successfully');
      
      pc.close();
      console.log('✅ WebRTC test completed successfully');
      
      return true;
    } else {
      console.log('❌ WebRTC components not available');
      return false;
    }
  } catch (error) {
    console.log('❌ WebRTC test failed:', error.message);
    return false;
  }
};

// Add this to your App component's useEffect
export const WebRTCTest = () => {
  useEffect(() => {
    testWebRTC();
  }, []);
  
  return null;
};

export default testWebRTC;
