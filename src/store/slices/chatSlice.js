import { createSlice } from '@reduxjs/toolkit';
import {
  getChatHistory,
  sendMessage,
  getConversations,
  markMessagesAsRead,
} from '../actions/chatActions';

const initialState = {
  conversations: [],
  currentChat: {
    providerId: null,
    chatId: null,
    messages: [],
    isTyping: false,
    otherUserTyping: false,
  },
  loading: false,
  conversationsLoading: false, // Separate loading for conversations
  error: null,
  socket: null,
};

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setSocket: (state, action) => {
      state.socket = action.payload;
    },
    clearSocket: state => {
      state.socket = null;
    },
    setCurrentChat: (state, action) => {
      state.currentChat.providerId = action.payload.providerId;
      state.currentChat.chatId = action.payload.chatId;
      state.currentChat.messages = [];
    },
    clearCurrentChat: state => {
      state.currentChat = {
        providerId: null,
        chatId: null,
        messages: [],
        isTyping: false,
        otherUserTyping: false,
      };
    },
    addMessage: (state, action) => {
      const message = action.payload;
      // Check if message already exists to prevent duplicates
      const exists = state.currentChat.messages.some(
        msg => msg._id === message._id,
      );
      if (!exists) {
        // Create new array to ensure React detects the change
        state.currentChat.messages = [...state.currentChat.messages, message];
        console.log(
          '✅ Message added to state:',
          message._id,
          'Total messages:',
          state.currentChat.messages.length,
        );
      } else {
        console.log('⚠️ Message already exists, skipping:', message._id);
      }
    },
    updateMessage: (state, action) => {
      const { messageId, updates } = action.payload;
      const messageIndex = state.currentChat.messages.findIndex(
        msg => msg._id === messageId,
      );
      if (messageIndex !== -1) {
        state.currentChat.messages[messageIndex] = {
          ...state.currentChat.messages[messageIndex],
          ...updates,
        };
      }
    },
    setTyping: (state, action) => {
      state.currentChat.isTyping = action.payload;
    },
    setOtherUserTyping: (state, action) => {
      state.currentChat.otherUserTyping = action.payload;
    },
    updateMessageStatus: (state, action) => {
      const { messageId, status } = action.payload;
      const message = state.currentChat.messages.find(
        msg => msg._id === messageId,
      );
      if (message) {
        message.status = status;
      }
    },
    setError: (state, action) => {
      state.error = action.payload;
    },
    clearError: state => {
      state.error = null;
    },
    updateConversationOnlineStatus: (state, action) => {
      const { userId, isOnline } = action.payload;
      const conversation = state.conversations.find(
        conv => conv.otherUser?._id === userId || conv.otherUser?.id === userId
      );
      if (conversation) {
        conversation.otherUser.isOnline = isOnline;
        console.log(`✅ Updated conversation online status for ${userId}: ${isOnline}`);
      }
    },
  },
  extraReducers: builder => {
    // Get conversations - use separate loading state to avoid blocking chat UI
    builder
      .addCase(getConversations.pending, state => {
        // Only show loading on initial load (when conversations array is empty)
        if (state.conversations.length === 0) {
          state.conversationsLoading = true;
        }
        state.error = null;
      })
      .addCase(getConversations.fulfilled, (state, action) => {
        state.conversationsLoading = false;
        state.conversations = action.payload;
      })
      .addCase(getConversations.rejected, (state, action) => {
        state.conversationsLoading = false;
        state.error = action.payload;
      });

    // Get chat history - only show loading on initial load
    builder
      .addCase(getChatHistory.pending, state => {
        // Only show loading if no messages exist yet (initial load)
        if (state.currentChat.messages.length === 0) {
          state.loading = true;
        }
        state.error = null;
      })
      .addCase(getChatHistory.fulfilled, (state, action) => {
        state.loading = false;
        state.currentChat.messages = action.payload.messages;
        state.currentChat.chatId = action.payload.chatId;
        state.currentChat.providerId = action.payload.providerId;
      })
      .addCase(getChatHistory.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

    // Send message
    builder
      .addCase(sendMessage.pending, state => {
        state.error = null;
      })
      .addCase(sendMessage.fulfilled, (state, action) => {
        // Update the temporary message with the real message data
        if (action.payload.message) {
          const tempMessage = state.currentChat.messages.find(
            msg =>
              msg.status === 'sending' &&
              msg.message === action.payload.message.message,
          );
          if (tempMessage) {
            Object.assign(tempMessage, {
              ...action.payload.message,
              status: 'sent',
            });
          }
        }
        // Update chat ID if it was created
        if (action.payload.chatId) {
          state.currentChat.chatId = action.payload.chatId;
        }
      })
      .addCase(sendMessage.rejected, (state, action) => {
        state.error = action.payload;
        // Mark failed messages
        state.currentChat.messages.forEach(msg => {
          if (msg.status === 'sending') {
            msg.status = 'failed';
          }
        });
      });

    // Mark messages as read
    builder.addCase(markMessagesAsRead.fulfilled, (state, action) => {
      const { messageIds } = action.payload;
      state.currentChat.messages.forEach(msg => {
        if (messageIds.includes(msg._id)) {
          msg.status = 'read';
        }
      });
    });
  },
});

export const {
  setSocket,
  clearSocket,
  setCurrentChat,
  clearCurrentChat,
  addMessage,
  updateMessage,
  setTyping,
  setOtherUserTyping,
  updateMessageStatus,
  setError,
  clearError,
  updateConversationOnlineStatus,
} = chatSlice.actions;

// Selectors
export const selectChat = state => state.chat;
export const selectConversations = state => state.chat.conversations;
export const selectCurrentChat = state => state.chat.currentChat;
export const selectChatMessages = state => state.chat.currentChat.messages;
export const selectChatLoading = state => state.chat.loading;
export const selectChatError = state => state.chat.error;
export const selectSocket = state => state.chat.socket;

export default chatSlice.reducer;
