import { createAsyncThunk } from '@reduxjs/toolkit';
import { apiService, handleApiError } from '../../services/api';

// Get chat history with a provider (from new chat system)
export const getChatHistory = createAsyncThunk(
  'chat/getChatHistory',
  async ({ providerId, consultationId }, { rejectWithValue }) => {
    try {
      console.log(
        '💬 Getting chat history for provider:',
        providerId,
        'chatId:',
        consultationId,
      );

      // Use the new chat history API
      const response = await apiService.getChatHistory(providerId);

      console.log('📨 Chat history API response:', response.data);

      if (response.data.success && response.data.data?.messages) {
        const messages = response.data.data.messages.map(msg => ({
          _id: msg._id,
          message: msg.message,
          messageType: msg.messageType || 'text',
          attachments: msg.attachments || [],
          sender: {
            _id: msg.sender._id || msg.sender,
            name: msg.senderName || msg.sender?.name || 'Unknown',
            avatar: msg.senderAvatar || msg.sender?.avatar,
          },
          senderName: msg.senderName,
          senderAvatar: msg.senderAvatar,
          timestamp: msg.timestamp,
          status: msg.status || 'delivered',
        }));

        console.log(
          `✅ Loaded ${messages.length} messages from new chat system`,
        );

        return {
          providerId,
          consultationId: consultationId || response.data.data.chat?._id,
          messages,
          chatId: consultationId || response.data.data.chat?._id,
        };
      } else {
        console.log('📝 No chat history found, starting fresh conversation');
        return {
          providerId,
          consultationId,
          messages: [],
          chatId: consultationId,
        };
      }
    } catch (error) {
      console.error('❌ Chat history error:', error);

      // If no chat found, return empty instead of error
      if (error.response?.status === 404) {
        console.log('No chat found, starting fresh conversation');
        return {
          providerId,
          consultationId,
          messages: [],
          chatId: consultationId,
        };
      }

      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
);

// Send a message (through new chat system)
export const sendMessage = createAsyncThunk(
  'chat/sendMessage',
  async ({ providerId, message, consultationId }, { rejectWithValue }) => {
    try {
      console.log('📤 Sending message:', {
        providerId,
        message,
        consultationId,
      });

      // Use the new chat send message API
      const response = await apiService.sendChatMessage({
        providerId,
        message,
        type: 'text',
      });

      console.log('✅ Message sent via new chat system:', response.data);

      if (response.data.success && response.data.data?.chatMessage) {
        const sentMessage = response.data.data.chatMessage;

        return {
          message: {
            _id: sentMessage._id,
            message: sentMessage.message,
            sender: sentMessage.sender,
            senderName: sentMessage.senderName,
            senderAvatar: sentMessage.senderAvatar,
            timestamp: sentMessage.timestamp,
            status: sentMessage.status || 'sent',
          },
          chatId: response.data.data.chatId,
        };
      } else {
        throw new Error('Failed to send message');
      }
    } catch (error) {
      console.error('❌ Send message error:', error);
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
);

// Get conversations list (from new chat system)
export const getConversations = createAsyncThunk(
  'chat/getConversations',
  async (_, { rejectWithValue, getState }) => {
    try {
      console.log('💬 Getting conversations list from new chat system...');

      // Get current user ID from auth state
      const state = getState();
      const currentUser = state.auth?.user;
      const currentUserId = (currentUser?._id || currentUser?.id)?.toString();

      console.log('👤 Current user ID:', currentUserId);

      // Get user's chat list from new chat system
      const response = await apiService.getConversations();

      console.log('📋 Chat list API response:', response.data);

      if (response.data.success && response.data.data?.chats) {
        const chats = response.data.data.chats;

        // Convert chat list to conversation format expected by the UI
        const conversations = chats.map(chat => {
          console.log('🔍 Processing chat:', {
            chatId: chat.chatId,
            otherUser: chat.otherUser?.name,
            lastMessage: chat.lastMessage,
            lastMessageTime: chat.lastMessageTime,
          });

          return {
            _id: chat.chatId,
            consultationId: chat.chatId, // Use chatId as consultationId for compatibility
            otherUser: {
              _id: chat.otherUser.id,
              name: chat.otherUser.name,
              profilePhoto: chat.otherUser.avatar,
              avatar: chat.otherUser.avatar,
              isOnline: false, // FIXED: Default to offline, will be updated via socket
              isGuest: chat.otherUser.isGuest || false,
            },
            lastMessage: {
              message: chat.lastMessage || '',
              timestamp: chat.lastMessageTime || new Date(),
              senderId: null, // Will be populated from message history
              isRead: !chat.hasUnreadMessages, // Set based on backend data
            },
            unreadCount: chat.unreadCount || 0, // Use actual unread count from backend
            hasUnreadMessages: chat.hasUnreadMessages || false, // Use actual data from backend
            hasNotification: chat.hasUnreadMessages || false,
            consultationType: 'chat',
          };
        });

        console.log('✅ Processed conversations:', conversations.length);
        return conversations.sort(
          (a, b) =>
            new Date(b.lastMessage.timestamp) -
            new Date(a.lastMessage.timestamp),
        );
      } else {
        console.log('⚠️ No chats found or invalid response format');
        return [];
      }
    } catch (error) {
      console.error('❌ Error getting conversations:', error);

      // If no chats found, return empty array instead of error
      if (error.response?.status === 404) {
        console.log('No chats found, returning empty conversations');
        return [];
      }

      return rejectWithValue(
        error.response?.data?.message || 'Failed to get conversations',
      );
    }
  },
);

// Mark messages as read (through new chat system)
export const markMessagesAsRead = createAsyncThunk(
  'chat/markMessagesAsRead',
  async ({ consultationId, messageIds }, { rejectWithValue, getState }) => {
    try {
      console.log('✅ Marking messages as read via new chat API:', {
        consultationId,
        messageIds,
      });

      // Use the new chat API to mark messages as read
      const response = await apiService.markMessagesAsRead({
        consultationId,
        messageIds,
      });

      console.log('📖 Messages marked as read via API:', response.data);

      if (response.data.success) {
        return {
          consultationId,
          messageIds,
          modifiedCount: response.data.data?.modifiedCount || 0,
        };
      } else {
        throw new Error(
          response.data.message || 'Failed to mark messages as read',
        );
      }
    } catch (error) {
      console.error('❌ Mark as read error:', error);

      // Don't treat mark-as-read failures as critical errors
      // This is a non-essential operation that shouldn't break the chat flow
      if (error.response?.status === 404) {
        console.log('⚠️ Mark as read API not found - treating as non-critical');
        // Return a successful result to prevent UI errors
        return {
          consultationId,
          messageIds,
          modifiedCount: 0,
          warning: 'Mark as read API not available',
        };
      }

      // For other errors, also treat as non-critical but log them
      console.log(
        '⚠️ Mark as read failed - treating as non-critical:',
        error.message,
      );
      return {
        consultationId,
        messageIds,
        modifiedCount: 0,
        warning: error.message,
      };
    }
  },
);
