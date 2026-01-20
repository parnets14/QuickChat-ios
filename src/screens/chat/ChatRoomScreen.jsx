import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  FlatList,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute, useNavigation } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import {
  SPACING,
  FONT_SIZES,
  FONT_WEIGHTS,
  STORAGE_KEYS,
  API_CONFIG,
} from '../../config/constants';
import VectorIcon from '../../components/common/VectorIcon';
import MessageBubble from '../../components/chat/MessageBubble';
import ChatInput from '../../components/chat/ChatInput';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import CallRequestModal from '../../components/call/CallRequestModal';
import {
  getChatHistory,
  markMessagesAsRead,
  getConversations,
} from '../../store/actions/chatActions';
import {
  selectCurrentChat,
  selectChatMessages,
  selectChatLoading,
  setCurrentChat,
  addMessage,
  updateMessage,
} from '../../store/slices/chatSlice';
import {
  selectUser,
  selectGuest,
  selectIsGuest,
} from '../../store/slices/authSlice';
import chatSocketService from '../../services/chatSocket';

const ChatRoomScreen = () => {
  const route = useRoute();
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const flatListRef = useRef(null);

  const { conversationId, providerId, name, consultationId } = route.params;

  // Redux selectors
  const currentChat = useSelector(selectCurrentChat);
  const messages = useSelector(selectChatMessages);
  const loading = useSelector(selectChatLoading);
  const user = useSelector(selectUser);
  const guest = useSelector(selectGuest);
  const isGuest = useSelector(selectIsGuest);

  // Use guest data for guest users, user data for regular users
  const currentUser = isGuest ? guest : user;

  // Local state for typing indicators and online status
  const [isTyping, setIsTyping] = useState(false);
  const [otherUserTyping, setOtherUserTyping] = useState(false);
  const [isOnline, setIsOnline] = useState(false); // Dynamic online status

  // Call modal state (like SearchScreen)
  const [showCallModal, setShowCallModal] = useState(false);
  const [selectedCallType, setSelectedCallType] = useState(null);

  useEffect(() => {
    // Set current chat and load history
    const chatId = consultationId || conversationId;
    dispatch(setCurrentChat({ providerId, chatId }));
    dispatch(getChatHistory({ providerId, consultationId: chatId }));

    // Check initial online status from API
    checkUserOnlineStatus();
    
    // Initialize socket connection after checking status
    initializeSocket();

    return () => {
      // Mark messages as read when leaving chat
      if (chatId && messages.length > 0) {
        const messageIds = messages.map(msg => msg._id).filter(id => id);
        dispatch(markMessagesAsRead({ consultationId: chatId, messageIds }));
      }

      // Refresh conversations list to update unread counts
      dispatch(getConversations());

      // Cleanup socket when leaving chat
      if (currentChat.chatId) {
        chatSocketService.leaveConsultation(currentChat.chatId);
      }
    };
  }, [providerId, conversationId, consultationId, dispatch]);

  const checkUserOnlineStatus = async () => {
    try {
      // Fetch the actual provider status from the API
      console.log('📱 Checking provider online status from API...');
      
      const token = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
      if (!token) {
        console.log('⚠️ No auth token, cannot check online status');
        setIsOnline(false);
        return;
      }

      const { accessToken } = JSON.parse(token);
      const response = await fetch(
        `${API_CONFIG.BASE_URL}/users/profile/${providerId}`,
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
        const providerData = data.data;
        const providerIsOnline =
          providerData.consultationStatus !== 'offline' &&
          providerData.isOnline === true;
        
        console.log('📱 Provider online status from API:', {
          isOnline: providerData.isOnline,
          consultationStatus: providerData.consultationStatus,
          finalStatus: providerIsOnline,
        });
        
        setIsOnline(providerIsOnline);
      } else {
        console.log('⚠️ Failed to fetch provider status, defaulting to offline');
        setIsOnline(false);
      }
    } catch (error) {
      console.error('❌ Error checking online status:', error);
      setIsOnline(false);
    }
  };

  // Mark messages as read when messages are loaded
  useEffect(() => {
    const chatId = consultationId || conversationId;
    if (chatId && messages.length > 0) {
      const messageIds = messages.map(msg => msg._id).filter(id => id);
      if (messageIds.length > 0) {
        console.log('📖 Marking messages as read:', messageIds.length);
        dispatch(markMessagesAsRead({ consultationId: chatId, messageIds }));

        // Refresh conversations list after a short delay to update unread counts
        setTimeout(() => {
          dispatch(getConversations());
        }, 1000);
      }
    }
  }, [messages.length, consultationId, conversationId, dispatch]);

  const initializeSocket = async () => {
    try {
      console.log('🔌 Initializing socket connection for chat...');
      await chatSocketService.connect();

      // Join consultation room instead of chat room
      const chatId = consultationId || conversationId || currentChat.chatId;
      if (chatId) {
        console.log('🚪 Joining consultation room:', chatId);
        chatSocketService.joinConsultation(
          chatId,
          providerId,
          currentUser?.id || currentUser?._id,
        );

        // Listen for consultation messages
        console.log('👂 Setting up message listener...');
        chatSocketService.on('consultation:message', handleIncomingMessage);
        
        // Listen for message read status updates
        chatSocketService.on(
          'consultation:messageRead',
          ({ messageId, readBy }) => {
            console.log('📖 Message read status update:', messageId, readBy);
            dispatch(
              updateMessage({ messageId, updates: { status: 'read', readBy } }),
            );
          },
        );

        // Listen for typing indicators like web version
        chatSocketService.on(
          'chat:typing',
          ({ isTyping: typing, userId: typingUserId }) => {
            if (typingUserId !== (currentUser?.id || currentUser?._id)) {
              // Only show typing from the other user
              console.log('⌨️ Other user typing:', typing);
              setOtherUserTyping(typing);

              // Clear typing indicator after 3 seconds of inactivity
              if (typing) {
                setTimeout(() => {
                  setOtherUserTyping(false);
                }, 3000);
              }
            }
          },
        );

        // Listen for user online/offline status changes for WhatsApp-like message status
        chatSocketService.on(
          'user:statusChange',
          ({ userId, isOnline: userOnline }) => {
            if (userId === providerId) {
              console.log(
                '📱 Provider status changed:',
                userOnline ? 'online' : 'offline',
              );

              // Update local online status
              setIsOnline(userOnline);

              // Update message statuses when user comes online
              if (userOnline) {
                // Update all 'sent' messages to 'delivered'
                messages.forEach(msg => {
                  if (
                    msg.status === 'sent' &&
                    msg.sender._id === (currentUser?.id || currentUser?._id)
                  ) {
                    dispatch(
                      updateMessage({
                        messageId: msg._id,
                        updates: { status: 'delivered' },
                      }),
                    );
                  }
                });
              }
            }
          },
        );

        // Listen for user online/offline events (for real-time status)
        chatSocketService.on('user:online', ({ userId: onlineUserId }) => {
          if (onlineUserId === providerId) {
            console.log('📱 Provider came online:', onlineUserId);
            setIsOnline(true);

            // Update sent messages to delivered when user comes online
            messages.forEach(msg => {
              if (
                msg.status === 'sent' &&
                msg.sender._id === (currentUser?.id || currentUser?._id)
              ) {
                dispatch(
                  updateMessage({
                    messageId: msg._id,
                    updates: { status: 'delivered' },
                  }),
                );
              }
            });
          }
        });

        chatSocketService.on('user:offline', ({ userId: offlineUserId }) => {
          if (offlineUserId === providerId) {
            console.log('📱 Provider went offline:', offlineUserId);
            setIsOnline(false);
          }
        });

        // Listen for provider status updates from search screen
        chatSocketService.on(
          'providerStatusChanged',
          ({ providerId: statusProviderId, status }) => {
            if (statusProviderId === providerId) {
              console.log('📱 Provider consultation status changed:', status);
              const isProviderOnline = status === 'available';
              setIsOnline(isProviderOnline);
            }
          },
        );
        
        // Listen for status response when we request it
        chatSocketService.on('user:statusResponse', ({ userId: responseUserId, isOnline: responseOnline, consultationStatus }) => {
          if (responseUserId === providerId) {
            console.log('📱 Received provider status response:', {
              userId: responseUserId,
              isOnline: responseOnline,
              consultationStatus,
            });
            const providerIsOnline = responseOnline && consultationStatus !== 'offline';
            setIsOnline(providerIsOnline);
          }
        });
        
        console.log('✅ Socket initialized and listeners set up');
        
        // Request current online status of the provider after socket is connected
        // This ensures we get the real-time status even if they were already online
        setTimeout(() => {
          if (chatSocketService.socket && chatSocketService.socket.connected) {
            console.log('📡 Requesting provider current status via socket...');
            chatSocketService.socket.emit('user:requestStatus', { 
              userId: providerId 
            });
          }
        }, 500);
      }
    } catch (error) {
      console.error('❌ Failed to initialize socket:', error);
      // Chat will still work without socket, just no real-time features
      Alert.alert(
        'Connection Issue',
        'Real-time messaging may not work properly. Messages will still be delivered.',
        [{ text: 'OK' }],
      );
    }
  };

  const handleIncomingMessage = messageData => {
    console.log('📨 Received incoming message:', messageData);
    
    const senderId = messageData.sender?._id || messageData.sender;
    const currentUserId = currentUser?.id || currentUser?._id;

    // Only add message if it's not from the current user
    if (senderId !== currentUserId) {
      const message = {
        _id: messageData._id || `msg_${Date.now()}_${Math.random()}`,
        message: messageData.message,
        sender: {
          _id: senderId,
          // FIXED: Use the sender name from the message data or the provider name
          name: messageData.senderName || name || 'Unknown',
        },
        senderName: messageData.senderName || name || 'Unknown',
        senderAvatar: messageData.senderAvatar || null, // Include sender avatar
        timestamp: messageData.timestamp,
        status: 'delivered',
      };

      // Enhanced duplicate detection
      const existingMessage = messages.find(msg => {
        // Check by ID first
        if (msg._id === message._id) return true;

        // Check by content, sender, and timestamp (within 2 seconds)
        const isSameSender = msg.sender._id === message.sender._id;
        const isSameMessage = msg.message === message.message;
        const timeDiff = Math.abs(
          new Date(msg.timestamp) - new Date(message.timestamp),
        );
        const isWithinTimeWindow = timeDiff < 2000; // 2 seconds

        return isSameSender && isSameMessage && isWithinTimeWindow;
      });

      if (!existingMessage) {
        console.log('✅ Adding new message to chat');
        dispatch(addMessage(message));
        
        // Auto-scroll to bottom when new message arrives
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      } else {
        console.log('⚠️ Duplicate message detected, skipping');
      }
    } else {
      console.log('⚠️ Message from current user, skipping');
    }
  };

  const handleMessageStatus = ({ messageId, status }) => {
    dispatch(updateMessage({ messageId, updates: { status } }));
  };

  const handleSendMessage = async messageText => {
    console.log('🚀 MOBILE: Sending message via new chat API', messageText);
    if (!messageText.trim()) return;

    const messageTextTrimmed = messageText.trim();
    console.log('📝 Message trimmed:', messageTextTrimmed);

    // Add message to local state immediately (optimistic update)
    const tempId = `temp_${Date.now()}_${Math.random()}`;
    const tempMessage = {
      _id: tempId,
      message: messageTextTrimmed,
      sender: {
        _id: currentUser?.id || currentUser?._id,
        name: currentUser?.fullName || currentUser?.name || 'You',
      },
      senderName: currentUser?.fullName || currentUser?.name || 'You',
      senderAvatar: currentUser?.profilePhoto || null,
      timestamp: new Date().toISOString(),
      status: 'sending',
    };

    console.log('📤 Adding message optimistically:', tempMessage);
    dispatch(addMessage(tempMessage));
    console.log('✅ Message dispatched to Redux');

    try {
      // Get authentication token (works for both regular and guest users)
      let token = null;

      if (isGuest) {
        // For guest users, check guest data first
        const guestData = await AsyncStorage.getItem(STORAGE_KEYS.GUEST_DATA);
        if (guestData) {
          const guestInfo = JSON.parse(guestData);
          if (guestInfo.token) {
            token = guestInfo.token;
            console.log('🔑 Using guest user token for chat message');
          }
        }
      } else {
        // For regular users, check auth tokens
        const tokens = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
        if (tokens) {
          const { accessToken } = JSON.parse(tokens);
          token = accessToken;
          console.log('🔑 Using regular user token for chat message');
        }
      }

      if (!token) {
        throw new Error('No authentication token found');
      }

      // Send message using new chat API
      const messageResponse = await fetch(`${API_CONFIG.BASE_URL}/chat/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          providerId: providerId, // The user we're sending to
          message: messageTextTrimmed,
          type: 'text',
        }),
      });

      const messageData = await messageResponse.json();

      if (messageData.success) {
        console.log('✅ Message sent via new chat API');

        // Update status to sent
        dispatch(
          updateMessage({ messageId: tempId, updates: { status: 'sent' } }),
        );

        // Only update to delivered if other user is actually online at the time of sending
        if (isOnline) {
          setTimeout(() => {
            dispatch(
              updateMessage({
                messageId: tempId,
                updates: { status: 'delivered' },
              }),
            );
          }, 500);
        }
        // If user is offline, message stays as 'sent' (single tick)
      } else {
        throw new Error(messageData.message || 'Failed to send message');
      }
    } catch (error) {
      console.error('❌ Error sending message:', error);
      // Update message status to failed
      dispatch(
        updateMessage({ messageId: tempId, updates: { status: 'failed' } }),
      );
    }

    // Auto-scroll to bottom
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  // Typing handler like web version
  const handleTyping = value => {
    if (chatSocketService.socket && chatSocketService.socket.connected) {
      const chatId = consultationId || conversationId;

      if (value.trim() && !isTyping) {
        setIsTyping(true);
        chatSocketService.socket.emit('chat:typing', {
          chatId,
          isTyping: true,
          userId: currentUser?.id || currentUser?._id,
        });

        setTimeout(() => {
          setIsTyping(false);
          chatSocketService.socket.emit('chat:typing', {
            chatId,
            isTyping: false,
            userId: currentUser?.id || currentUser?._id,
          });
        }, 3000);
      } else if (!value.trim() && isTyping) {
        setIsTyping(false);
        chatSocketService.socket.emit('chat:typing', {
          chatId,
          isTyping: false,
          userId: currentUser?.id || currentUser?._id,
        });
      }
    }
  };

  const renderMessage = ({ item, index }) => {
    const senderId = item.sender?._id || item.sender?.id || item.sender;
    const currentUserId = currentUser?.id || currentUser?._id;

    // Convert to strings and compare properly
    const isUser =
      senderId &&
      currentUserId &&
      senderId.toString() === currentUserId.toString();

    const showTime =
      index === 0 ||
      (messages[index - 1] &&
        new Date(item.timestamp).getTime() -
          new Date(messages[index - 1].timestamp).getTime() >
          1800000); // 30 minutes

    return (
      <MessageBubble
        message={{
          ...item,
          text: item.message || item.text, // Handle both message formats
          senderName: item.senderName || item.sender?.name || name,
          senderAvatar: item.senderAvatar || null, // Include sender avatar from database
        }}
        isUser={isUser}
        showTime={showTime}
        otherUserOnline={isOnline} // Pass online status for WhatsApp-like message status
      />
    );
  };

  const handleCallPress = async type => {
    try {
      // Check if provider is online
      if (!isOnline) {
        Alert.alert(
          'Provider Offline',
          `${name} is currently offline. Please try again later.`,
          [{ text: 'OK' }],
        );
        return;
      }

      console.log(`📞 Initiating ${type} call with provider:`, providerId);
      
      // Show call modal like SearchScreen
      setSelectedCallType(type);
      setShowCallModal(true);
    } catch (error) {
      console.error('❌ Error initiating call:', error);
      Alert.alert(
        'Call Failed',
        error?.message || 'Unable to start the call. Please try again.',
        [{ text: 'OK' }],
      );
    }
  };

  const handleCallStarted = consultationParams => {
    // Close modal
    setShowCallModal(false);
    setSelectedCallType(null);

    // Navigate to consultation room
    navigation.navigate('ConsultationRoom', consultationParams);
  };

  const handleCloseCallModal = () => {
    setShowCallModal(false);
    setSelectedCallType(null);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#075e54" />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardContainer}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <VectorIcon name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerInfo}
            onPress={() => {
              // Navigate to provider profile with call options
              navigation.navigate('ProviderProfile', {
                providerId: providerId,
                provider: {
                  _id: providerId,
                  id: providerId, // Add both _id and id for compatibility
                  fullName: name,
                  name: name,
                  consultationStatus: isOnline ? 'available' : 'offline',
                  isOnline: isOnline,
                  // Add consultation modes to ensure call buttons show up
                  consultationModes: {
                    chat: true,
                    audio: true,
                    video: true,
                  },
                  // Add default rates to prevent errors
                  rates: {
                    perMinute: {
                      audioVideo: 3, // Default rate
                      audio: 3,
                      video: 3,
                    },
                  },
                },
                showCallOptions: true,
              });
            }}
          >
            <View
              style={[
                styles.headerAvatar,
                { backgroundColor: getAvatarColor(name) },
              ]}
            >
              <Text style={styles.headerAvatarText}>{name.charAt(0)}</Text>
              {/* Online indicator */}
              <View
                style={[
                  styles.onlineIndicator,
                  { backgroundColor: isOnline ? '#4CAF50' : '#9E9E9E' },
                ]}
              />
            </View>

            <View style={styles.headerText}>
              <Text style={styles.headerName} numberOfLines={1}>
                {name}
              </Text>
              {otherUserTyping ? (
                <Text style={[styles.headerStatus, { color: '#4CAF50' }]}>
                  typing...
                </Text>
              ) : (
                <Text
                  style={[
                    styles.headerStatus,
                    { color: isOnline ? '#4CAF50' : 'rgba(255, 255, 255, 0.6)' },
                  ]}
                >
                  {isOnline ? 'Online' : 'Last seen recently'}
                </Text>
              )}
            </View>
          </TouchableOpacity>

          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => handleCallPress('audio')}
            >
              <VectorIcon name="call" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => handleCallPress('video')}
            >
              <VectorIcon name="videocam" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => {
                // Show more options menu
                Alert.alert('More Options', 'Choose an action', [
                  {
                    text: 'View Profile',
                    onPress: () =>
                      navigation.navigate('ProviderProfile', { providerId }),
                  },
                  {
                    text: 'Block User',
                    onPress: () => console.log('Block user'),
                  },
                  { text: 'Report', onPress: () => console.log('Report user') },
                  { text: 'Cancel', style: 'cancel' },
                ]);
              }}
            >
              <VectorIcon name="ellipsis-vertical" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Messages */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <LoadingSpinner text="Loading messages..." />
          </View>
        ) : (
          <View style={styles.messagesContainer}>
            {/* WhatsApp-style background pattern */}
            <View style={styles.backgroundPattern} />

            <FlatList
              ref={flatListRef}
              data={messages}
              renderItem={renderMessage}
              keyExtractor={item => item._id || item.id}
              style={styles.messagesList}
              contentContainerStyle={styles.messagesContent}
              showsVerticalScrollIndicator={false}
              onContentSizeChange={() =>
                flatListRef.current?.scrollToEnd({ animated: true })
              }
            />

            {/* Typing indicator like web version */}
            {otherUserTyping && (
              <View style={styles.typingIndicator}>
                <Text style={styles.typingText}>{name} is typing...</Text>
              </View>
            )}
          </View>
        )}

        {/* Input Area */}
        <ChatInput onSendMessage={handleSendMessage} onTyping={handleTyping} />
      </KeyboardAvoidingView>

      {/* Call Request Modal (like SearchScreen) */}
      <CallRequestModal
        visible={showCallModal}
        provider={{
          _id: providerId,
          fullName: name,
          name: name,
          // Add consultation modes to ensure call buttons work
          consultationModes: {
            audio: true,
            video: true,
          },
          // Add default rates (will be fetched from API in modal)
          rates: {
            perMinute: {
              audioVideo: 3,
              audio: 3,
              video: 3,
            },
          },
        }}
        callType={selectedCallType}
        onClose={handleCloseCallModal}
        onCallStarted={handleCallStarted}
      />
    </SafeAreaView>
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#e5ddd5', // WhatsApp light background
  },
  keyboardContainer: {
    flex: 1,
  },
  header: {
    backgroundColor: '#075e54', // WhatsApp green header
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  backButton: {
    padding: SPACING.xs,
    marginRight: SPACING.sm,
  },
  headerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.xs,
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.sm,
    position: 'relative',
  },
  headerAvatarText: {
    fontSize: FONT_SIZES.md,
    fontWeight: FONT_WEIGHTS.bold,
    color: '#FFFFFF',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#075e54',
  },
  headerText: {
    flex: 1,
    justifyContent: 'center',
  },
  headerName: {
    fontSize: FONT_SIZES.lg,
    fontWeight: FONT_WEIGHTS.bold,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  headerStatus: {
    fontSize: FONT_SIZES.xs,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerButton: {
    padding: SPACING.sm,
    marginLeft: SPACING.xs,
  },
  messagesContainer: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#e5ddd5', // WhatsApp light chat background
  },
  backgroundPattern: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.1,
    backgroundColor: '#e5ddd5',
  },
  messagesList: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  messagesContent: {
    paddingVertical: 2, // Extremely minimal padding
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#e5ddd5', // WhatsApp light background
  },
  typingIndicator: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    borderRadius: 12,
    marginHorizontal: 12,
    marginBottom: 8,
  },
  typingText: {
    fontSize: 12,
    color: '#666666',
    fontStyle: 'italic',
  },
});

export default ChatRoomScreen;
