// Mock Socket.IO implementation for development
class MockSocket {
  constructor(url, options = {}) {
    this.url = url;
    this.options = options;
    this.connected = false;
    this.listeners = {};
    
    // Simulate connection after a short delay
    setTimeout(() => {
      this.connected = true;
      this.emit('connect');
    }, 100);
  }
  
  on(event, callback) {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event].push(callback);
  }
  
  off(event, callback) {
    if (this.listeners[event]) {
      if (callback) {
        this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
      } else {
        delete this.listeners[event];
      }
    }
  }
  
  emit(event, data) {
    console.log(`[MockSocket] Emitting ${event}:`, data);
    
    // Simulate server responses for development
    if (event === 'consultation:join') {
      setTimeout(() => {
        this.trigger('consultation:joined', { success: true });
      }, 100);
    }
    
    if (event === 'consultation:message') {
      // Echo the message back for testing
      setTimeout(() => {
        this.trigger('consultation:message', {
          ...data,
          _id: Date.now().toString(),
          timestamp: new Date().toISOString(),
        });
      }, 100);
    }
  }
  
  trigger(event, data) {
    if (this.listeners[event]) {
      this.listeners[event].forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`[MockSocket] Error in ${event} listener:`, error);
        }
      });
    }
  }
  
  disconnect() {
    this.connected = false;
    this.trigger('disconnect');
    this.listeners = {};
  }
}

// Mock io function
const io = (url, options) => {
  console.log('[MockSocket] Creating socket connection to:', url);
  return new MockSocket(url, options);
};

export default io;