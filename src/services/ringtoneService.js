import { Platform } from 'react-native';
import InCallManager from 'react-native-incall-manager';

class RingtoneService {
  constructor() {
    this.isRinging = false;
    this.ringtoneTimer = null;
    this.isCallActive = false;
  }

  // Start ringtone for incoming call
  startRingtone() {
    if (this.isRinging) {
      console.log('🔔 Ringtone already playing');
      return;
    }

    try {
      console.log('🔔 Starting ringtone...');
      this.isRinging = true;

      if (Platform.OS === 'ios') {
        // iOS: use 'playback' category so it plays even when silent switch is off
        // and _BUNDLE_ to use incallmanager_ringtone.mp3 from the iOS bundle.
        // Falls back to _DEFAULT_ if bundle file is missing.
        InCallManager.startRingtone('_BUNDLE_', null, 'playback', -1);
      } else {
        InCallManager.startRingtone('_BUNDLE_');
      }

      // Auto-stop ringtone after 30 seconds if not manually stopped
      this.ringtoneTimer = setTimeout(() => {
        console.log('🔔 Auto-stopping ringtone after 30 seconds');
        this.stopRingtone();
      }, 30000);

      console.log('✅ Ringtone started successfully');
    } catch (error) {
      console.error('❌ Error starting ringtone:', error);
      this.isRinging = false;
    }
  }

  // Start ringback tone for outgoing call
  startRingback() {
    if (this.isRinging) {
      console.log('🔔 Ringback already playing');
      return;
    }

    try {
      console.log('🔔 Starting ringback tone...');
      this.isRinging = true;

      // Start ringback tone (the tone you hear when calling someone)
      InCallManager.startRingback('_BUNDLE_');
      
      // Auto-stop ringback after 60 seconds if not manually stopped
      this.ringtoneTimer = setTimeout(() => {
        console.log('🔔 Auto-stopping ringback after 60 seconds');
        this.stopRingback();
      }, 60000);
      
      console.log('✅ Ringback started successfully');
    } catch (error) {
      console.error('❌ Error starting ringback:', error);
      this.isRinging = false;
    }
  }

  // Stop ringback tone
  stopRingback() {
    if (!this.isRinging) {
      return;
    }

    try {
      console.log('🔔 Stopping ringback...');
      
      InCallManager.stopRingback();
      
      this.isRinging = false;
      
      if (this.ringtoneTimer) {
        clearTimeout(this.ringtoneTimer);
        this.ringtoneTimer = null;
      }
      
      console.log('✅ Ringback stopped successfully');
    } catch (error) {
      console.error('❌ Error stopping ringback:', error);
      this.isRinging = false;
      if (this.ringtoneTimer) {
        clearTimeout(this.ringtoneTimer);
        this.ringtoneTimer = null;
      }
    }
  }

  // Stop ringtone
  stopRingtone() {
    if (!this.isRinging) {
      console.log('🔔 Ringtone not playing');
      return;
    }

    try {
      console.log('🔔 Stopping ringtone...');
      
      // Stop ringtone
      InCallManager.stopRingtone();
      
      this.isRinging = false;
      
      if (this.ringtoneTimer) {
        clearTimeout(this.ringtoneTimer);
        this.ringtoneTimer = null;
      }
      
      console.log('✅ Ringtone stopped successfully');
    } catch (error) {
      console.error('❌ Error stopping ringtone:', error);
      // Force reset state even if stop fails
      this.isRinging = false;
      if (this.ringtoneTimer) {
        clearTimeout(this.ringtoneTimer);
        this.ringtoneTimer = null;
      }
    }
  }

  // Start call audio (when call is accepted)
  startCallAudio(isVideo = false) {
    try {
      console.log('📞 Starting call audio...');
      
      // Stop ringtone first
      this.stopRingtone();
      
      // Mark call as active
      this.isCallActive = true;
      
      // Start call audio with proper media type
      InCallManager.start({
        media: isVideo ? 'video' : 'audio',
        auto: true,
        ringback: '',
      });
      
      console.log('✅ Call audio started');
    } catch (error) {
      console.error('❌ Error starting call audio:', error);
    }
  }

  // Stop call audio (when call ends)
  stopCallAudio() {
    try {
      console.log('📞 Stopping call audio...');
      
      // Stop ringtone if still playing
      this.stopRingtone();
      
      // Mark call as inactive
      this.isCallActive = false;
      
      // Stop call audio
      InCallManager.stop();
      
      console.log('✅ Call audio stopped');
    } catch (error) {
      console.error('❌ Error stopping call audio:', error);
    }
  }

  // Toggle speaker
  toggleSpeaker(currentState = false) {
    try {
      // Toggle the speaker state
      const newState = !currentState;
      
      InCallManager.setForceSpeakerphoneOn(newState);
      
      console.log(`🔊 Speaker toggled to: ${newState}`);
      return newState;
    } catch (error) {
      console.error('❌ Error toggling speaker:', error);
      return currentState;
    }
  }

  // Get current audio route (deprecated - InCallManager doesn't support this in newer versions)
  getCurrentAudioRoute() {
    // InCallManager doesn't have getAudioUriJS in newer versions
    // Return a default state - apps should track speaker state themselves
    console.log('ℹ️ getCurrentAudioRoute is not supported in this version of InCallManager');
    return {
      route: 'Unknown',
      isSpeakerOn: false,
    };
  }

  // Set speaker on/off
  setSpeaker(enabled) {
    try {
      InCallManager.setForceSpeakerphoneOn(enabled);
      console.log(`🔊 Speaker set to: ${enabled}`);
    } catch (error) {
      console.error('❌ Error setting speaker:', error);
    }
  }

  // Cleanup
  cleanup() {
    console.log('🧹 Cleaning up ringtone service...');
    this.stopRingtone();
    this.stopRingback();
    this.stopCallAudio();
    this.isCallActive = false;
  }
  
  // Check if ringtone is currently playing
  isRingtoneActive() {
    return this.isRinging;
  }
  
  // Check if call is active
  isCallInProgress() {
    return this.isCallActive;
  }
}

export default new RingtoneService();
