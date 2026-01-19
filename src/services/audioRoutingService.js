// Audio Routing Service for Speaker/Earpiece Control
import { NativeModules, Platform } from 'react-native';

// Try to import react-native-incall-manager for audio routing
let InCallManager = null;
try {
  InCallManager = require('react-native-incall-manager').default;
  console.log('✅ InCallManager available');
} catch (error) {
  console.log('⚠️ InCallManager not available:', error.message);
}

class AudioRoutingService {
  constructor() {
    this.isSpeakerOn = false;
    this.isBluetoothConnected = false;
    this.currentAudioRoute = 'earpiece';
    this.onAudioRouteChange = null;
  }

  // Initialize audio routing for call
  async initializeAudioRouting(callType = 'video') {
    try {
      console.log('🔊 Initializing audio routing for:', callType);

      if (InCallManager) {
        // Start call manager
        await InCallManager.start({ media: callType });
        
        // Set default audio route based on call type
        if (callType === 'video') {
          // Video calls default to speaker
          await this.setSpeakerOn(true);
        } else {
          // Audio calls default to earpiece
          await this.setSpeakerOn(false);
        }

        // CRITICAL FIX: InCallManager doesn't have addListener in newer versions
        // Event listeners are not supported, just manage state manually
        
        console.log('✅ Audio routing initialized');
        return true;
      } else {
        console.log('⚠️ Using fallback audio routing');
        return this.initializeFallbackAudioRouting(callType);
      }
    } catch (error) {
      console.error('❌ Error initializing audio routing:', error);
      return false;
    }
  }

  // Fallback audio routing without InCallManager
  async initializeFallbackAudioRouting(callType) {
    try {
      if (Platform.OS === 'android') {
        // Try to use native Android audio manager
        const { AudioManager } = NativeModules;
        if (AudioManager) {
          if (callType === 'video') {
            await AudioManager.setSpeakerphoneOn(true);
            this.isSpeakerOn = true;
            this.currentAudioRoute = 'speaker';
          } else {
            await AudioManager.setSpeakerphoneOn(false);
            this.isSpeakerOn = false;
            this.currentAudioRoute = 'earpiece';
          }
          console.log('✅ Fallback audio routing initialized');
          return true;
        }
      }
      
      // If no native modules available, just track state
      this.isSpeakerOn = callType === 'video';
      this.currentAudioRoute = callType === 'video' ? 'speaker' : 'earpiece';
      console.log('⚠️ Audio routing state tracking only');
      return true;
    } catch (error) {
      console.error('❌ Fallback audio routing failed:', error);
      return false;
    }
  }

  // Toggle speaker on/off
  async setSpeakerOn(enabled) {
    try {
      console.log('🔊 Setting speaker:', enabled);

      if (InCallManager) {
        if (enabled) {
          await InCallManager.setForceSpeakerphoneOn(true);
          this.currentAudioRoute = 'speaker';
        } else {
          await InCallManager.setForceSpeakerphoneOn(false);
          this.currentAudioRoute = 'earpiece';
        }
      } else if (Platform.OS === 'android') {
        // Fallback to native Android
        const { AudioManager } = NativeModules;
        if (AudioManager) {
          await AudioManager.setSpeakerphoneOn(enabled);
        }
        this.currentAudioRoute = enabled ? 'speaker' : 'earpiece';
      }

      this.isSpeakerOn = enabled;
      this.onAudioRouteChange?.(this.currentAudioRoute, enabled);
      
      console.log('✅ Speaker set to:', enabled, 'Route:', this.currentAudioRoute);
      return true;
    } catch (error) {
      console.error('❌ Error setting speaker:', error);
      return false;
    }
  }

  // Toggle speaker
  async toggleSpeaker() {
    const result = await this.setSpeakerOn(!this.isSpeakerOn);
    return result ? this.isSpeakerOn : !this.isSpeakerOn;
  }

  // Get current audio route
  getCurrentAudioRoute() {
    return {
      route: this.currentAudioRoute,
      isSpeakerOn: this.isSpeakerOn,
      isBluetoothConnected: this.isBluetoothConnected,
    };
  }

  // Handle wired headset changes
  handleWiredHeadsetChange(data) {
    console.log('🎧 Wired headset change:', data);
    if (data.isPlugged) {
      this.currentAudioRoute = 'wired_headset';
      this.isSpeakerOn = false;
    } else {
      this.currentAudioRoute = this.isSpeakerOn ? 'speaker' : 'earpiece';
    }
    this.onAudioRouteChange?.(this.currentAudioRoute, this.isSpeakerOn);
  }

  // Handle proximity sensor changes
  handleProximitySensorChange(data) {
    console.log('📱 Proximity sensor change:', data);
    // Auto-switch audio route based on proximity for audio calls
    if (!this.isVideoCall && data.isNear) {
      this.setSpeakerOn(false); // Use earpiece when phone is near ear
    }
  }

  // Set call type for proximity sensor behavior
  setCallType(callType) {
    this.isVideoCall = callType === 'video';
  }

  // Get available audio routes
  getAvailableAudioRoutes() {
    const routes = ['earpiece', 'speaker'];
    
    if (this.isBluetoothConnected) {
      routes.push('bluetooth');
    }
    
    // Check for wired headset
    if (this.currentAudioRoute === 'wired_headset') {
      routes.push('wired_headset');
    }
    
    return routes;
  }

  // Cleanup audio routing
  async cleanup() {
    try {
      console.log('🔊 Cleaning up audio routing');

      if (InCallManager) {
        // CRITICAL FIX: InCallManager doesn't have removeListener in newer versions
        // Just stop the call manager
        try {
          await InCallManager.stop();
          console.log('✅ InCallManager stopped');
        } catch (stopError) {
          console.log('⚠️ Error stopping InCallManager:', stopError.message);
        }
      }

      // Reset state
      this.isSpeakerOn = false;
      this.isBluetoothConnected = false;
      this.currentAudioRoute = 'earpiece';
      this.onAudioRouteChange = null;
      
      console.log('✅ Audio routing cleaned up');
    } catch (error) {
      console.error('❌ Error cleaning up audio routing:', error);
    }
  }

  // Get audio routing status for debugging
  getAudioRoutingStatus() {
    return {
      hasInCallManager: !!InCallManager,
      currentRoute: this.currentAudioRoute,
      isSpeakerOn: this.isSpeakerOn,
      isBluetoothConnected: this.isBluetoothConnected,
      availableRoutes: this.getAvailableAudioRoutes(),
    };
  }
}

// Create singleton instance
const audioRoutingService = new AudioRoutingService();

export default audioRoutingService;