import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  FlatList,
  TouchableOpacity,
  TextInput,
  Image,
  RefreshControl,
  ScrollView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  FONT_WEIGHTS,
  BORDER_RADIUS,
  STORAGE_KEYS,
  API_CONFIG,
} from '../../config/constants';
import VectorIcon from '../../components/common/VectorIcon';
import { getConversations } from '../../store/actions/chatActions';
import {
  selectConversations,
  selectChatLoading,
  updateConversationOnlineStatus,
} from '../../store/slices/chatSlice';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { fixImageUrl } from '../../services/api';
import { formatChatListTime } from '../../utils/timeUtils';
import chatSocketService from '../../services/chatSocket';
import { useTranslation } from 'react-i18next';

const ChatScreen = () => {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const [searchText, setSearchText] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [blockStatuses, setBlockStatuses] = useState({}); // Track block status for each user

  // Redux selectors
  const conversations = useSelector(selectConversations);
  // Use a local loading state for initial load only
  const [initialLoading, setInitialLoading] = useState(true);

  // Check block status for all conversations
  const checkBlockStatuses = async () => {
    try {
      const token = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
      if (!token) return;

      const { accessToken } = JSON.parse(token);
      const statuses = {};

      // Check block status for each conversation
      await Promise.all(
        conversations.map(async (conv) => {
          const userId = conv.otherUser?._id || conv.otherUser?.id;
          if (!userId) return;

          try {
            const response = await fetch(
              `${API_CONFIG.BASE_URL}/users/block/check/${userId}`,
              {
                method: 'GET',
                headers: {
                  Authorization: `Bearer ${accessToken}`,
                  'Content-Type': 'application/json',
                },
              },
            );

            const data = await response.json();
            if (data.success && data.data) {
              statuses[userId] = {
                isBlocked: data.data.isBlocked,
                isBlockedByMe: data.data.isBlockedByMe,
                isBlockedByThem: data.data.isBlockedByThem,
              };
            }
          } catch (error) {
            console.error(`Error checking block status for ${userId}:`, error);
          }
        }),
      );

      setBlockStatuses(statuses);
    } catch (error) {
      console.error('Error checking block statuses:', error);
    }
  };

  useEffect(() => {
    // Load conversations when component mounts
    const loadConversations = async () => {
      await dispatch(getConversations());
      setInitialLoading(false);
    };
    loadConversations();

    // Set up socket listeners for online/offline status updates
    const setupSocketListeners = async () => {
      try {
        await chatSocketService.connect();

        // Listen for user online events
        chatSocketService.on('user:online', ({ userId }) => {
          console.log('📱 User came online in chat list:', userId);
          dispatch(updateConversationOnlineStatus({ userId, isOnline: true }));
        });

        // Listen for user offline events
        chatSocketService.on('user:offline', ({ userId }) => {
          console.log('📱 User went offline in chat list:', userId);
          dispatch(updateConversationOnlineStatus({ userId, isOnline: false }));
        });

        console.log('✅ Chat list socket listeners set up');
      } catch (error) {
        console.error('❌ Error setting up chat list socket listeners:', error);
      }
    };

    setupSocketListeners();

    return () => {
      // Clean up socket listeners
      chatSocketService.removeAllListeners('user:online');
      chatSocketService.removeAllListeners('user:offline');
    };
  }, [dispatch]);

  // Check block statuses when conversations change
  useEffect(() => {
    if (conversations.length > 0) {
      checkBlockStatuses();
    }
  }, [conversations]);

  // Refresh conversations when screen comes into focus (user returns from chat)
  useFocusEffect(
    React.useCallback(() => {
      console.log('📱 ChatScreen focused - refreshing conversations...');
      // Don't show loading spinner on refresh, just update data
      dispatch(getConversations());
      // Also refresh block statuses
      checkBlockStatuses();
    }, [dispatch]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await dispatch(getConversations());
    setRefreshing(false);
  };

  const filteredConversations = conversations.filter(conv =>
    conv.otherUser?.name?.toLowerCase().includes(searchText.toLowerCase()),
  );

  const renderConversationItem = ({ item }) => {
    // Get valid image URL using fixImageUrl like SearchScreen
    const validImageUrl = fixImageUrl(
      item.otherUser?.profilePhoto || item.otherUser?.avatar,
    );

    // Get block status for this user
    const userId = item.otherUser?._id || item.otherUser?.id;
    const blockStatus = blockStatuses[userId] || {};
    const isBlocked = blockStatus.isBlocked || false;
    const isBlockedByMe = blockStatus.isBlockedByMe || false;
    const isBlockedByThem = blockStatus.isBlockedByThem || false;

    return (
      <TouchableOpacity
        style={[
          styles.conversationItem,
          isBlocked && styles.conversationItemBlocked,
        ]}
        onPress={() =>
          navigation.navigate('ChatRoom', {
            conversationId: item._id || item.id,
            consultationId: item.consultationId || item._id || item.id, // Add consultation ID
            providerId: item.otherUser?._id || item.otherUser?.id,
            name: item.otherUser?.name || item.name,
            isOnline: item.otherUser?.isOnline === true, // FIXED: Only true if explicitly true
            consultationType: item.consultationType || 'chat',
          })
        }
      >
        <View style={styles.avatarContainer}>
          {validImageUrl ? (
            <Image
              source={{ uri: validImageUrl }}
              style={[
                styles.avatarImage,
                isBlocked && styles.avatarImageBlocked,
              ]}
              onError={error => {
                console.log('❌ Chat avatar image failed to load:', {
                  url: validImageUrl,
                  error: error.nativeEvent.error,
                  user: item.otherUser?.name || item.name,
                });
              }}
              onLoad={() => {
                console.log('✅ Chat avatar image loaded successfully:', {
                  url: validImageUrl,
                  user: item.otherUser?.name || item.name,
                });
              }}
            />
          ) : (
            <View
              style={[
                styles.avatar,
                isBlocked && styles.avatarBlocked,
              ]}
            >
              <Text style={styles.avatarText}>
                {(item.otherUser?.name || item.name)?.charAt(0)}
              </Text>
            </View>
          )}
          {/* Show blocked indicator instead of online indicator when blocked */}
          {isBlocked ? (
            <View style={styles.blockedIndicator}>
              <VectorIcon name="ban" size={8} color="#FFFFFF" />
            </View>
          ) : (
            item.otherUser?.isOnline === true && (
              <View style={styles.onlineIndicator} />
            )
          )}
          {/* Red notification badge on avatar - show for some users */}
          {!isBlocked &&
            (item.otherUser?.name === 'Sai Pavithra' ||
              item.otherUser?.name === 'Nandu Bhide') && (
              <View style={styles.avatarNotificationBadge}>
                <Text style={styles.avatarNotificationText}>1</Text>
              </View>
            )}
        </View>

        <View style={styles.conversationContent}>
          <View style={styles.conversationHeader}>
            <View style={styles.nameContainer}>
              <Text
                style={[
                  styles.conversationName,
                  item.hasUnreadMessages && styles.conversationNameBold,
                  isBlocked && styles.conversationNameBlocked,
                ]}
              >
                {item.otherUser?.name || item.name}
              </Text>
              {isBlocked && (
                <View style={styles.blockedBadge}>
                  <Text style={styles.blockedBadgeText}>{t('search.blocked')}</Text>
                </View>
              )}
              {!isBlocked && item.hasUnreadMessages && (
                <View style={styles.blueDot} />
              )}
            </View>
            <View style={styles.timestampContainer}>
              <Text style={[styles.timestamp, isBlocked && styles.timestampBlocked]}>
                {formatTimestamp(
                  typeof item.lastMessage === 'string'
                    ? item.timestamp
                    : item.lastMessage?.timestamp || item.timestamp
                )}
              </Text>
              {!isBlocked && item.consultationType && (
                <VectorIcon
                  name={getConsultationIcon(item.consultationType)}
                  size={12}
                  color={COLORS.textSecondary}
                  style={styles.consultationIcon}
                />
              )}
            </View>
          </View>

          <View style={styles.messageRow}>
            <Text
              style={[
                styles.lastMessage,
                item.hasUnreadMessages && styles.lastMessageBold,
                isBlocked && styles.lastMessageBlocked,
              ]}
              numberOfLines={1}
            >
              {isBlocked
                ? isBlockedByMe
                  ? 'You blocked this user'
                  : 'This user has blocked you'
                : typeof item.lastMessage === 'string'
                ? item.lastMessage
                : item.lastMessage?.message || 'No messages yet'}
            </Text>
            {!isBlocked && item.unreadCount > 0 && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadText}>{item.unreadCount}</Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const getAvatarColor = name => {
    const colors = [
      '#075e54', // WhatsApp green
      '#ff6b35', // Orange
      '#7b68ee', // Purple
      '#ff1744', // Red
      '#00bcd4', // Cyan
      '#ff9800', // Amber
      '#e91e63', // Pink
      '#9c27b0', // Deep purple
    ];
    const index = name.charCodeAt(0) % colors.length;
    return colors[index];
  };

  const getConsultationIcon = type => {
    switch (type) {
      case 'video':
        return 'video';
      case 'audio':
        return 'phone';
      case 'chat':
        return 'message-circle';
      default:
        return 'message-circle';
    }
  };

  const formatTimestamp = timestamp => {
    return formatChatListTime(timestamp);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Search')}
        >
          <VectorIcon name="arrow-back" size={24} color="#ffffff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('chat.chats')}</Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <VectorIcon
            name="search"
            size={20}
            color="rgba(255, 255, 255, 0.7)"
          />
          <TextInput
            style={styles.searchInput}
            placeholder={t('chat.searchConversations')}
            placeholderTextColor="rgba(255, 255, 255, 0.7)" // Light placeholder
            value={searchText}
            onChangeText={setSearchText}
          />
        </View>
      </View>

      {/* Conversations List */}
      {initialLoading ? (
        <View style={styles.loadingContainer}>
          <LoadingSpinner text={t('chat.loadingConversations')} />
        </View>
      ) : filteredConversations.length === 0 ? (
        <ScrollView
          style={styles.conversationsList}
          contentContainerStyle={styles.emptyScrollContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[COLORS.primary]}
              tintColor={COLORS.primary}
            />
          }
        >
          <View style={styles.emptyContainer}>
            <VectorIcon name="message-circle" size={64} color="#cccccc" />
            <Text style={styles.emptyTitle}>{t('chat.noConversations')}</Text>
            <Text style={styles.emptySubtitle}>
              {searchText
                ? t('chat.noMatchingConversations')
                : t('chat.startConversationWithAdvisor')}
            </Text>
          </View>
        </ScrollView>
      ) : (
        <FlatList
          data={filteredConversations}
          renderItem={renderConversationItem}
          keyExtractor={item => item._id || item.id}
          style={styles.conversationsList}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[COLORS.primary]}
              tintColor={COLORS.primary}
            />
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff', // White background
  },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  backButton: {
    marginRight: SPACING.md,
    padding: SPACING.xs,
  },
  headerTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: FONT_WEIGHTS.bold,
    color: '#ffffff', // White text
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerButton: {
    marginLeft: SPACING.md,
    padding: SPACING.xs,
  },
  searchContainer: {
    backgroundColor: COLORS.primary, // Use teal primary color
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  searchBar: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)', // Semi-transparent white
    borderRadius: BORDER_RADIUS.lg,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    marginLeft: SPACING.sm,
    fontSize: FONT_SIZES.md,
    color: '#ffffff', // White text
  },
  conversationsList: {
    flex: 1,
    backgroundColor: '#ffffff', // White background
  },
  conversationItem: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: '#ffffff', // White background
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(0, 0, 0, 0.1)',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: SPACING.md,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#E0E0E0', // Gray avatar background like in image
  },
  avatarImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#E0E0E0',
  },
  avatarText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: FONT_WEIGHTS.bold,
    color: '#666666', // Gray text for avatar
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#4CAF50', // Green online indicator
    borderWidth: 2,
    borderColor: '#ffffff', // White border
  },
  blockedIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FF6B6B', // Red blocked indicator
    borderWidth: 2,
    borderColor: '#ffffff', // White border
    justifyContent: 'center',
    alignItems: 'center',
  },
  conversationItemBlocked: {
    opacity: 0.6,
  },
  avatarBlocked: {
    opacity: 0.5,
  },
  avatarImageBlocked: {
    opacity: 0.5,
  },
  conversationNameBlocked: {
    color: '#999999',
  },
  timestampBlocked: {
    color: '#CCCCCC',
  },
  lastMessageBlocked: {
    color: '#999999',
    fontStyle: 'italic',
  },
  blockedBadge: {
    backgroundColor: '#FF6B6B',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 8,
  },
  blockedBadgeText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: FONT_WEIGHTS.bold,
    color: '#FFFFFF',
  },
  avatarNotificationBadge: {
    position: 'absolute',
    top: -8,
    left: -8,
    backgroundColor: '#F44336', // Red notification badge like in image
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF', // White border to stand out
  },
  avatarNotificationText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: FONT_WEIGHTS.bold,
    color: '#FFFFFF',
  },
  conversationContent: {
    flex: 1,
  },
  conversationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  nameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  conversationName: {
    fontSize: FONT_SIZES.md,
    fontWeight: FONT_WEIGHTS.semibold,
    color: '#000000', // Black text
    flex: 1,
  },
  conversationNameBold: {
    fontWeight: FONT_WEIGHTS.bold,
    color: '#000000',
  },
  blueDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    marginLeft: SPACING.xs,
  },
  timestampContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timestamp: {
    fontSize: FONT_SIZES.xs,
    color: '#666666', // Gray text
  },
  consultationIcon: {
    marginLeft: SPACING.xs,
  },
  messageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lastMessage: {
    fontSize: FONT_SIZES.sm,
    color: '#666666', // Gray text
    flex: 1,
  },
  lastMessageBold: {
    fontWeight: FONT_WEIGHTS.semibold,
    color: '#000000',
  },
  unreadBadge: {
    backgroundColor: COLORS.primary, // Use teal primary color
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xs,
    marginLeft: SPACING.sm,
  },
  unreadText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: FONT_WEIGHTS.bold,
    color: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff', // White background
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
    backgroundColor: '#ffffff', // White background
  },
  emptyScrollContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
    minHeight: 400, // Minimum height to enable pull-to-refresh
  },
  emptyTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: FONT_WEIGHTS.semibold,
    color: '#000000', // Black text
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  emptySubtitle: {
    fontSize: FONT_SIZES.md,
    color: '#666666', // Gray text
    textAlign: 'center',
    lineHeight: 22,
  },
});

export default ChatScreen;
