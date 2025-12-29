import {
  RTCPeerConnection,
  RTCSessionDescription,
  RTCIceCandidate,
  mediaDevices,
  MediaStream,
} from '../services/webrtcMock';
import { SOCKET_EVENTS } from '../config/constants';

class WebRTCService {
  constructor(socket, consultationId) {
    this.socket = socket;
    this.consultationId = consultationId;
    this.peerConnection = null;
    this.localStream = null;
    this.remoteStream = null;
    this.isInitiator = false;
    
    // Callbacks
    this.onLocalStream = null;
    this.onRemoteStream = null;
    this.onConnectionStateChange = null;
    
    this.setupPeerConnection();
    this.setupSocketListeners();
  }
  
  setupPeerConnection() {
    const configuration = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
      ],
    };
    
    this.peerConnection = new RTCPeerConnection(configuration);
    
    // Handle ICE candidates
    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket.emit(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, {
          consultationId: this.consultationId,
          candidate: event.candidate,
        });
      }
    };
    
    // Handle remote stream
    this.peerConnection.onaddstream = (event) => {
      this.remoteStream = event.stream;
      if (this.onRemoteStream) {
        this.onRemoteStream(event.stream);
      }
    };
    
    // Handle connection state changes
    this.peerConnection.onconnectionstatechange = () => {
      const state = this.peerConnection.connectionState;
      console.log('WebRTC connection state:', state);
      
      if (this.onConnectionStateChange) {
        this.onConnectionStateChange(state);
      }
    };
    
    // Handle ICE connection state changes
    this.peerConnection.oniceconnectionstatechange = () => {
      const state = this.peerConnection.iceConnectionState;
      console.log('ICE connection state:', state);
    };
  }
  
  setupSocketListeners() {
    this.socket.on(SOCKET_EVENTS.WEBRTC_OFFER, async (data) => {
      try {
        await this.handleOffer(data.offer);
      } catch (error) {
        console.error('Error handling offer:', error);
      }
    });
    
    this.socket.on(SOCKET_EVENTS.WEBRTC_ANSWER, async (data) => {
      try {
        await this.handleAnswer(data.answer);
      } catch (error) {
        console.error('Error handling answer:', error);
      }
    });
    
    this.socket.on(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE, async (data) => {
      try {
        await this.handleIceCandidate(data.candidate);
      } catch (error) {
        console.error('Error handling ICE candidate:', error);
      }
    });
  }
  
  async startCall(isVideo = false) {
    try {
      console.log('Starting call, video:', isVideo);
      this.isInitiator = true;
      
      // Get user media
      this.localStream = await mediaDevices.getUserMedia({
        audio: true,
        video: isVideo ? {
          width: { min: 640, ideal: 1280 },
          height: { min: 480, ideal: 720 },
          frameRate: { min: 16, ideal: 30 },
          facingMode: 'user',
        } : false,
      });
      
      // Add stream to peer connection
      this.peerConnection.addStream(this.localStream);
      
      // Notify callback
      if (this.onLocalStream) {
        this.onLocalStream(this.localStream);
      }
      
      // Create and send offer
      const offer = await this.peerConnection.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: isVideo,
      });
      
      await this.peerConnection.setLocalDescription(offer);
      
      this.socket.emit(SOCKET_EVENTS.WEBRTC_OFFER, {
        consultationId: this.consultationId,
        offer: offer,
      });
      
      return this.localStream;
    } catch (error) {
      console.error('Error starting call:', error);
      throw error;
    }
  }
  
  async answerCall(isVideo = false) {
    try {
      console.log('Answering call, video:', isVideo);
      
      // Get user media
      this.localStream = await mediaDevices.getUserMedia({
        audio: true,
        video: isVideo ? {
          width: { min: 640, ideal: 1280 },
          height: { min: 480, ideal: 720 },
          frameRate: { min: 16, ideal: 30 },
          facingMode: 'user',
        } : false,
      });
      
      // Add stream to peer connection
      this.peerConnection.addStream(this.localStream);
      
      // Notify callback
      if (this.onLocalStream) {
        this.onLocalStream(this.localStream);
      }
      
      return this.localStream;
    } catch (error) {
      console.error('Error answering call:', error);
      throw error;
    }
  }
  
  async handleOffer(offer) {
    try {
      console.log('Handling offer');
      
      // Set remote description
      await this.peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
      
      // Create and send answer
      const answer = await this.peerConnection.createAnswer();
      await this.peerConnection.setLocalDescription(answer);
      
      this.socket.emit(SOCKET_EVENTS.WEBRTC_ANSWER, {
        consultationId: this.consultationId,
        answer: answer,
      });
    } catch (error) {
      console.error('Error handling offer:', error);
      throw error;
    }
  }
  
  async handleAnswer(answer) {
    try {
      console.log('Handling answer');
      await this.peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
    } catch (error) {
      console.error('Error handling answer:', error);
      throw error;
    }
  }
  
  async handleIceCandidate(candidate) {
    try {
      await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (error) {
      console.error('Error handling ICE candidate:', error);
    }
  }
  
  toggleMute() {
    if (this.localStream) {
      const audioTrack = this.localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        return !audioTrack.enabled; // Return muted state
      }
    }
    return false;
  }
  
  toggleVideo() {
    if (this.localStream) {
      const videoTrack = this.localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        return !videoTrack.enabled; // Return video off state
      }
    }
    return false;
  }
  
  switchCamera() {
    if (this.localStream) {
      const videoTrack = this.localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack._switchCamera();
      }
    }
  }
  
  async upgradeToVideo() {
    try {
      if (!this.localStream) return;
      
      // Get video stream
      const videoStream = await mediaDevices.getUserMedia({
        video: {
          width: { min: 640, ideal: 1280 },
          height: { min: 480, ideal: 720 },
          frameRate: { min: 16, ideal: 30 },
          facingMode: 'user',
        }
      });
      
      // Add video track to existing stream
      const videoTrack = videoStream.getVideoTracks()[0];
      this.localStream.addTrack(videoTrack);
      
      // Add track to peer connection
      this.peerConnection.addTrack(videoTrack, this.localStream);
      
      // Renegotiate
      if (this.isInitiator) {
        const offer = await this.peerConnection.createOffer();
        await this.peerConnection.setLocalDescription(offer);
        
        this.socket.emit(SOCKET_EVENTS.WEBRTC_OFFER, {
          consultationId: this.consultationId,
          offer: offer,
        });
      }
      
      return true;
    } catch (error) {
      console.error('Error upgrading to video:', error);
      return false;
    }
  }
  
  endCall() {
    console.log('Ending call');
    
    // Stop local stream
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => {
        track.stop();
      });
      this.localStream = null;
    }
    
    // Close peer connection
    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }
    
    // Clear remote stream
    this.remoteStream = null;
    
    // Remove socket listeners
    this.socket.off(SOCKET_EVENTS.WEBRTC_OFFER);
    this.socket.off(SOCKET_EVENTS.WEBRTC_ANSWER);
    this.socket.off(SOCKET_EVENTS.WEBRTC_ICE_CANDIDATE);
  }
  
  getConnectionState() {
    return this.peerConnection ? this.peerConnection.connectionState : 'closed';
  }
  
  getLocalStream() {
    return this.localStream;
  }
  
  getRemoteStream() {
    return this.remoteStream;
  }
}

export default WebRTCService;