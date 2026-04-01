import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import {
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
  COLORS,
} from '../../config/constants';
import api from '../../services/api';

// Import components
import VectorIcon from '../../components/common/VectorIcon';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useTranslation } from 'react-i18next';

const GuestChatsScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const { user, guest } = useSelector(state => state.auth);
  const isGuest = useSelector(state => state.auth.isGuest);
  const [chats, setChats] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (isGuest || guest) {
      loadChats();
    }
  }, [isGuest, guest]);

  const loadChats = async () => {
    try {
      setLoading(true);

      // Load chat list for guest user
      const chatResponse = await api.get('/chat/list');
      if (chatResponse.data.success) {
        const chats = chatResponse.data.data.chats || [];
        setChats(chats);
        console.log('✅ Loaded chats:', chats.length);
      }
    } catch (error) {
      console.error('Error loading chats:', error);
      setChats([]);

      if (error.status === 500) {
        console.log(
          'Server error loading chats. This might be normal if you have no chats yet.',
        );
      } else if (error.status === 404) {
        console.log('No chats found. This is normal for new users.');
      }
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadChats();
    setRefreshing(false);
  };

  const handleChatClick = chat => {
    // Navigate to individual chat page
    navigation.navigate('GuestChat', {
      providerId: chat.otherUser.id,
      providerName: chat.otherUser.name,
      chatId: chat.chatId,
    });
  };

  const handleFileUpload = () => {
    Alert.alert(
      'File Sharing',
      'For file sharing, please use Audio/Video consultation. Chat is for text messages only.',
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

  const filteredChats = chats.filter(chat =>
    chat.otherUser.name.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const formatMessageTime = timestamp => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = (now - date) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    } else {
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
    }
  };

  const renderChatItem = ({ item: chat }) => (
    <TouchableOpacity
      style={styles.chatItem}
      onPress={() => handleChatClick(chat)}
      activeOpacity={0.7}
    >
      <View style={styles.chatContent}>
        {/* Avatar */}
        <View style={styles.avatarContainer}>
          <View
            style={[
              styles.avatar,
              { backgroundColor: getAvatarColor(chat.otherUser.name) },
            ]}
          >
            <Text style={styles.avatarText}>
              {chat.otherUser.name?.charAt(0) || 'P'}
            </Text>
          </View>
          <View style={styles.onlineIndicator} />
        </View>

        {/* Chat Info */}
        <View style={styles.chatInfo}>
          <View style={styles.chatHeader}>
            <Text style={styles.chatName} numberOfLines={1}>
              {chat.otherUser.name}
            </Text>
            <Text style={styles.chatTime}>
              {formatMessageTime(chat.lastMessageTime)}
            </Text>
          </View>

          <View style={styles.chatPreview}>
            <Text style={styles.lastMessage} numberOfLines={1}>
              {chat.lastMessage || 'No messages yet'}
            </Text>
            <View style={styles.providerBadge}>
              <Text style={styles.providerBadgeText}>Provider</Text>
            </View>
          </View>
        </View>

        {/* Call Actions */}
        <View style={styles.callActions}>
          <TouchableOpacity
            style={styles.callButton}
            onPress={() => {
              navigation.navigate('ProviderProfile', {
                providerId: chat.otherUser.id,
                provider: {
                  _id: chat.otherUser.id,
                  fullName: chat.otherUser.name,
                  name: chat.otherUser.name,
                  consultationStatus: 'available',
                },
                showCallOptions: true,
                preferredCallType: 'audio',
              });
            }}
          >
            <VectorIcon name="call" size={18} color={COLORS.primary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.callButton}
            onPress={() => {
              navigation.navigate('ProviderProfile', {
                providerId: chat.otherUser.id,
                provider: {
                  _id: chat.otherUser.id,
                  fullName: chat.otherUser.name,
                  name: chat.otherUser.name,
                  consultationStatus: 'available',
                },
                showCallOptions: true,
                preferredCallType: 'video',
              });
            }}
          >
            <VectorIcon name="videocam" size={18} color={COLORS.primary} />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <VectorIcon name="chatbubbles" size={64} color={COLORS.gray} />
      <Text style={styles.emptyStateTitle}>No conversations yet</Text>
      <Text style={styles.emptyStateText}>
        {searchTerm
          ? 'No conversations match your search.'
          : 'Start chatting with service providers to see your conversations here.'}
      </Text>
      {!searchTerm && (
        <TouchableOpacity
          style={styles.emptyStateButton}
          onPress={() => navigation.navigate('Search')}
        >
          <VectorIcon name="search" size={20} color={COLORS.white} />
          <Text style={styles.emptyStateButtonText}>Find Providers</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  // Remove the navigation guard - let the main navigation handle user type routing
  useEffect(() => {
    console.log('🔍 GuestChatsScreen: User state check:', {
      isGuest: user?.isGuest,
      userType: user ? 'user exists' : 'no user',
      guestData: guest ? 'guest exists' : 'no guest',
    });

    // Don't redirect - let AppNavigator handle routing
    // if (!user?.isGuest) {
    //   navigation.navigate('Home');
    //   return;
    // }
  }, [user, guest, navigation]);

  // Remove the guard that was causing navigation to Home screen
  // if (!user?.isGuest) {
  //   return null;
  // }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <LoadingSpinner size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading your chats...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Search')}
          >
            <VectorIcon
              name="arrow-back"
              size={24}
              color={COLORS.textPrimary}
            />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Chats</Text>
          <TouchableOpacity
            style={styles.headerAction}
            onPress={handleFileUpload}
          >
            <VectorIcon name="attach" size={24} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={styles.searchContainer}>
          <VectorIcon name="search" size={20} color={COLORS.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search conversations..."
            value={searchTerm}
            onChangeText={setSearchTerm}
            placeholderTextColor={COLORS.textSecondary}
          />
          {searchTerm.length > 0 && (
            <TouchableOpacity onPress={() => setSearchTerm('')}>
              <VectorIcon name="close" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Chat List */}
      <FlatList
        data={filteredChats}
        renderItem={renderChatItem}
        keyExtractor={item => item.chatId}
        style={styles.chatList}
        contentContainerStyle={
          filteredChats.length === 0 ? styles.emptyContainer : null
        }
        ListEmptyComponent={renderEmptyState}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5', // Light background instead of COLORS.background
  },

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  loadingText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    marginTop: SPACING.md,
  },

  header: {
    backgroundColor: COLORS.white,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },

  backButton: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: '#F0F0F0', // Light gray instead of dark background
    justifyContent: 'center',
    alignItems: 'center',
  },

  headerTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },

  headerAction: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: '#F0F0F0', // Light gray instead of dark background
    justifyContent: 'center',
    alignItems: 'center',
  },

  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F0F0', // Light gray instead of dark background
    borderRadius: BORDER_RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: SPACING.sm,
  },

  searchInput: {
    flex: 1,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },

  chatList: {
    flex: 1,
  },

  emptyContainer: {
    flex: 1,
  },

  chatItem: {
    backgroundColor: COLORS.white,
    marginHorizontal: SPACING.lg,
    marginVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  chatContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    gap: SPACING.md,
  },

  avatarContainer: {
    position: 'relative',
  },

  avatar: {
    width: 48,
    height: 48,
    borderRadius: BORDER_RADIUS.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },

  avatarText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLORS.white,
  },

  onlineIndicator: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.success,
    borderWidth: 2,
    borderColor: COLORS.white,
  },

  chatInfo: {
    flex: 1,
    gap: SPACING.xs,
  },

  chatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  chatName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    flex: 1,
  },

  chatTime: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginLeft: SPACING.sm,
  },

  chatPreview: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  lastMessage: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    flex: 1,
  },

  providerBadge: {
    backgroundColor: COLORS.primary + '20',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.sm,
    marginLeft: SPACING.sm,
  },

  providerBadgeText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: COLORS.primary,
  },

  callActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },

  callButton: {
    width: 36,
    height: 36,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },

  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
  },

  emptyStateTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },

  emptyStateText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: SPACING.xl,
  },

  emptyStateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    gap: SPACING.sm,
  },

  emptyStateButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.white,
  },
});

export default GuestChatsScreen;
