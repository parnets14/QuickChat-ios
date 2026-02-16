class InAppNotificationManager {
  constructor() {
    this.currentNotification = null;
    this.listeners = [];
  }

  // Subscribe to notification events
  on(event, callback) {
    this.listeners.push({ event, callback });
  }

  // Unsubscribe from notification events
  off(event, callback) {
    this.listeners = this.listeners.filter(
      listener => !(listener.event === event && listener.callback === callback)
    );
  }

  // Emit event to all listeners
  emit(event, data) {
    this.listeners
      .filter(listener => listener.event === event)
      .forEach(listener => listener.callback(data));
  }

  show({ title, message, type = 'info', onPress, duration = 5000, autoHide = true }) {
    console.log('🔔 InAppNotificationManager.show called:', {
      title,
      message: message?.substring(0, 50),
      type,
      autoHide,
      duration,
    });

    this.currentNotification = {
      visible: true,
      title,
      message,
      type,
      onPress,
      duration,
      autoHide,
      timestamp: Date.now(),
    };

    this.emit('show', this.currentNotification);
    console.log('✅ InAppNotificationManager: Notification emitted to listeners');
  }

  hide() {
    if (this.currentNotification) {
      this.currentNotification.visible = false;
      this.emit('hide');
      this.currentNotification = null;
    }
  }

  showCallNotification({ callerName, callType, onAccept, consultationId }) {
    this.show({
      title: `Incoming ${callType} call`,
      message: `${callerName} is calling you`,
      type: 'call',
      onPress: onAccept,
      autoHide: false, // Don't auto-hide call notifications
    });
  }

  showMessageNotification({ senderName, message, onPress }) {
    console.log('💬 InAppNotificationManager.showMessageNotification called:', {
      senderName,
      message: message?.substring(0, 50),
    });

    this.show({
      title: `New message from ${senderName}`,
      message: message,
      type: 'message',
      onPress,
      duration: 4000,
    });
  }

  showSuccessNotification({ title, message }) {
    this.show({
      title,
      message,
      type: 'success',
      duration: 3000,
    });
  }

  showErrorNotification({ title, message }) {
    this.show({
      title,
      message,
      type: 'error',
      duration: 4000,
    });
  }

  getCurrentNotification() {
    return this.currentNotification;
  }

  isShowing() {
    return this.currentNotification && this.currentNotification.visible;
  }
}

export default new InAppNotificationManager();
