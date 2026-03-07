/**
 * WhatsApp-like Video Call Configuration for React Native
 * Optimized for smooth, instant connection and adaptive quality
 */

export const WHATSAPP_VIDEO_CONFIG = {
  // High quality preset (WiFi/5G)
  HIGH: {
    video: {
      width: { min: 640, ideal: 1280, max: 1920 },
      height: { min: 480, ideal: 720, max: 1080 },
      frameRate: { min: 20, ideal: 30, max: 30 },
      facingMode: 'user',
    },
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      sampleRate: 48000,
    },
    encoding: {
      maxBitrate: 2500000, // 2.5 Mbps
      minBitrate: 800000,
      maxFramerate: 30,
    },
  },

  // Medium quality preset (4G/LTE)
  MEDIUM: {
    video: {
      width: { min: 480, ideal: 960, max: 1280 },
      height: { min: 360, ideal: 540, max: 720 },
      frameRate: { min: 15, ideal: 24, max: 30 },
      facingMode: 'user',
    },
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      sampleRate: 48000,
    },
    encoding: {
      maxBitrate: 1500000, // 1.5 Mbps
      minBitrate: 500000,
      maxFramerate: 24,
    },
  },

  // Low quality preset (3G/poor connection)
  LOW: {
    video: {
      width: { min: 320, ideal: 640, max: 960 },
      height: { min: 240, ideal: 480, max: 540 },
      frameRate: { min: 10, ideal: 15, max: 20 },
      facingMode: 'user',
    },
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      sampleRate: 16000,
    },
    encoding: {
      maxBitrate: 800000, // 800 Kbps
      minBitrate: 300000,
      maxFramerate: 15,
    },
  },

  // Audio-only configuration
  AUDIO_ONLY: {
    video: false,
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      sampleRate: 48000,
    },
  },
};

// Network type to quality mapping
export const NETWORK_QUALITY_MAP = {
  wifi: 'HIGH',
  '5g': 'HIGH',
  '4g': 'MEDIUM',
  lte: 'MEDIUM',
  '3g': 'LOW',
  '2g': 'LOW',
  unknown: 'MEDIUM',
};

// Quality thresholds for adaptive streaming
export const QUALITY_THRESHOLDS = {
  EXCELLENT: { packetLoss: 0.5, rtt: 50, bandwidth: 2500000 },
  GOOD: { packetLoss: 2, rtt: 150, bandwidth: 1500000 },
  FAIR: { packetLoss: 5, rtt: 300, bandwidth: 1000000 },
  POOR: { packetLoss: 10, rtt: 500, bandwidth: 500000 },
};

// Get optimal quality based on network conditions
export const getOptimalQuality = (networkType, packetLoss = 0, rtt = 0) => {
  // First check packet loss and RTT
  if (packetLoss > 8 || rtt > 400) {
    return 'LOW';
  } else if (packetLoss > 4 || rtt > 250) {
    return 'MEDIUM';
  }

  // Then check network type
  return NETWORK_QUALITY_MAP[networkType] || 'MEDIUM';
};

// Adaptive bitrate calculation (WhatsApp-style)
export const getAdaptiveBitrate = (packetLoss, rtt, currentBitrate) => {
  if (packetLoss < 1 && rtt < 100) {
    // Excellent conditions - increase bitrate
    return Math.min(currentBitrate * 1.2, 2500000);
  } else if (packetLoss < 3 && rtt < 200) {
    // Good conditions - maintain or slightly increase
    return Math.min(currentBitrate * 1.05, 1500000);
  } else if (packetLoss < 6 && rtt < 350) {
    // Fair conditions - reduce bitrate
    return Math.max(currentBitrate * 0.8, 800000);
  } else {
    // Poor conditions - significantly reduce
    return Math.max(currentBitrate * 0.6, 500000);
  }
};

// Frame rate adaptation
export const getAdaptiveFrameRate = (packetLoss, rtt) => {
  if (packetLoss < 2 && rtt < 150) {
    return 30; // Smooth
  } else if (packetLoss < 5 && rtt < 300) {
    return 24; // Good
  } else if (packetLoss < 8 && rtt < 450) {
    return 20; // Acceptable
  } else {
    return 15; // Minimum
  }
};

// Connection timeouts (WhatsApp-like)
export const CONNECTION_TIMEOUTS = {
  ICE_GATHERING: 5000, // 5 seconds
  CONNECTION: 15000, // 15 seconds
  RECONNECTION: 10000, // 10 seconds
  OFFER_ANSWER: 8000, // 8 seconds
};

export default {
  WHATSAPP_VIDEO_CONFIG,
  NETWORK_QUALITY_MAP,
  QUALITY_THRESHOLDS,
  CONNECTION_TIMEOUTS,
  getOptimalQuality,
  getAdaptiveBitrate,
  getAdaptiveFrameRate,
};
