/**
 * Video Quality Configuration for React Native WebRTC
 * Optimized for smooth video calling with high quality
 */

export const VIDEO_QUALITY_PRESETS = {
  // High quality for good network conditions
  HIGH: {
    video: {
      width: { ideal: 1280, max: 1920 },
      height: { ideal: 720, max: 1080 },
      frameRate: { ideal: 30, max: 30 },
      facingMode: 'user',
    },
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      sampleRate: 48000,
      channelCount: 1,
    },
    encoding: {
      maxBitrate: 2500000, // 2.5 Mbps
      maxFramerate: 30,
    },
  },

  // Medium quality for moderate network
  MEDIUM: {
    video: {
      width: { ideal: 960, max: 1280 },
      height: { ideal: 540, max: 720 },
      frameRate: { ideal: 24, max: 30 },
      facingMode: 'user',
    },
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      sampleRate: 48000,
      channelCount: 1,
    },
    encoding: {
      maxBitrate: 1500000, // 1.5 Mbps
      maxFramerate: 24,
    },
  },

  // Low quality for poor network
  LOW: {
    video: {
      width: { ideal: 640, max: 960 },
      height: { ideal: 360, max: 540 },
      frameRate: { ideal: 15, max: 24 },
      facingMode: 'user',
    },
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      sampleRate: 16000,
      channelCount: 1,
    },
    encoding: {
      maxBitrate: 800000, // 800 Kbps
      maxFramerate: 15,
    },
  },
};

// Audio-only constraints
export const AUDIO_ONLY_CONSTRAINTS = {
  video: false,
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    sampleRate: 48000,
    channelCount: 1,
  },
};

// Adaptive quality thresholds
export const QUALITY_THRESHOLDS = {
  PACKET_LOSS: {
    LOW: 2, // < 2% packet loss = high quality
    MEDIUM: 5, // 2-5% packet loss = medium quality
    HIGH: 10, // > 5% packet loss = low quality
  },
  RTT: {
    LOW: 100, // < 100ms RTT = high quality
    MEDIUM: 250, // 100-250ms RTT = medium quality
    HIGH: 500, // > 250ms RTT = low quality
  },
};

// Get optimal quality based on network conditions
export const getOptimalQuality = (networkType, packetLoss = 0, rtt = 0) => {
  // Check packet loss first
  if (packetLoss > QUALITY_THRESHOLDS.PACKET_LOSS.MEDIUM) {
    return 'LOW';
  }

  // Check RTT
  if (rtt > QUALITY_THRESHOLDS.RTT.MEDIUM) {
    return 'MEDIUM';
  }

  // Check network type
  switch (networkType) {
    case 'wifi':
    case '5g':
      return 'HIGH';
    case '4g':
    case 'lte':
      return packetLoss < QUALITY_THRESHOLDS.PACKET_LOSS.LOW ? 'HIGH' : 'MEDIUM';
    case '3g':
    case '2g':
      return 'LOW';
    default:
      return 'MEDIUM';
  }
};

export default {
  VIDEO_QUALITY_PRESETS,
  AUDIO_ONLY_CONSTRAINTS,
  QUALITY_THRESHOLDS,
  getOptimalQuality,
};
