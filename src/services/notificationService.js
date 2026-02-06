import { API_BASE_URL } from '../config/api';
import { store } from '../store/store';

class NotificationService {
  constructor() {
    this.baseURL = `${API_BASE_URL}/notifications`;
  }

  // Get access token from Redux store
  getAuthHeaders() {
    const state = store.getState();
    const tokens = state.auth.tokens;
    const accessToken = tokens?.accessToken || tokens?.token;

    return {
      'Content-Type': 'application/json',
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
    };
  }

  // Get notifications with pagination
  async getNotifications(page = 1, limit = 20, isRead = undefined) {
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
      });

      if (isRead !== undefined) {
        params.append('isRead', isRead.toString());
      }

      const response = await fetch(`${this.baseURL}?${params}`, {
        method: 'GET',
        headers: this.getAuthHeaders(),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Failed to fetch notifications');
      }

      return result;
    } catch (error) {
      console.error('Error fetching notifications:', error);
      throw error;
    }
  }

  // Get unread count
  async getUnreadCount() {
    try {
      const response = await fetch(`${this.baseURL}/unread-count`, {
        method: 'GET',
        headers: this.getAuthHeaders(),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Failed to fetch unread count');
      }

      return result.data.count;
    } catch (error) {
      console.error('Error fetching unread count:', error);
      throw error;
    }
  }

  // Mark notification as read
  async markAsRead(notificationId) {
    try {
      const response = await fetch(`${this.baseURL}/${notificationId}/read`, {
        method: 'PUT',
        headers: this.getAuthHeaders(),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(
          result.message || 'Failed to mark notification as read',
        );
      }

      return result;
    } catch (error) {
      console.error('Error marking notification as read:', error);
      throw error;
    }
  }

  // Mark all notifications as read
  async markAllAsRead() {
    try {
      const response = await fetch(`${this.baseURL}/read-all`, {
        method: 'PUT',
        headers: this.getAuthHeaders(),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(
          result.message || 'Failed to mark all notifications as read',
        );
      }

      return result;
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      throw error;
    }
  }

  // Delete notification
  async deleteNotification(notificationId) {
    try {
      const response = await fetch(`${this.baseURL}/${notificationId}`, {
        method: 'DELETE',
        headers: this.getAuthHeaders(),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'Failed to delete notification');
      }

      return result;
    } catch (error) {
      console.error('Error deleting notification:', error);
      throw error;
    }
  }

  // Get notification icon based on type
  getNotificationIcon(type, data) {
    switch (type) {
      case 'consultation':
        if (data?.consultationType === 'video') return 'videocam';
        if (data?.consultationType === 'audio') return 'call';
        if (data?.consultationType === 'chat') return 'chatbubble';
        return 'calendar';
      case 'wallet':
        return 'wallet';
      case 'system':
        return 'star';
      default:
        return 'notifications';
    }
  }

  // Get notification color based on type
  getNotificationColor(type, data) {
    switch (type) {
      case 'consultation':
        if (data?.consultationType === 'video') return '#8B5CF6';
        if (data?.consultationType === 'audio') return '#10B981';
        if (data?.consultationType === 'chat') return '#1AB5AF';
        return '#1AB5AF';
      case 'wallet':
        return '#10B981';
      case 'system':
        return '#F59E0B';
      default:
        return '#6B7280';
    }
  }

  // Format time ago
  getTimeAgo(date) {
    const now = new Date();
    const diffInMinutes = Math.floor((now - new Date(date)) / (1000 * 60));

    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;

    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours}h ago`;

    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${diffInDays}d ago`;

    const diffInWeeks = Math.floor(diffInDays / 7);
    return `${diffInWeeks}w ago`;
  }

  // Show incoming call notification (placeholder for system notifications)
  showIncomingCallNotification(callData) {
    // This is a placeholder function for system-level notifications
    // In a production app, this would integrate with native notification systems
    console.log('📞 System notification for incoming call:', callData);

    // For now, we rely on the in-app modal for incoming call notifications
    // Future enhancement: integrate with React Native push notifications
    return Promise.resolve();
  }
}

export default new NotificationService();
