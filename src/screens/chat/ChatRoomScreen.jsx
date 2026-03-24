import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  FlatList,
  TouchableOpacity,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Image,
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
import { fixImageUrl } from '../../services/api';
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
import { useTranslation } from 'react-i18next';

const ChatRoomScreen = () => {
  const { t } = useTranslation();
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
  const [isOnline, setIsOnline] = useState(false); // Start with offline, will be updated
  const [initialLoad, setInitialLoad] = useState(true); // Track initial load to prevent double loading
  const [providerPhoto, setProviderPhoto] = useState(null); // Store provider profile photo

  // Call modal state (like SearchScreen)
  const [showCallModal, setShowCallModal] = useState(false);
  const [selectedCallType, setSelectedCallType] = useState(null);
  const [isBlocked, setIsBlocked] = useState(false); // Track if user is blocked
  const [isBlockedByMe, setIsBlockedByMe] = useState(false); // Track if I blocked them
  const [isBlockedByThem, setIsBlockedByThem] = useState(false); // Track if they blocked me
  const [uploadingFile, setUploadingFile] = useState(false);
  const [providerFullData, setProviderFullData] = useState(null); // Full provider data for profile view
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);

  useEffect(() => {
    // CRITICAL FIX: Create or get chat first before joining socket room
    const initializeChat = async () => {
      try {
        let chatId = consultationId || conversationId;
        
        // If no chatId provided (e.g., from SearchScreen), create or get chat
        if (!chatId && providerId) {
          console.log('📱 No chatId provided, creating or getting chat with provider:', providerId);
          
          const token = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
          if (!token) {
            console.log('⚠️ No auth token, cannot create chat');
            return;
          }

          const { accessToken } = JSON.parse(token);
          const response = await fetch(
            `${API_CONFIG.BASE_URL}/chat/create`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ providerId }),
            },
          );

          const data = await response.json();
          if (data.success && data.data.chat) {
            chatId = data.data.chat._id;
            console.log('✅ Chat created/retrieved:', chatId);
          } else {
            console.log('⚠️ Failed to create/get chat:', data.message);
          }
        }
        
        if (!chatId) {
          console.log('⚠️ No chatId available, cannot proceed');
          return;
        }
        
        // Set current chat and load history
        dispatch(setCurrentChat({ providerId, chatId }));
        await dispatch(getChatHistory({ providerId, consultationId: chatId }));
        setInitialLoad(false); // Mark initial load as complete

        // Check initial online status from API
        checkUserOnlineStatus();
        
        // Check if user is blocked
        checkBlockStatus();
        
        // Initialize socket connection after checking status
        initializeSocket(chatId);
      } catch (error) {
        console.error('❌ Error initializing chat:', error);
      }
    };

    initializeChat();

    return () => {
      // Mark messages as read when leaving chat
      const chatId = consultationId || conversationId || currentChat.chatId;
      if (chatId && messages.length > 0) {
        const messageIds = messages.map(msg => msg._id).filter(id => id);
        dispatch(markMessagesAsRead({ consultationId: chatId, messageIds }));
      }

      // Refresh conversations list when leaving chat to update unread counts
      // This is the right time to refresh, not during active chat
      dispatch(getConversations());

      // Cleanup socket when leaving chat
      if (currentChat.chatId) {
        chatSocketService.leaveConsultation(currentChat.chatId);
      }
    };
  }, [providerId, conversationId, consultationId, dispatch]);

  // Track when user enters/exits this chat screen for push notification control
  useEffect(() => {
    const chatId = consultationId || conversationId || currentChat.chatId;
    
    // Emit room-focus when screen is mounted and chat ID is available
    if (chatId) {
      const socket = chatSocketService.getSocket();
      if (socket && socket.connected) {
        socket.emit('consultation:room-focus', {
          consultationId: chatId,
          userId: currentUser?.id || currentUser?._id,
        });
        console.log(`👁️ MOBILE CHAT: Emitted room-focus for chat ${chatId}`);
      }
    }

    // Setup navigation focus/blur listeners
    const unsubscribeFocus = navigation.addListener('focus', () => {
      if (chatId) {
        const socket = chatSocketService.getSocket();
        if (socket && socket.connected) {
          socket.emit('consultation:room-focus', {
            consultationId: chatId,
            userId: currentUser?.id || currentUser?._id,
          });
          console.log(`👁️ MOBILE CHAT: Screen focused - emitted room-focus for chat ${chatId}`);
        }
      }
    });

    const unsubscribeBlur = navigation.addListener('blur', () => {
      if (chatId) {
        const socket = chatSocketService.getSocket();
        if (socket && socket.connected) {
          socket.emit('consultation:room-blur', {
            consultationId: chatId,
            userId: currentUser?.id || currentUser?._id,
          });
          console.log(`👁️ MOBILE CHAT: Screen blurred - emitted room-blur for chat ${chatId}`);
        }
      }
    });

    // Cleanup: emit room-blur when component unmounts
    return () => {
      if (chatId) {
        const socket = chatSocketService.getSocket();
        if (socket && socket.connected) {
          socket.emit('consultation:room-blur', {
            consultationId: chatId,
            userId: currentUser?.id || currentUser?._id,
          });
          console.log(`👁️ MOBILE CHAT: Component unmounting - emitted room-blur for chat ${chatId}`);
        }
      }
      unsubscribeFocus();
      unsubscribeBlur();
    };
  }, [consultationId, conversationId, currentChat.chatId, navigation, currentUser]);

  const checkUserOnlineStatus = async () => {
    // Guest users don't have a profile API endpoint
    if (providerId?.startsWith('guest_')) {
      setIsOnline(false);
      return;
    }
    try {
      // Fetch the actual provider status from the API
      console.log('📱 ChatRoom: Checking provider online status from API for:', providerId);
      
      const token = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
      if (!token) {
        console.log('⚠️ ChatRoom: No auth token, cannot check online status');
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
      console.log('📱 ChatRoom: API response for provider status:', data);
      
      if (data.success && data.data) {
        const providerData = data.data;
        // CRITICAL FIX: Properly check online status
        // User is online only if BOTH isOnline is true AND consultationStatus is not 'offline'
        const providerIsOnline =
          providerData.isOnline === true &&
          providerData.consultationStatus !== 'offline';
        
        console.log('📱 ChatRoom: Provider online status from API:', {
          providerId: providerId,
          isOnline: providerData.isOnline,
          consultationStatus: providerData.consultationStatus,
          finalStatus: providerIsOnline,
        });
        
        setIsOnline(providerIsOnline);
        
        // Store full provider data for profile navigation
        setProviderFullData(providerData);
        
        // Store provider profile photo
        if (providerData.profilePhoto) {
          setProviderPhoto(providerData.profilePhoto);
          console.log('📱 ChatRoom: Provider photo stored:', providerData.profilePhoto);
        }
      } else {
        console.log('⚠️ ChatRoom: Failed to fetch provider status, defaulting to offline');
        setIsOnline(false);
      }
    } catch (error) {
      console.error('❌ ChatRoom: Error checking online status:', error);
      setIsOnline(false);
    }
  };

  const checkBlockStatus = async () => {
    // Guest users can't be blocked via the normal API
    if (providerId?.startsWith('guest_')) return;
    try {
      console.log('🚫 ChatRoom: Checking block status with provider:', providerId);
      
      const token = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
      if (!token) {
        console.log('⚠️ ChatRoom: No auth token, cannot check block status');
        return;
      }

      const { accessToken } = JSON.parse(token);
      const response = await fetch(
        `${API_CONFIG.BASE_URL}/users/block/check/${providerId}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        },
      );

      const data = await response.json();
      console.log('🚫 ChatRoom: Block status response:', data);
      
      if (data.success && data.data) {
        setIsBlocked(data.data.isBlocked);
        setIsBlockedByMe(data.data.isBlockedByMe);
        setIsBlockedByThem(data.data.isBlockedByThem);
        console.log('🚫 ChatRoom: Block status:', {
          isBlocked: data.data.isBlocked,
          isBlockedByMe: data.data.isBlockedByMe,
          isBlockedByThem: data.data.isBlockedByThem,
        });
      }
    } catch (error) {
      console.error('❌ ChatRoom: Error checking block status:', error);
    }
  };

  // Mark messages as read when messages are loaded or updated
  useEffect(() => {
    const chatId = consultationId || conversationId || currentChat.chatId;
    if (chatId && messages.length > 0) {
      // Get unread messages (messages from other user that are not read)
      const currentUserId = currentUser?.id || currentUser?._id;
      const unreadMessages = messages.filter(msg => {
        const senderId = msg.sender?._id || msg.sender?.id || msg.sender;
        return senderId !== currentUserId && msg.status !== 'read';
      });
      
      if (unreadMessages.length > 0) {
        const messageIds = unreadMessages.map(msg => msg._id).filter(id => id);
        
        if (messageIds.length > 0) {
          console.log('📖 Auto-marking messages as read (user is viewing chat):', messageIds.length);
          
          // Mark as read via REST API
          dispatch(markMessagesAsRead({ consultationId: chatId, messageIds }));

          // CRITICAL: Also emit via socket for immediate real-time blue tick update
          if (chatSocketService.socket && chatSocketService.socket.connected) {
            chatSocketService.socket.emit('chat:markAsRead', {
              chatId,
              messageIds,
            });
            console.log('📖 Emitted read status via socket for immediate blue tick');
          }

          // DON'T refresh conversations here - it causes loading spinner
          // Conversations will be refreshed when user goes back to chat list
        }
      }
    }
  }, [messages, consultationId, conversationId, currentChat.chatId, currentUser, dispatch]);

  const initializeSocket = async (chatId) => {
    try {
      console.log('🔌 Initializing socket connection for chat...');
      await chatSocketService.connect();

      // Join consultation room instead of chat room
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
        
        // Listen for message status updates (delivered/read)
        chatSocketService.on('consultation:messageStatus', ({ messageId, status }) => {
          console.log('📖 Message status update:', messageId, status);
          dispatch(
            updateMessage({ messageId, updates: { status } }),
          );
        });
        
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
          (data) => {
            console.log('⌨️ ChatRoom: Received chat:typing event:', data);
            
            const { isTyping: typing, userId: typingUserId } = data;
            const currentUserId = currentUser?.id || currentUser?._id;
            
            console.log('⌨️ ChatRoom: Typing event details:', {
              typingUserId,
              currentUserId,
              providerId,
              isTyping: typing,
              shouldShow: typingUserId !== currentUserId && typingUserId === providerId,
            });
            
            // Show typing if it's from the provider (not from current user)
            if (typingUserId === providerId) {
              console.log('⌨️ ChatRoom: Setting other user typing:', typing);
              setOtherUserTyping(typing);

              // Clear typing indicator after 3 seconds of inactivity
              if (typing) {
                setTimeout(() => {
                  console.log('⌨️ ChatRoom: Clearing typing indicator (timeout)');
                  setOtherUserTyping(false);
                }, 3000);
              }
            } else {
              console.log('⌨️ ChatRoom: Ignoring typing event (not from provider)');
            }
          },
        );

        // Listen for user online/offline status changes for WhatsApp-like message status
        chatSocketService.on(
          'user:statusChange',
          ({ userId, isOnline: userOnline }) => {
            console.log('📱 ChatRoom: Received user:statusChange event:', {
              userId,
              providerId,
              isOnline: userOnline,
              matches: userId === providerId,
            });
            
            if (userId === providerId) {
              console.log(
                '📱 ChatRoom: Provider status changed via user:statusChange:',
                userOnline ? 'ONLINE' : 'OFFLINE',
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
          console.log('📱 ChatRoom: Received user:online event:', {
            userId: onlineUserId,
            providerId,
            matches: onlineUserId === providerId,
          });
          
          if (onlineUserId === providerId) {
            console.log('📱 ChatRoom: Provider came online via user:online:', onlineUserId);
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
          console.log('📱 ChatRoom: Received user:offline event:', {
            userId: offlineUserId,
            providerId,
            matches: offlineUserId === providerId,
          });
          
          if (offlineUserId === providerId) {
            console.log('📱 ChatRoom: Provider went offline via user:offline:', offlineUserId);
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
          console.log('📱 ChatRoom: Received user:statusResponse event:', {
            userId: responseUserId,
            providerId,
            isOnline: responseOnline,
            consultationStatus,
            matches: responseUserId === providerId,
          });
          
          if (responseUserId === providerId) {
            console.log('📱 ChatRoom: Received provider status response:', {
              userId: responseUserId,
              isOnline: responseOnline,
              consultationStatus,
            });
            // CRITICAL FIX: User is online only if BOTH conditions are true
            const providerIsOnline = responseOnline === true && consultationStatus !== 'offline';
            console.log('📱 ChatRoom: Final online status from socket:', providerIsOnline);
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
        t('chat.connectionIssue'),
        t('chat.connectionIssueMessage'),
        [{ text: t('common.ok') }],
      );
    }
  };

  const handleIncomingMessage = messageData => {
    console.log('📨 Received incoming message:', messageData);
    
    // CRITICAL FIX: Handle sender as both object and string
    const senderId = messageData.sender?._id || messageData.sender?.id || messageData.sender;
    const currentUserId = currentUser?.id || currentUser?._id;

    console.log('📨 Message sender comparison:', {
      senderId,
      currentUserId,
      senderType: typeof messageData.sender,
      isObject: typeof messageData.sender === 'object',
    });

    // Only add message if it's not from the current user
    if (senderId !== currentUserId && senderId?.toString() !== currentUserId?.toString()) {
      const message = {
        _id: messageData._id || `msg_${Date.now()}_${Math.random()}`,
        message: messageData.message,
        messageType: messageData.messageType || 'text',
        attachments: messageData.attachments || [],
        sender: {
          _id: senderId,
          name: messageData.senderName || messageData.sender?.name || name || 'Unknown',
        },
        senderName: messageData.senderName || messageData.sender?.name || name || 'Unknown',
        senderAvatar: messageData.senderAvatar || messageData.sender?.avatar || null,
        timestamp: messageData.timestamp,
        status: messageData.status || 'sent',
      };

      // Enhanced duplicate detection
      const existingMessage = messages.find(msg => {
        if (msg._id === message._id) return true;
        // For text messages only — don't deduplicate file messages by content
        if (message.messageType === 'image' || message.messageType === 'file') return false;
        const isSameSender = msg.sender._id === message.sender._id;
        const isSameMessage = msg.message === message.message;
        const timeDiff = Math.abs(new Date(msg.timestamp) - new Date(message.timestamp));
        return isSameSender && isSameMessage && timeDiff < 2000;
      });

      if (!existingMessage) {
        console.log('✅ Adding new message to chat with status:', message.status);
        dispatch(addMessage(message));
        
        // CRITICAL FIX: Only mark as read if user is actively viewing the chat
        // This will trigger the blue tick for the sender
        const chatId = consultationId || conversationId || currentChat.chatId;
        if (chatId && message._id) {
          console.log('📖 Auto-marking incoming message as read (user is viewing chat)');
          
          // Mark as read via socket for immediate blue tick
          setTimeout(() => {
            if (chatSocketService.socket && chatSocketService.socket.connected) {
              chatSocketService.socket.emit('chat:markAsRead', {
                chatId,
                messageIds: [message._id],
              });
              console.log('📖 Emitted read status for incoming message');
            }
          }, 300); // Small delay to ensure message is rendered
        }
        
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

    // Auto-scroll to bottom immediately
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);

    try {
      // Get authentication token (works for both regular and guest users)
      let token = null;

      console.log('🔑 Token retrieval - User type:', { 
        isGuest, 
        hasCurrentUser: !!currentUser,
        currentUserId: currentUser?.id || currentUser?._id 
      });

      // CRITICAL FIX: Try multiple storage locations for token
      // Priority: 1. Guest data (for guests), 2. Auth tokens (for both)
      
      // Try guest data first if user is a guest
      if (isGuest || currentUser?.isGuest) {
        const guestData = await AsyncStorage.getItem(STORAGE_KEYS.GUEST_DATA);
        console.log('🔑 Guest data from storage:', guestData ? 'Found' : 'Not found');
        
        if (guestData) {
          try {
            const guestInfo = JSON.parse(guestData);
            console.log('🔑 Guest info parsed:', { 
              hasToken: !!guestInfo.token, 
              guestId: guestInfo.id || guestInfo._id,
              guestName: guestInfo.name 
            });
            
            if (guestInfo.token) {
              token = guestInfo.token;
              console.log('✅ Using guest user token from GUEST_DATA');
            }
          } catch (parseError) {
            console.error('❌ Error parsing guest data:', parseError);
          }
        }
      }
      
      // Fallback: Try AUTH_TOKENS for both guest and regular users
      if (!token) {
        console.log('🔑 Trying AUTH_TOKENS storage');
        const tokens = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
        
        if (tokens) {
          try {
            const parsedTokens = JSON.parse(tokens);
            token = parsedTokens.accessToken || parsedTokens.token;
            console.log('✅ Using token from AUTH_TOKENS:', isGuest ? 'for guest user' : 'for regular user');
          } catch (parseError) {
            console.error('❌ Error parsing auth tokens:', parseError);
          }
        }
      }

      if (!token) {
        // Enhanced error logging
        const guestDataRaw = await AsyncStorage.getItem(STORAGE_KEYS.GUEST_DATA);
        const authTokensRaw = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
        
        console.error('❌ No authentication token found', {
          isGuest,
          isGuestFromUser: currentUser?.isGuest,
          hasGuestData: !!guestDataRaw,
          hasAuthTokens: !!authTokensRaw,
          guestDataPreview: guestDataRaw ? guestDataRaw.substring(0, 100) : null,
          authTokensPreview: authTokensRaw ? authTokensRaw.substring(0, 100) : null,
        });
        throw new Error('No authentication token found. Please login again.');
      }
      
      console.log('✅ Token retrieved successfully, length:', token.length);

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

      console.log('📤 Message API response status:', messageResponse.status);
      const messageData = await messageResponse.json();
      console.log('📤 Message API response data:', messageData);

      if (messageData.success) {
        console.log('✅ Message sent via new chat API');

        // Update the temp message with the real message ID from server
        const realMessageId = messageData.data?.chatMessage?._id;
        if (realMessageId) {
          // Replace temp message with real message
          dispatch(
            updateMessage({ 
              messageId: tempId, 
              updates: { 
                _id: realMessageId,
                status: 'sent' 
              } 
            }),
          );
          console.log('✅ Updated temp message with real ID:', realMessageId);
        } else {
          // Just update status if no real ID
          dispatch(
            updateMessage({ messageId: tempId, updates: { status: 'sent' } }),
          );
        }

        // The backend will automatically update to 'delivered' if receiver is in room
        // No need to manually update here - wait for socket event
      } else {
        console.error('❌ Backend returned error:', messageData.message || messageData.error);
        throw new Error(messageData.message || messageData.error || 'Failed to send message');
      }
    } catch (error) {
      console.error('❌ Error sending message:', error);
      console.error('❌ Error details:', {
        message: error.message,
        stack: error.stack,
        isGuest,
        providerId,
      });
      // Update message status to failed
      dispatch(
        updateMessage({ messageId: tempId, updates: { status: 'failed' } }),
      );
    }
  };

  // File upload handler
  const handleSendFile = async (file) => {
    console.log('📎 Sending file:', file.name, file.type);
    setUploadingFile(true);

    const tempId = `temp_file_${Date.now()}`;
    const tempMessage = {
      _id: tempId,
      message: file.fileType === 'file' ? '📄 PDF Document' : '🖼️ Image',
      messageType: file.fileType,
      attachments: [{
        type: file.fileType,
        url: file.uri,
        filename: file.name,
        size: file.size,
      }],
      sender: {
        _id: currentUser?.id || currentUser?._id,
        name: currentUser?.fullName || currentUser?.name || 'You',
      },
      senderName: currentUser?.fullName || currentUser?.name || 'You',
      timestamp: new Date().toISOString(),
      status: 'sending',
    };
    dispatch(addMessage(tempMessage));
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      // Get token
      let token = null;
      if (isGuest || currentUser?.isGuest) {
        const guestData = await AsyncStorage.getItem(STORAGE_KEYS.GUEST_DATA);
        if (guestData) {
          const g = JSON.parse(guestData);
          if (g.token) token = g.token;
        }
      }
      if (!token) {
        const tokens = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
        if (tokens) {
          const parsed = JSON.parse(tokens);
          token = parsed.accessToken || parsed.token;
        }
      }
      if (!token) throw new Error('No auth token');

      const formData = new FormData();
      formData.append('file', { uri: file.uri, type: file.type, name: file.name });
      formData.append('providerId', providerId);

      const res = await fetch(`${API_CONFIG.BASE_URL}/chat/send-file`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();

      if (data.success) {
        const saved = data.data?.chatMessage;
        dispatch(updateMessage({ messageId: tempId, updates: { ...saved, status: 'sent' } }));
        console.log('✅ File sent successfully');
      } else {
        throw new Error(data.message || 'Upload failed');
      }
    } catch (err) {
      console.error('❌ File upload failed:', err.message);
      dispatch(updateMessage({ messageId: tempId, updates: { status: 'failed' } }));
      Alert.alert('Upload failed', err.message || 'Could not send file. Please try again.');
    } finally {
      setUploadingFile(false);
    }
  };

  // Typing handler like web version
  const handleTyping = value => {
    if (chatSocketService.socket && chatSocketService.socket.connected) {
      const chatId = consultationId || conversationId || currentChat.chatId;

      if (value.trim() && !isTyping) {
        setIsTyping(true);
        console.log('⌨️ Emitting typing indicator: true');
        chatSocketService.socket.emit('chat:typing', {
          chatId,
          isTyping: true,
          userId: currentUser?.id || currentUser?._id,
        });

        // Auto-stop typing after 3 seconds
        setTimeout(() => {
          setIsTyping(false);
          console.log('⌨️ Emitting typing indicator: false (timeout)');
          chatSocketService.socket.emit('chat:typing', {
            chatId,
            isTyping: false,
            userId: currentUser?.id || currentUser?._id,
          });
        }, 3000);
      } else if (!value.trim() && isTyping) {
        setIsTyping(false);
        console.log('⌨️ Emitting typing indicator: false (empty)');
        chatSocketService.socket.emit('chat:typing', {
          chatId,
          isTyping: false,
          userId: currentUser?.id || currentUser?._id,
        });
      }
    }
  };

  // Build provider params for profile navigation - uses full fetched data when available
  const getProviderProfileParams = () => {
    if (providerFullData) {
      return {
        providerId: providerFullData._id || providerId,
        provider: providerFullData,
      };
    }
    // Fallback with minimal data if full data not yet loaded
    return {
      providerId,
      provider: {
        _id: providerId,
        id: providerId,
        fullName: name,
        name: name,
        profilePhoto: providerPhoto,
        consultationStatus: isOnline ? 'available' : 'offline',
        isOnline: isOnline,
        consultationModes: { chat: true, audio: true, video: true },
        rates: { perMinute: { audioVideo: 3, audio: 3, video: 3 } },
      },
    };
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
          t('chat.providerOffline'),
          t('chat.providerOfflineMessage', { name }),
          [{ text: t('common.ok') }],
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
        t('chat.callFailed'),
        error?.message || t('chat.callFailedMessage'),
        [{ text: t('common.ok') }],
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

  const handleBlockUser = async () => {
    Alert.alert(
      t('chat.blockUser'),
      t('chat.blockUserConfirm', { name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('chat.block'),
          style: 'destructive',
          onPress: async () => {
            try {
              const token = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
              if (!token) {
                Alert.alert(t('common.error'), t('auth.authenticationRequired'));
                return;
              }

              const { accessToken } = JSON.parse(token);
              const response = await fetch(
                `${API_CONFIG.BASE_URL}/users/block/${providerId}`,
                {
                  method: 'POST',
                  headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    reason: 'Blocked from chat',
                  }),
                },
              );

              const data = await response.json();

              if (data.success) {
                setIsBlocked(true);
                setIsBlockedByMe(true);
                setIsBlockedByThem(false);
                Alert.alert(
                  t('chat.userBlocked'),
                  t('chat.userBlockedMessage', { name }),
                  [
                    {
                      text: t('common.ok'),
                      onPress: () => navigation.goBack(),
                    },
                  ],
                );
              } else {
                Alert.alert(t('common.error'), data.message || t('chat.blockFailed'));
              }
            } catch (error) {
              console.error('Error blocking user:', error);
              Alert.alert(t('common.error'), t('chat.blockFailedRetry'));
            }
          },
        },
      ],
    );
  };

  const handleUnblockUser = async () => {
    Alert.alert(
      t('chat.unblockUser'),
      t('chat.unblockUserConfirm', { name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('chat.unblock'),
          onPress: async () => {
            try {
              const token = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
              if (!token) {
                Alert.alert(t('common.error'), t('auth.authenticationRequired'));
                return;
              }

              const { accessToken } = JSON.parse(token);
              const response = await fetch(
                `${API_CONFIG.BASE_URL}/users/block/${providerId}`,
                {
                  method: 'DELETE',
                  headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                  },
                },
              );

              const data = await response.json();

              if (data.success) {
                setIsBlocked(false);
                setIsBlockedByMe(false);
                setIsBlockedByThem(false);
                Alert.alert(
                  t('chat.userUnblocked'),
                  t('chat.userUnblockedMessage', { name }),
                );
              } else {
                Alert.alert(t('common.error'), data.message || t('chat.unblockFailed'));
              }
            } catch (error) {
              console.error('Error unblocking user:', error);
              Alert.alert(t('common.error'), t('chat.unblockFailedRetry'));
            }
          },
        },
      ],
    );
  };

  const handleReportUser = () => {
    Alert.prompt(
      t('chat.reportUser'),
      t('chat.reportUserReason', { name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.submit'),
          onPress: async (reason) => {
            if (!reason || !reason.trim()) {
              Alert.alert(t('common.error'), t('chat.provideReportReason'));
              return;
            }

            try {
              const token = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
              if (!token) {
                Alert.alert(t('common.error'), t('auth.authenticationRequired'));
                return;
              }

              const { accessToken } = JSON.parse(token);
              const response = await fetch(
                `${API_CONFIG.BASE_URL}/users/report/${providerId}`,
                {
                  method: 'POST',
                  headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    reason: reason.trim(),
                    description: `Reported from chat with ${name}`,
                  }),
                },
              );

              const data = await response.json();

              if (data.success) {
                Alert.alert(
                  t('chat.reportSubmitted'),
                  t('chat.reportSubmittedMessage'),
                );
              } else {
                Alert.alert(t('common.error'), data.message || t('chat.reportFailed'));
              }
            } catch (error) {
              console.error('Error reporting user:', error);
              Alert.alert(t('common.error'), t('chat.reportFailedRetry'));
            }
          },
        },
      ],
      'plain-text',
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#075e54" />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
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
              navigation.navigate('ProviderProfile', getProviderProfileParams());
            }}
          >
            {providerPhoto ? (
              <Image
                source={{ uri: fixImageUrl(providerPhoto) }}
                style={[styles.headerAvatar, styles.headerAvatarImage]}
              />
            ) : (
              <View
                style={[
                  styles.headerAvatar,
                  { backgroundColor: getAvatarColor(name) },
                ]}
              >
                <Text style={styles.headerAvatarText}>{name.charAt(0)}</Text>
              </View>
            )}
            {/* Online/Blocked indicator - positioned absolutely over avatar */}
            <View
              style={[
                styles.onlineIndicator,
                { 
                  backgroundColor: isBlocked 
                    ? '#FF6B6B' // Red for blocked
                    : isOnline 
                      ? '#4CAF50' // Green for online
                      : '#9E9E9E' // Gray for offline
                },
              ]}
            />

            <View style={styles.headerText}>
              <Text style={styles.headerName} numberOfLines={1}>
                {name}
              </Text>
              {isBlocked ? (
                <Text style={[styles.headerStatus, { color: '#FF6B6B' }]}>
                  {t('search.blocked')}
                </Text>
              ) : otherUserTyping ? (
                <Text style={[styles.headerStatus, { color: '#4CAF50' }]}>
                  {t('chat.typing')}
                </Text>
              ) : (
                <Text
                  style={[
                    styles.headerStatus,
                    { color: isOnline ? '#4CAF50' : 'rgba(255, 255, 255, 0.6)' },
                  ]}
                >
                  {isOnline ? t('chat.online') : t('chat.lastSeenRecently')}
                </Text>
              )}
            </View>
          </TouchableOpacity>

          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => handleCallPress('audio')}
              disabled={isBlocked}
            >
              <VectorIcon 
                name="call" 
                size={22} 
                color={isBlocked ? 'rgba(255, 255, 255, 0.3)' : '#FFFFFF'} 
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => handleCallPress('video')}
              disabled={isBlocked}
            >
              <VectorIcon 
                name="videocam" 
                size={22} 
                color={isBlocked ? 'rgba(255, 255, 255, 0.3)' : '#FFFFFF'} 
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => setShowOptionsMenu(true)}
            >
              <VectorIcon name="ellipsis-vertical" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Messages */}
        {loading && initialLoad ? (
          <View style={styles.loadingContainer}>
            <LoadingSpinner text={t('chat.loadingMessages')} />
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
            {otherUserTyping && !isBlocked && (
              <View style={styles.typingIndicator}>
                <Text style={styles.typingText}>{t('chat.userTyping', { name })}</Text>
              </View>
            )}
          </View>
        )}

        {/* Blocked message bar at bottom - replaces input */}
        {isBlocked ? (
          <View style={styles.blockedBar}>
            <View style={styles.blockedBarContent}>
              <VectorIcon name="ban" size={20} color="#FF6B6B" />
              <Text style={styles.blockedBarText}>
                {isBlockedByMe 
                  ? t('chat.youBlockedUserCantSend', { name })
                  : t('chat.userBlockedYouCantSend', { name })
                }
              </Text>
            </View>
            {/* Only show unblock button if I blocked them */}
            {isBlockedByMe && (
              <TouchableOpacity
                style={styles.unblockButton}
                onPress={handleUnblockUser}
              >
                <Text style={styles.unblockButtonText}>{t('chat.unblock')}</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <ChatInput onSendMessage={handleSendMessage} onTyping={handleTyping} onSendFile={handleSendFile} uploadingFile={uploadingFile} />
        )}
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

      {/* Options Bottom Sheet */}
      <Modal
        visible={showOptionsMenu}
        transparent
        animationType="slide"
        onRequestClose={() => setShowOptionsMenu(false)}
      >
        <TouchableOpacity
          style={styles.optionsOverlay}
          activeOpacity={1}
          onPress={() => setShowOptionsMenu(false)}
        >
          <View style={styles.optionsSheet}>
            <View style={styles.optionsHandle} />
            <Text style={styles.optionsTitle}>{name}</Text>

            {!isGuest && !providerId?.startsWith('guest_') && (
              <TouchableOpacity
                style={styles.optionsItem}
                onPress={() => {
                  setShowOptionsMenu(false);
                  navigation.navigate('ProviderProfile', getProviderProfileParams());
                }}
              >
                <VectorIcon name="person" size={20} color="#075e54" />
                <Text style={styles.optionsItemText}>{t('chat.viewProfile')}</Text>
              </TouchableOpacity>
            )}

            {isBlockedByMe ? (
              <TouchableOpacity
                style={styles.optionsItem}
                onPress={() => { setShowOptionsMenu(false); handleUnblockUser(); }}
              >
                <VectorIcon name="checkmark-circle" size={20} color="#4CAF50" />
                <Text style={[styles.optionsItemText, { color: '#4CAF50' }]}>{t('chat.unblock')}</Text>
              </TouchableOpacity>
            ) : !isBlockedByThem && (
              <TouchableOpacity
                style={styles.optionsItem}
                onPress={() => { setShowOptionsMenu(false); handleBlockUser(); }}
              >
                <VectorIcon name="ban" size={20} color="#FF6B6B" />
                <Text style={[styles.optionsItemText, { color: '#FF6B6B' }]}>{t('chat.blockUser')}</Text>
              </TouchableOpacity>
            )}

            {!isBlockedByThem && (
              <TouchableOpacity
                style={styles.optionsItem}
                onPress={() => { setShowOptionsMenu(false); handleReportUser(); }}
              >
                <VectorIcon name="flag" size={20} color="#FF9800" />
                <Text style={[styles.optionsItemText, { color: '#FF9800' }]}>{t('chat.report')}</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.optionsItem, styles.optionsCancelItem]}
              onPress={() => setShowOptionsMenu(false)}
            >
              <Text style={styles.optionsCancelText}>{t('common.cancel')}</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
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
  headerAvatarImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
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
  blockedBar: {
    backgroundColor: '#FFF5F5',
    borderTopWidth: 1,
    borderTopColor: '#FFE0E0',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  blockedBarContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  blockedBarText: {
    fontSize: 14,
    color: '#666666',
    marginLeft: 8,
    flex: 1,
  },
  unblockButton: {
    backgroundColor: '#075e54',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
  },
  unblockButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },

  // Options bottom sheet
  optionsOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  optionsSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingBottom: 24,
    paddingTop: 10,
  },
  optionsHandle: {
    width: 36, height: 4,
    backgroundColor: '#ddd',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  optionsTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111',
    paddingHorizontal: 20,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    marginBottom: 4,
  },
  optionsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 14,
  },
  optionsItemText: {
    fontSize: 15,
    color: '#111',
    fontWeight: '500',
  },
  optionsCancelItem: {
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    marginTop: 4,
    justifyContent: 'center',
  },
  optionsCancelText: {
    fontSize: 15,
    color: '#888',
    fontWeight: '600',
    textAlign: 'center',
    flex: 1,
  },
});

export default ChatRoomScreen;
