// Mock WebRTC implementation for development
export class RTCPeerConnection {
  constructor(configuration) {
    this.configuration = configuration;
    this.connectionState = 'new';
    this.iceConnectionState = 'new';
    this.localDescription = null;
    this.remoteDescription = null;
    
    // Mock callbacks
    this.onicecandidate = null;
    this.onaddstream = null;
    this.onconnectionstatechange = null;
    this.oniceconnectionstatechange = null;
    
    console.log('[MockWebRTC] RTCPeerConnection created');
  }
  
  async createOffer(options = {}) {
    console.log('[MockWebRTC] Creating offer');
    return {
      type: 'offer',
      sdp: 'mock-offer-sdp-' + Date.now()
    };
  }
  
  async createAnswer(options = {}) {
    console.log('[MockWebRTC] Creating answer');
    return {
      type: 'answer',
      sdp: 'mock-answer-sdp-' + Date.now()
    };
  }
  
  async setLocalDescription(description) {
    console.log('[MockWebRTC] Setting local description:', description.type);
    this.localDescription = description;
  }
  
  async setRemoteDescription(description) {
    console.log('[MockWebRTC] Setting remote description:', description.type);
    this.remoteDescription = description;
    
    // Simulate connection state changes
    setTimeout(() => {
      this.connectionState = 'connected';
      this.iceConnectionState = 'connected';
      if (this.onconnectionstatechange) {
        this.onconnectionstatechange();
      }
      if (this.oniceconnectionstatechange) {
        this.oniceconnectionstatechange();
      }
    }, 1000);
  }
  
  async addIceCandidate(candidate) {
    console.log('[MockWebRTC] Adding ICE candidate');
  }
  
  addStream(stream) {
    console.log('[MockWebRTC] Adding stream');
    // Simulate remote stream
    setTimeout(() => {
      if (this.onaddstream) {
        this.onaddstream({ stream: new MockMediaStream() });
      }
    }, 500);
  }
  
  addTrack(track, stream) {
    console.log('[MockWebRTC] Adding track');
  }
  
  close() {
    console.log('[MockWebRTC] Closing connection');
    this.connectionState = 'closed';
  }
}

export class RTCSessionDescription {
  constructor(description) {
    this.type = description.type;
    this.sdp = description.sdp;
  }
}

export class RTCIceCandidate {
  constructor(candidate) {
    this.candidate = candidate.candidate;
    this.sdpMLineIndex = candidate.sdpMLineIndex;
    this.sdpMid = candidate.sdpMid;
  }
}

class MockMediaStream {
  constructor() {
    this.id = 'mock-stream-' + Date.now();
    this.active = true;
    this.tracks = [];
  }
  
  getAudioTracks() {
    return [new MockMediaStreamTrack('audio')];
  }
  
  getVideoTracks() {
    return [new MockMediaStreamTrack('video')];
  }
  
  getTracks() {
    return [...this.getAudioTracks(), ...this.getVideoTracks()];
  }
  
  addTrack(track) {
    this.tracks.push(track);
  }
  
  toURL() {
    return `mock://stream/${this.id}`;
  }
}

class MockMediaStreamTrack {
  constructor(kind) {
    this.kind = kind;
    this.id = `mock-track-${kind}-${Date.now()}`;
    this.enabled = true;
    this.readyState = 'live';
  }
  
  stop() {
    this.readyState = 'ended';
  }
  
  _switchCamera() {
    console.log('[MockWebRTC] Switching camera');
  }
}

export const MediaStream = MockMediaStream;

export const mediaDevices = {
  async getUserMedia(constraints) {
    console.log('[MockWebRTC] Getting user media:', constraints);
    
    // Simulate permission request
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(new MockMediaStream());
      }, 500);
    });
  },
  
  async enumerateDevices() {
    return [
      { deviceId: 'mock-audio-input', kind: 'audioinput', label: 'Mock Microphone' },
      { deviceId: 'mock-video-input', kind: 'videoinput', label: 'Mock Camera' },
    ];
  }
};

// Mock RTCView component
export const RTCView = ({ streamURL, style, objectFit, mirror, ...props }) => {
  const React = require('react');
  const { View, Text } = require('react-native');
  
  return React.createElement(View, {
    style: [
      style,
      {
        backgroundColor: '#1a1a1a',
        justifyContent: 'center',
        alignItems: 'center',
      }
    ]
  }, React.createElement(Text, {
    style: { color: 'white', fontSize: 16 }
  }, mirror ? 'Local Video' : 'Remote Video'));
};