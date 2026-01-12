import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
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

const GuestChatScreen = ({ navigation, route }) => {
  const { providerId, providerName, chatId } = route.params;
  const { user, guest, isGuest } = useSelector(state => state.auth);

  // Use guest data for guest users, regular user data for regular users
  const currentUser = isGuest ? guest : user;

  const [provider, setProvider] = useState({
    id: providerId,
    name: providerName || 'Provider',
    avatar: providerName?.charAt(0) || 'P',
    isOnline: true,
    consultationStatus: 'available',
  });

  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const flatListRef = useRef(null);

  useEffect(() => {
    if (currentUser && providerId) {
      loadChatHistory();
      loadProviderStatus();
    }
  }, [currentUser, providerId]);

  const loadProviderStatus = async () => {
    try {
      const response = await api.get(`/users/profile/${providerId}`);
      if (response.data.success) {
        const providerData = response.data.data;
        setProvider(prev => ({
          ...prev,
          isOnline:
            providerData.consultationStatus !== 'offline' &&
            providerData.isOnline,
          consultationStatus: providerData.consultationStatus || 'available',
        }));
      }
    } catch (error) {
      console.error('Error loading provider status:', error);
      setProvider(prev => ({
        ...prev,
        isOnline: false,
        consultationStatus: 'offline',
      }));
    }
  };

  const loadChatHistory = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/chat/history/${providerId}`);
      if (response.data.success) {
        setMessages(response.data.data.messages || []);
      }
    } catch (error) {
      if (error.status === 404) {
        console.log('No chat history found, starting fresh conversation');
        setMessages([]);
      } else {
        console.error('Error loading chat history:', error);
      }
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async () => {
    if (!newMessage.trim()) return;

    const messageText = newMessage.trim();
    setNewMessage('');

    const messageData = {
      chatId: chatId || `${currentUser?.id || currentUser?._id}_${providerId}`,
      providerId: providerId,
      message: messageText,
      timestamp: new Date().toISOString(),
    };

    // Add message to local state immediately (optimistic update)
    const tempId = `temp_${Date.now()}_${Math.random()}`;
    const tempMessage = {
      _id: tempId,
      sender: currentUser?.id || currentUser?._id,
      senderName: currentUser?.fullName || currentUser?.name || 'You',
      message: messageText,
      timestamp: messageData.timestamp,
      status: 'sending',
    };

    setMessages(prev => [...prev, tempMessage]);

    try {
      setSending(true);
      const response = await api.post('/chat/send', messageData);

      if (response.data.success) {
        // Update the temporary message with the real message data
        setMessages(prev =>
          prev.map(msg =>
            msg._id === tempId
              ? {
                  ...response.data.data.chatMessage,
                  _id: response.data.data.chatMessage._id,
                  sender: currentUser?.id || currentUser?._id,
                  status: 'sent',
                }
              : msg,
          ),
        );
      }
    } catch (error) {
      console.error('Error sending message:', error);
      // Update message status to failed
      setMessages(prev =>
        prev.map(msg =>
          msg._id === tempId ? { ...msg, status: 'failed' } : msg,
        ),
      );
      Alert.alert('Error', 'Failed to send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleFileUpload = () => {
    Alert.alert(
      'File Sharing',
      'For file sharing, please use Audio/Video consultation. Chat is for text messages only.',
    );
  };

  const formatMessageTime = timestamp => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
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

  const getMessageStatusIcon = status => {
    switch (status) {
      case 'sending':
        return (
          <VectorIcon name="clock" size={12} color="rgba(255, 255, 255, 0.7)" />
        );
      case 'sent':
        return (
          <VectorIcon name="check" size={12} color="rgba(255, 255, 255, 0.7)" />
        );
      case 'delivered':
        return (
          <VectorIcon
            name="check-check"
            size={12}
            color="rgba(255, 255, 255, 0.7)"
          />
        );
      case 'read':
        return <VectorIcon name="check-check" size={12} color="#4FC3F7" />;
      case 'failed':
        return (
          <TouchableOpacity onPress={sendMessage}>
            <VectorIcon name="warning" size={12} color={COLORS.error} />
          </TouchableOpacity>
        );
      default:
        return (
          <VectorIcon name="check" size={12} color="rgba(255, 255, 255, 0.7)" />
        );
    }
  };

  const renderMessage = ({ item: message }) => {
    const currentUserId = currentUser?.id || currentUser?._id;
    const messageSenderId =
      typeof message.sender === 'object'
        ? message.sender._id || message.sender.id
        : message.sender;

    const isOwn = messageSenderId === currentUserId;

    return (
      <View
        style={[
          styles.messageContainer,
          isOwn ? styles.ownMessage : styles.otherMessage,
        ]}
      >
        {!isOwn && (
          <View
            style={[
              styles.otherAvatar,
              { backgroundColor: getAvatarColor(provider.name) },
            ]}
          >
            <Text style={styles.otherAvatarText}>{provider.avatar}</Text>
          </View>
        )}

        <View
          style={[
            styles.messageBubble,
            isOwn ? styles.ownBubble : styles.otherBubble,
          ]}
        >
          <Text
            style={[
              styles.messageText,
              isOwn ? styles.ownMessageText : styles.otherMessageText,
            ]}
          >
            {message.message}
          </Text>

          <View style={styles.messageFooter}>
            <Text
              style={[
                styles.messageTime,
                isOwn ? styles.ownMessageTime : styles.otherMessageTime,
              ]}
            >
              {formatMessageTime(message.timestamp)}
            </Text>
            {isOwn && (
              <View style={styles.messageStatus}>
                {getMessageStatusIcon(message.status)}
              </View>
            )}
          </View>
        </View>
      </View>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <View style={styles.emptyStateIcon}>
        <Text style={styles.emptyStateEmoji}>💬</Text>
      </View>
      <Text style={styles.emptyStateTitle}>Start your conversation</Text>
      <Text style={styles.emptyStateText}>
        Send a message to {provider.name}
      </Text>
      <Text style={styles.emptyStateSubtext}>
        Messages are secure and private
      </Text>
    </View>
  );

  // Remove the navigation guard - let the main navigation handle user type routing
  useEffect(() => {
    console.log('🔍 GuestChatScreen: User state check:', {
      isGuest: isGuest,
      userType: currentUser ? 'user exists' : 'no user',
    });

    // Don't redirect - let AppNavigator handle routing
    // if (!currentUser) {
    //   navigation.navigate('Home');
    //   return;
    // }
  }, [currentUser, navigation]);

  // Remove the guard that was causing navigation to Home screen
  // if (!user?.isGuest) {
  //   return null;
  // }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <VectorIcon name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>

        <View style={styles.headerInfo}>
          <View
            style={[
              styles.providerAvatar,
              { backgroundColor: getAvatarColor(provider.name) },
            ]}
          >
            <Text style={styles.providerAvatarText}>{provider.avatar}</Text>
            <View
              style={[
                styles.onlineIndicator,
                {
                  backgroundColor: provider.isOnline
                    ? COLORS.success
                    : COLORS.gray,
                },
              ]}
            />
          </View>

          <View style={styles.providerDetails}>
            <Text style={styles.providerName} numberOfLines={1}>
              {provider.name}
            </Text>
            <View style={styles.statusRow}>
              {isTyping ? (
                <>
                  <View style={styles.typingIndicator}>
                    <View
                      style={[styles.typingDot, { animationDelay: '0ms' }]}
                    />
                    <View
                      style={[styles.typingDot, { animationDelay: '150ms' }]}
                    />
                    <View
                      style={[styles.typingDot, { animationDelay: '300ms' }]}
                    />
                  </View>
                  <Text style={styles.typingText}>typing...</Text>
                </>
              ) : (
                <>
                  <View
                    style={[
                      styles.statusDot,
                      {
                        backgroundColor: provider.isOnline
                          ? COLORS.success
                          : COLORS.gray,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusText,
                      {
                        color: provider.isOnline ? COLORS.success : COLORS.gray,
                      },
                    ]}
                  >
                    {provider.isOnline ? 'Online' : 'Offline'}
                  </Text>
                </>
              )}
            </View>
          </View>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => {
              // Navigate to provider details with audio call preference
              navigation.navigate('ProviderProfile', {
                providerId: providerId,
                provider: {
                  _id: providerId,
                  fullName: provider.name,
                  name: provider.name,
                  consultationStatus: provider.isOnline
                    ? 'available'
                    : 'offline',
                },
                showCallOptions: true,
                preferredCallType: 'audio',
              });
            }}
          >
            <VectorIcon name="call" size={22} color={COLORS.textPrimary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => {
              // Navigate to provider details with video call preference
              navigation.navigate('ProviderProfile', {
                providerId: providerId,
                provider: {
                  _id: providerId,
                  fullName: provider.name,
                  name: provider.name,
                  consultationStatus: provider.isOnline
                    ? 'available'
                    : 'offline',
                },
                showCallOptions: true,
                preferredCallType: 'video',
              });
            }}
          >
            <VectorIcon name="videocam" size={22} color={COLORS.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Messages */}
      <KeyboardAvoidingView
        style={styles.chatContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <LoadingSpinner size="large" color={COLORS.primary} />
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            renderItem={renderMessage}
            keyExtractor={item => item._id}
            style={styles.messagesList}
            contentContainerStyle={
              messages.length === 0
                ? styles.emptyContainer
                : styles.messagesContent
            }
            ListEmptyComponent={renderEmptyState}
            onContentSizeChange={() =>
              flatListRef.current?.scrollToEnd({ animated: true })
            }
            showsVerticalScrollIndicator={false}
          />
        )}

        {/* Input */}
        <View style={styles.inputContainer}>
          <TouchableOpacity
            style={styles.attachButton}
            onPress={() => {
              Alert.alert('Attachment Options', 'Choose an option', [
                {
                  text: 'Camera',
                  onPress: () => console.log('Camera selected'),
                },
                {
                  text: 'Gallery',
                  onPress: () => console.log('Gallery selected'),
                },
                {
                  text: 'Document',
                  onPress: () => console.log('Document selected'),
                },
                { text: 'Cancel', style: 'cancel' },
              ]);
            }}
          >
            <VectorIcon name="attach" size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>

          <View style={styles.textInputContainer}>
            <TextInput
              style={styles.textInput}
              value={newMessage}
              onChangeText={setNewMessage}
              placeholder="Type your message..."
              placeholderTextColor={COLORS.textSecondary}
              multiline
              maxLength={1000}
            />
            <TouchableOpacity
              style={styles.emojiButton}
              onPress={() => {
                // Simple emoji insertion - add common emojis
                const emojis = ['😊', '👍', '❤️', '😂', '🙏', '👌', '🔥', '💯'];
                const randomEmoji =
                  emojis[Math.floor(Math.random() * emojis.length)];
                setNewMessage(prev => prev + randomEmoji);
              }}
            >
              <VectorIcon name="happy" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[
              styles.sendButton,
              (!newMessage.trim() || sending) && styles.sendButtonDisabled,
            ]}
            onPress={sendMessage}
            disabled={!newMessage.trim() || sending}
          >
            {sending ? (
              <LoadingSpinner size="small" color={COLORS.white} />
            ) : (
              <VectorIcon name="send" size={20} color={COLORS.white} />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5', // Light background instead of dark
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: SPACING.md,
  },

  backButton: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: '#F0F0F0', // Light gray instead of dark
    justifyContent: 'center',
    alignItems: 'center',
  },

  headerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },

  providerAvatar: {
    position: 'relative',
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },

  providerAvatarText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLORS.white,
  },

  onlineIndicator: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.white,
  },

  providerDetails: {
    flex: 1,
  },

  providerName: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },

  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },

  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },

  statusText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '500',
  },

  typingIndicator: {
    flexDirection: 'row',
    gap: 2,
  },

  typingDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.primary,
    // Animation would be handled by a library like react-native-reanimated
  },

  typingText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '500',
    marginLeft: SPACING.xs,
  },

  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },

  headerButton: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: '#F0F0F0',
    justifyContent: 'center',
    alignItems: 'center',
  },

  chatContainer: {
    flex: 1,
  },

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  messagesList: {
    flex: 1,
  },

  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
  },

  messagesContent: {
    paddingVertical: SPACING.md,
  },

  emptyState: {
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
  },

  emptyStateIcon: {
    width: 80,
    height: 80,
    borderRadius: BORDER_RADIUS.xl,
    backgroundColor: COLORS.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },

  emptyStateEmoji: {
    fontSize: 32,
  },

  emptyStateTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },

  emptyStateText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },

  emptyStateSubtext: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },

  messageContainer: {
    flexDirection: 'row',
    marginHorizontal: SPACING.lg,
    marginVertical: SPACING.xs,
    gap: SPACING.sm,
  },

  ownMessage: {
    justifyContent: 'flex-end',
  },

  otherMessage: {
    justifyContent: 'flex-start',
  },

  otherAvatar: {
    width: 32,
    height: 32,
    borderRadius: BORDER_RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'flex-end',
  },

  otherAvatarText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: COLORS.white,
  },

  messageBubble: {
    maxWidth: '75%',
    borderRadius: BORDER_RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },

  ownBubble: {
    backgroundColor: COLORS.success,
    borderBottomRightRadius: BORDER_RADIUS.sm,
  },

  otherBubble: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderBottomLeftRadius: BORDER_RADIUS.sm,
  },

  messageText: {
    fontSize: FONT_SIZES.md,
    lineHeight: 20,
  },

  ownMessageText: {
    color: COLORS.white,
  },

  otherMessageText: {
    color: COLORS.textPrimary,
  },

  messageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: SPACING.xs,
    gap: SPACING.xs,
  },

  messageTime: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '500',
  },

  ownMessageTime: {
    color: COLORS.white + 'CC',
  },

  otherMessageTime: {
    color: COLORS.textSecondary,
  },

  messageStatus: {
    marginLeft: SPACING.xs,
  },

  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: COLORS.white,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: SPACING.sm,
  },

  attachButton: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.lg,
    backgroundColor: '#F0F0F0', // Light gray instead of dark
    justifyContent: 'center',
    alignItems: 'center',
  },

  textInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#F0F0F0', // Light gray instead of dark
    borderRadius: BORDER_RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    maxHeight: 100,
  },

  textInput: {
    flex: 1,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    paddingVertical: 0,
    textAlignVertical: 'center',
  },

  emojiButton: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: SPACING.sm,
  },

  sendButton: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.lg,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },

  sendButtonDisabled: {
    opacity: 0.5,
  },
});

export default GuestChatScreen;
