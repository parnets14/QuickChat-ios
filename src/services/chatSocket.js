import io from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG, STORAGE_KEYS } from '../config/constants';

class ChatSocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.listeners = new Map();
  }

  async connect() {
    try {
      if (this.socket && this.isConnected) {
        console.log('💬 Socket already connected');
        return this.socket;
      }

      // Get auth token
      const tokens = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
      let token = null;
      
      if (tokens) {
        const { accessToken } = JSON.parse(tokens);
        token = accessToken;
      }

      console.log('💬 Connecting to chat socket...', {
        url: API_CONFIG.SOCKET_URL,
        hasToken: !!token
      });

      this.socket = io(API_CONFIG.SOCKET_URL, {
        auth: { token },
        transports: ['websocket', 'polling'],
        timeout: 10000,
      });

      // Set up event listeners
      this.socket.on('connect', () => {
        console.log('💬 Chat socket connected');
        this.isConnected = true;
      });

      this.socket.on('connect_error', (error) => {
        console.error('💬 Chat socket connection error:', error);
        this.isConnected = false;
      });

      this.socket.on('disconnect', (reason) => {
        console.log('💬 Chat socket disconnected:', reason);
        this.isConnected = false;
      });

      return this.socket;
    } catch (error) {
      console.error('💬 Error connecting to chat socket:', error);
      throw error;
    }
  }

  disconnect() {
    if (this.socket) {
      console.log('💬 Disconnecting chat socket');
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
      this.listeners.clear();
    }
  }

  // Join a consultation room (for chat messages)
  joinConsultation(consultationId, providerId, userId) {
    if (this.socket && this.isConnected) {
      console.log('💬 Joining consultation room:', { consultationId, providerId, userId });
      this.socket.emit('consultation:join', {
        consultationId,
        providerId,
        userId
      });
    }
  }

  // Leave a consultation room
  leaveConsultation(consultationId) {
    if (this.socket && this.isConnected) {
      console.log('💬 Leaving consultation room:', consultationId);
      this.socket.emit('consultation:leave', { consultationId });
    }
  }

  // Send a consultation message
  sendConsultationMessage(messageData) {
    if (this.socket && this.isConnected) {
      console.log('📤 Sending consultation message via socket:', messageData);
      this.socket.emit('consultation:message', messageData);
    } else {
      console.error('💬 Socket not connected, cannot send message');
    }
  }

  // Send typing indicator
  sendTyping(chatId, isTyping) {
    if (this.socket && this.isConnected) {
      this.socket.emit('chat:typing', { chatId, isTyping });
    }
  }

  // Mark message as read
  markAsRead(messageId, chatId) {
    if (this.socket && this.isConnected) {
      this.socket.emit('chat:markAsRead', { messageId, chatId });
    }
  }

  // Listen for events
  on(event, callback) {
    if (this.socket) {
      this.socket.on(event, callback);
      // Store listener for cleanup
      if (!this.listeners.has(event)) {
        this.listeners.set(event, []);
      }
      this.listeners.get(event).push(callback);
    }
  }

  // Remove event listener
  off(event, callback) {
    if (this.socket) {
      this.socket.off(event, callback);
      // Remove from stored listeners
      if (this.listeners.has(event)) {
        const callbacks = this.listeners.get(event);
        const index = callbacks.indexOf(callback);
        if (index > -1) {
          callbacks.splice(index, 1);
        }
      }
    }
  }

  // Remove all listeners for an event
  removeAllListeners(event) {
    if (this.socket) {
      this.socket.removeAllListeners(event);
      this.listeners.delete(event);
    }
  }

  // Get connection status
  isSocketConnected() {
    return this.socket && this.isConnected;
  }

  // Get socket instance
  getSocket() {
    return this.socket;
  }
}

// Create singleton instance
const chatSocketService = new ChatSocketService();

export default chatSocketService;