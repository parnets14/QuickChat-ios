import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import { selectTokens } from '../../store/slices/authSlice';
import VectorIcon from '../../components/common/VectorIcon';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import notificationService from '../../services/notificationService';
import { useTranslation } from 'react-i18next';

const NotificationsScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const tokens = useSelector(selectTokens);

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all'); // all, unread, read
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // Get the access token
  const getAccessToken = () => {
    return tokens?.accessToken || tokens?.token || null;
  };

  useEffect(() => {
    loadNotifications();
  }, [filter]);

  const loadNotifications = async (pageNum = 1, append = false) => {
    try {
      if (pageNum === 1) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      const accessToken = getAccessToken();
      if (!accessToken) {
        console.log('No access token found');
        setSampleNotifications();
        return;
      }

      // Add authorization header
      const response = await fetch(
        `${notificationService.baseURL}?page=${pageNum}&limit=20${
          filter !== 'all' ? `&isRead=${filter === 'read'}` : ''
        }`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        },
      );

      const result = await response.json();

      if (result.success) {
        const newNotifications = result.data || [];

        if (append) {
          setNotifications(prev => [...prev, ...newNotifications]);
        } else {
          setNotifications(newNotifications);
        }

        setHasMore(result.pagination?.page < result.pagination?.pages);
        setPage(pageNum);
      } else {
        console.log('Notifications API failed:', result);
        if (pageNum === 1) {
          setSampleNotifications();
        }
      }
    } catch (error) {
      console.error('Error loading notifications:', error);
      if (pageNum === 1) {
        setSampleNotifications();
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const setSampleNotifications = () => {
    const sampleNotifications = [
      {
        _id: '1',
        type: 'consultation',
        title: 'New Booking Request',
        message: 'John Doe has requested a video call for tomorrow at 3:00 PM',
        isRead: false,
        createdAt: new Date(Date.now() - 5 * 60 * 1000),
        data: { consultationType: 'video' },
      },
      {
        _id: '2',
        type: 'wallet',
        title: 'Payment Received',
        message: 'You received ₹500 for advice session with Jane Smith',
        isRead: false,
        createdAt: new Date(Date.now() - 60 * 60 * 1000),
        data: { amount: 500 },
      },
      {
        _id: '3',
        type: 'system',
        title: 'New Review',
        message: 'Mike Johnson left you a 5-star review',
        isRead: false,
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
        data: { rating: 5 },
      },
      {
        _id: '4',
        type: 'consultation',
        title: 'New Message',
        message: 'Sarah Wilson sent you a message',
        isRead: true,
        createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
        data: { consultationType: 'chat' },
      },
      {
        _id: '5',
        type: 'consultation',
        title: 'Consultation Completed',
        message: 'Your consultation with Alex Brown has been completed',
        isRead: true,
        createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000),
        data: { consultationType: 'audio' },
      },
    ];
    setNotifications(sampleNotifications);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadNotifications(1, false);
    setRefreshing(false);
  };

  const loadMore = () => {
    if (hasMore && !loadingMore) {
      loadNotifications(page + 1, true);
    }
  };

  const handleMarkAsRead = async notificationId => {
    try {
      const accessToken = getAccessToken();
      if (!accessToken) return;

      await fetch(`${notificationService.baseURL}/${notificationId}/read`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      setNotifications(prev =>
        prev.map(notif =>
          notif._id === notificationId ? { ...notif, isRead: true } : notif,
        ),
      );
    } catch (error) {
      console.error('Error marking notification as read:', error);
      // Update locally for demo
      setNotifications(prev =>
        prev.map(notif =>
          notif._id === notificationId ? { ...notif, isRead: true } : notif,
        ),
      );
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      const accessToken = getAccessToken();
      if (!accessToken) return;

      await fetch(`${notificationService.baseURL}/read-all`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      setNotifications(prev => prev.map(notif => ({ ...notif, isRead: true })));
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      // Update locally for demo
      setNotifications(prev => prev.map(notif => ({ ...notif, isRead: true })));
    }
  };

  const handleDeleteNotification = async notificationId => {
    Alert.alert(
      'Delete Notification',
      'Are you sure you want to delete this notification?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const accessToken = getAccessToken();
              if (!accessToken) return;

              await fetch(`${notificationService.baseURL}/${notificationId}`, {
                method: 'DELETE',
                headers: {
                  Authorization: `Bearer ${accessToken}`,
                  'Content-Type': 'application/json',
                },
              });

              setNotifications(prev =>
                prev.filter(notif => notif._id !== notificationId),
              );
            } catch (error) {
              console.error('Error deleting notification:', error);
              // Update locally for demo
              setNotifications(prev =>
                prev.filter(notif => notif._id !== notificationId),
              );
            }
          },
        },
      ],
    );
  };

  const filteredNotifications = notifications.filter(notification => {
    const matchesSearch =
      searchTerm === '' ||
      notification.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      notification.message.toLowerCase().includes(searchTerm.toLowerCase());

    return matchesSearch;
  });

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.goBack()}
      >
        <VectorIcon name="arrow-back" size={24} color="#FFFFFF" />
      </TouchableOpacity>

      <View style={styles.headerContent}>
        <Text style={styles.headerTitle}>Notifications</Text>
        <Text style={styles.headerSubtitle}>
          {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up!'}
        </Text>
      </View>

      {unreadCount > 0 && (
        <TouchableOpacity
          style={styles.markAllButton}
          onPress={handleMarkAllAsRead}
        >
          <VectorIcon name="checkmark-done" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      )}
    </View>
  );

  const renderSearchAndFilter = () => (
    <View style={styles.controlsSection}>
      {/* Search */}
      <View style={styles.searchContainer}>
        <VectorIcon name="search" size={20} color="#9CA3AF" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search notifications..."
          value={searchTerm}
          onChangeText={setSearchTerm}
          placeholderTextColor="#9CA3AF"
        />
      </View>

      {/* Filter Buttons */}
      <View style={styles.filterContainer}>
        {['all', 'unread', 'read'].map(filterType => (
          <TouchableOpacity
            key={filterType}
            style={[
              styles.filterButton,
              filter === filterType && styles.filterButtonActive,
            ]}
            onPress={() => setFilter(filterType)}
          >
            <Text
              style={[
                styles.filterButtonText,
                filter === filterType && styles.filterButtonTextActive,
              ]}
            >
              {filterType.charAt(0).toUpperCase() + filterType.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderNotificationItem = notification => (
    <TouchableOpacity
      key={notification._id}
      style={[
        styles.notificationItem,
        !notification.isRead && styles.notificationItemUnread,
      ]}
      onPress={() => {
        if (!notification.isRead) {
          handleMarkAsRead(notification._id);
        }
      }}
    >
      <View style={styles.notificationContent}>
        {/* Icon */}
        <View
          style={[
            styles.notificationIcon,
            {
              backgroundColor:
                notificationService.getNotificationColor(
                  notification.type,
                  notification.data,
                ) + '20',
            },
          ]}
        >
          <VectorIcon
            name={notificationService.getNotificationIcon(
              notification.type,
              notification.data,
            )}
            size={24}
            color={notificationService.getNotificationColor(
              notification.type,
              notification.data,
            )}
          />
        </View>

        {/* Content */}
        <View style={styles.notificationTextContent}>
          <Text
            style={[
              styles.notificationTitle,
              !notification.isRead && styles.notificationTitleUnread,
            ]}
          >
            {notification.title}
          </Text>
          <Text
            style={[
              styles.notificationMessage,
              !notification.isRead && styles.notificationMessageUnread,
            ]}
          >
            {notification.message}
          </Text>
          <Text style={styles.notificationTime}>
            {notificationService.getTimeAgo(notification.createdAt)}
          </Text>
        </View>

        {/* Actions */}
        <View style={styles.notificationActions}>
          {!notification.isRead && (
            <TouchableOpacity
              style={styles.markReadButton}
              onPress={() => handleMarkAsRead(notification._id)}
            >
              <VectorIcon name="checkmark-circle" size={20} color={COLORS.primary} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() => handleDeleteNotification(notification._id)}
          >
            <VectorIcon name="trash" size={18} color="#EF4444" />
          </TouchableOpacity>
        </View>
      </View>

      {!notification.isRead && <View style={styles.unreadIndicator} />}
    </TouchableOpacity>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <VectorIcon name="notifications-off" size={64} color="#D1D5DB" />
      <Text style={styles.emptyStateTitle}>
        {searchTerm ? 'No matching notifications' : 'No notifications'}
      </Text>
      <Text style={styles.emptyStateMessage}>
        {searchTerm
          ? 'Try adjusting your search terms'
          : "You're all caught up!"}
      </Text>
    </View>
  );

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={styles.container}>
        <LoadingSpinner text="Loading notifications..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />

      {renderHeader()}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        onScroll={({ nativeEvent }) => {
          const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
          const paddingToBottom = 20;
          if (
            layoutMeasurement.height + contentOffset.y >=
            contentSize.height - paddingToBottom
          ) {
            loadMore();
          }
        }}
        scrollEventThrottle={400}
      >
        {renderSearchAndFilter()}

        {filteredNotifications.length > 0 ? (
          <View style={styles.notificationsList}>
            {filteredNotifications.map(notification =>
              renderNotificationItem(notification),
            )}

            {/* Load More Indicator */}
            {loadingMore && (
              <View style={styles.loadMoreContainer}>
                <ActivityIndicator size="small" color={COLORS.primary} />
                <Text style={styles.loadMoreText}>Loading more...</Text>
              </View>
            )}
          </View>
        ) : (
          renderEmptyState()
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },

  // Header
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  backButton: {
    padding: SPACING.sm,
  },
  headerContent: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#FFFFFF',
    opacity: 0.9,
  },
  markAllButton: {
    padding: SPACING.sm,
  },

  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: SPACING.xl,
  },

  // Controls Section
  controlsSection: {
    backgroundColor: '#FFFFFF',
    padding: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: BORDER_RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginBottom: SPACING.md,
  },
  searchInput: {
    flex: 1,
    marginLeft: SPACING.sm,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
  },
  filterContainer: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  filterButton: {
    flex: 1,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
  },
  filterButtonActive: {
    backgroundColor: COLORS.primary,
  },
  filterButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: '#6B7280',
  },
  filterButtonTextActive: {
    color: '#FFFFFF',
  },

  // Notifications List
  notificationsList: {
    backgroundColor: '#FFFFFF',
    marginTop: SPACING.sm,
  },
  notificationItem: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    position: 'relative',
  },
  notificationItemUnread: {
    backgroundColor: '#F0F9FF',
  },
  notificationContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: SPACING.lg,
  },
  notificationIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  notificationTextContent: {
    flex: 1,
  },
  notificationTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: '#6B7280',
    marginBottom: 4,
  },
  notificationTitleUnread: {
    color: COLORS.textPrimary,
    fontWeight: 'bold',
  },
  notificationMessage: {
    fontSize: FONT_SIZES.sm,
    color: '#9CA3AF',
    lineHeight: 20,
    marginBottom: SPACING.xs,
  },
  notificationMessageUnread: {
    color: '#6B7280',
  },
  notificationTime: {
    fontSize: FONT_SIZES.xs,
    color: '#D1D5DB',
  },
  notificationActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  markReadButton: {
    padding: SPACING.xs,
  },
  deleteButton: {
    padding: SPACING.xs,
  },
  unreadIndicator: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: COLORS.primary,
  },

  // Load More
  loadMoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  loadMoreText: {
    fontSize: FONT_SIZES.sm,
    color: '#6B7280',
  },

  // Empty State
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
    backgroundColor: '#FFFFFF',
    marginTop: SPACING.sm,
  },
  emptyStateTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  emptyStateMessage: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
});

export default NotificationsScreen;
