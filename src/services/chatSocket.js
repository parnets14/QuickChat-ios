import io from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG, STORAGE_KEYS } from '../config/constants';
import networkService from './networkService';

class ChatSocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.listeners = new Map();
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectTimeout = null;
    this.isReconnecting = false;
    this.lastConnectionParams = null;

    // Listen for network changes
    this.setupNetworkListener();
  }

  // Setup network change listener
  setupNetworkListener() {
    networkService.addListener((event, data) => {
      console.log('💬 Socket received network event:', event, data);

      switch (event) {
        case 'disconnected':
          this.handleNetworkDisconnection();
          break;

        case 'connected':
        case 'reconnect':
          this.handleNetworkReconnection();
          break;

        case 'network_type_changed':
          this.handleNetworkTypeChange(data);
          break;
      }
    });
  }

  // Handle network disconnection
  handleNetworkDisconnection() {
    console.log(
      '💬 Network disconnected, socket will be handled by socket.io reconnection',
    );
    // Socket.io will handle reconnection automatically, but we track the state
    this.isReconnecting = true;
  }

  // Handle network reconnection
  async handleNetworkReconnection() {
    console.log('💬 Network reconnected, checking socket connection...');

    if (!this.socket || !this.isConnected) {
      console.log('💬 Socket not connected, attempting to reconnect...');
      await this.reconnect();
    } else {
      console.log('💬 Socket already connected');
    }

    this.isReconnecting = false;
    this.reconnectAttempts = 0;
  }

  // Handle network type change (WiFi ↔ Mobile Data)
  async handleNetworkTypeChange(data) {
    console.log('💬 Network type changed, checking socket stability...', data);

    // Give the connection a moment to stabilize
    setTimeout(async () => {
      if (!this.socket || !this.isConnected) {
        console.log(
          '💬 Socket disconnected after network change, reconnecting...',
        );
        await this.reconnect();
      } else {
        // Test the connection
        this.testConnection();
      }
    }, 2000);
  }

  // Test socket connection
  testConnection() {
    if (this.socket && this.isConnected) {
      console.log('💬 Testing socket connection...');

      const timeout = setTimeout(() => {
        console.log('💬 Connection test timeout, reconnecting...');
        this.reconnect();
      }, 5000);

      this.socket.emit('ping', response => {
        clearTimeout(timeout);
        console.log('💬 Connection test successful:', response);
      });
    }
  }

  // Join user room for incoming call notifications
  async joinUserRoom() {
    try {
      // Get current user from storage - check both regular and guest users
      const tokens = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
      const userInfo = await AsyncStorage.getItem(STORAGE_KEYS.USER_DATA);
      const guestData = await AsyncStorage.getItem(STORAGE_KEYS.GUEST_DATA);

      let user = null;
      let userId = null;

      if (tokens && userInfo) {
        // Regular user
        user = JSON.parse(userInfo);
        userId = user._id || user.id;
        console.log('💬 Setting up room for regular user:', user.fullName);
      } else if (guestData) {
        // Guest user
        user = JSON.parse(guestData);
        userId = user.id || user._id; // Guest uses 'id' field, not '_id'
        console.log('💬 Setting up room for guest user:', user.name);
      }

      if (!userId) {
        console.log('💬 No user ID available, cannot join user room');
        return;
      }

      console.log('💬 Joining user room for incoming calls:', userId);

      if (this.socket && this.isConnected) {
        // User room is automatically joined by backend on connection
        // No need to emit user:join as backend handles this in socket connection
        console.log(
          '💬 User room automatically joined by backend on connection',
        );

        // Join provider room if user is a service provider (only for regular users, not guests)
        if (user.isServiceProvider && !user.isGuest) {
          console.log('💬 Also joining provider room:', userId);
          // Temporarily disable to debug bind error
          // this.socket.emit('provider:join', {
          //   providerId: userId,
          // });
          console.log(
            '💬 Provider room join temporarily disabled for debugging',
          );
        }

        console.log(
          '✅ User room setup complete for incoming call notifications',
        );
      } else {
        console.log('💬 Socket not connected, cannot join user room');
      }
    } catch (error) {
      console.error('❌ Error joining user room:', error);
    }
  }

  async connect() {
    try {
      if (this.socket && this.isConnected) {
        console.log('💬 Socket already connected');
        return this.socket;
      }

      // Check network connectivity first
      const networkState = await networkService.checkConnection();
      if (!networkState.isConnected) {
        throw new Error('No internet connection available');
      }

      // Get auth token - check both regular user and guest tokens
      const tokens = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
      const guestData = await AsyncStorage.getItem(STORAGE_KEYS.GUEST_DATA);
      let token = null;

      if (tokens) {
        // Regular user token
        const { accessToken } = JSON.parse(tokens);
        token = accessToken;
        console.log('💬 Using regular user token for socket connection');
      } else if (guestData) {
        // Guest user token
        const guest = JSON.parse(guestData);
        token = guest.token;
        console.log('💬 Using guest user token for socket connection');
      }

      // CRITICAL FIX: Don't connect socket during registration flow
      if (!token) {
        console.log(
          '💬 No auth token available - skipping socket connection during registration/login flow',
        );
        throw new Error('Authentication required for socket connection');
      }

      // Store connection params for reconnection
      this.lastConnectionParams = { token };

      console.log('💬 Connecting to chat socket...', {
        url: API_CONFIG.SOCKET_URL,
        hasToken: !!token,
        networkType: networkState.type,
      });

      this.socket = io(API_CONFIG.SOCKET_URL, {
        auth: { token },
        transports: ['websocket', 'polling'],
        timeout: 10000,
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        maxReconnectionAttempts: 5,
        randomizationFactor: 0.5,
      });

      // Set up event listeners
      this.setupSocketListeners();

      return this.socket;
    } catch (error) {
      console.error('💬 Error connecting to chat socket:', error);
      throw error;
    }
  }

  // Setup socket event listeners
  setupSocketListeners() {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('💬 Chat socket connected');
      this.isConnected = true;
      this.isReconnecting = false;
      this.reconnectAttempts = 0;

      if (this.reconnectTimeout) {
        clearTimeout(this.reconnectTimeout);
        this.reconnectTimeout = null;
      }

      // Join user room for incoming call notifications
      this.joinUserRoom();
    });

    this.socket.on('connect_error', error => {
      console.error('💬 Chat socket connection error:', error);
      this.isConnected = false;
      this.handleConnectionError(error);
    });

    this.socket.on('disconnect', reason => {
      console.log('💬 Chat socket disconnected:', reason);
      this.isConnected = false;

      // Handle different disconnect reasons
      if (reason === 'io server disconnect') {
        // Server initiated disconnect, try to reconnect
        this.scheduleReconnect();
      } else if (reason === 'transport close' || reason === 'transport error') {
        // Network issues, wait for network service to handle
        console.log(
          '💬 Network-related disconnect, waiting for network service...',
        );
      }
    });

    this.socket.on('reconnect', attemptNumber => {
      console.log('💬 Socket reconnected after', attemptNumber, 'attempts');
      this.isConnected = true;
      this.isReconnecting = false;
      this.reconnectAttempts = 0;

      // Rejoin user room after reconnection
      this.joinUserRoom();
    });

    this.socket.on('reconnect_attempt', attemptNumber => {
      console.log('💬 Socket reconnection attempt:', attemptNumber);
    });

    this.socket.on('reconnect_error', error => {
      console.error('💬 Socket reconnection error:', error);
    });

    this.socket.on('reconnect_failed', () => {
      console.error('💬 Socket reconnection failed after all attempts');
      this.isConnected = false;
      this.isReconnecting = false;
    });
  }

  // Handle connection errors
  handleConnectionError(error) {
    console.error('💬 Socket connection error:', error);

    // Check if it's a network issue
    networkService.checkConnection().then(state => {
      if (!state.isConnected) {
        console.log('💬 Connection error due to network issue');
      } else {
        console.log('💬 Connection error despite network being available');
        this.scheduleReconnect();
      }
    });
  }

  // Schedule reconnection with exponential backoff
  scheduleReconnect() {
    if (
      this.isReconnecting ||
      this.reconnectAttempts >= this.maxReconnectAttempts
    ) {
      return;
    }

    this.isReconnecting = true;
    this.reconnectAttempts++;

    const delay = Math.min(
      1000 * Math.pow(2, this.reconnectAttempts - 1),
      10000,
    );
    console.log(
      `💬 Scheduling reconnect in ${delay}ms (attempt ${this.reconnectAttempts})`,
    );

    this.reconnectTimeout = setTimeout(() => {
      this.reconnect();
    }, delay);
  }

  // Reconnect to socket
  async reconnect() {
    try {
      console.log('💬 Attempting to reconnect socket...');

      // Disconnect existing socket
      if (this.socket) {
        this.socket.removeAllListeners();
        this.socket.disconnect();
        this.socket = null;
      }

      this.isConnected = false;

      // Wait a moment before reconnecting
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Reconnect
      await this.connect();

      console.log('💬 Socket reconnection successful');
    } catch (error) {
      console.error('💬 Socket reconnection failed:', error);

      if (this.reconnectAttempts < this.maxReconnectAttempts) {
        this.scheduleReconnect();
      } else {
        console.error('💬 Max reconnection attempts reached');
        this.isReconnecting = false;
      }
    }
  }

  disconnect() {
    console.log('💬 Disconnecting chat socket');

    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    this.isReconnecting = false;
    this.reconnectAttempts = 0;

    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
      this.listeners.clear();
    }
  }

  // Join a consultation room (for chat messages)
  joinConsultation(consultationId, providerId, userId) {
    if (this.socket && this.isConnected) {
      console.log('💬 Joining consultation/chat room:', {
        consultationId,
        providerId,
        userId,
      });
      
      // CRITICAL FIX: Use chat:join with the correct chatId
      // The backend expects chatId to be the consultation/chat ID
      this.socket.emit('chat:join', {
        chatId: consultationId, // This should be the chat._id from the database
        providerId,
        userId,
      });
      
      console.log(`💬 Joined chat room: chat:${consultationId}`);
      
      // Also emit consultation:join for backward compatibility with consultation rooms
      this.socket.emit('consultation:join', {
        consultationId,
        providerId,
        userId,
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
