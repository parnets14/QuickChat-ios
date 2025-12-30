import { createAsyncThunk } from '@reduxjs/toolkit';
import { apiService, handleApiError } from '../../services/api';

// Get chat history with a provider (from consultation messages)
export const getChatHistory = createAsyncThunk(
  'chat/getChatHistory',
  async ({ providerId, consultationId }, { rejectWithValue }) => {
    try {
      console.log('💬 Getting chat history for provider:', providerId, 'consultation:', consultationId);
      
      if (consultationId) {
        // Get messages from specific consultation
        try {
          const response = await apiService.getConsultation(consultationId);
          if (response.data && (response.data.success || response.data.consultation || response.data.data)) {
            const consultation = response.data.consultation || response.data.data || response.data;
            if (consultation.messages) {
              const messages = consultation.messages.map(msg => ({
                _id: msg._id || `${msg.timestamp}_${Math.random()}`,
                message: msg.message,
                sender: {
                  _id: msg.sender,
                  name: msg.sender === providerId ? (consultation.provider?.fullName || consultation.provider?.name || 'Provider') : 'You'
                },
                timestamp: msg.timestamp,
                status: 'delivered'
              }));
              
              return {
                providerId,
                consultationId,
                messages,
                chatId: consultationId
              };
            }
          }
        } catch (error) {
          console.log('No consultation found or no messages yet');
        }
      }
      
      // If no consultation or no messages, try to find recent consultations with this provider
      try {
        const response = await apiService.getConsultations({ 
          page: 1, 
          limit: 50 
        });
        
        if (response.data.success || response.data.consultations || response.data.data) {
          const consultations = response.data.consultations || response.data.data || [];
          const providerConsultations = consultations.filter(c => 
            c.provider._id === providerId || c.provider.id === providerId
          );
          
          if (providerConsultations.length > 0) {
            // Get messages from the most recent consultation
            const recentConsultation = providerConsultations[0];
            const messages = (recentConsultation.messages || []).map(msg => ({
              _id: msg._id || `${msg.timestamp}_${Math.random()}`,
              message: msg.message,
              sender: {
                _id: msg.sender,
                name: msg.sender === providerId ? (recentConsultation.provider?.fullName || recentConsultation.provider?.name || 'Provider') : 'You'
              },
              timestamp: msg.timestamp,
              status: 'delivered'
            }));
            
            return {
              providerId,
              consultationId: recentConsultation._id,
              messages,
              chatId: recentConsultation._id
            };
          }
        }
      } catch (error) {
        console.log('No consultations found with this provider');
      }
      
      // No existing chat history found - start fresh
      console.log('📝 No chat history found, starting fresh conversation');
      return {
        providerId,
        consultationId: null,
        messages: [],
        chatId: null
      };
      
    } catch (error) {
      console.error('❌ Chat history error:', error);
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  }
);

// Send a message (through consultation system)
export const sendMessage = createAsyncThunk(
  'chat/sendMessage',
  async ({ providerId, message, consultationId }, { rejectWithValue }) => {
    try {
      console.log('📤 Sending message:', { providerId, message, consultationId });
      
      if (!consultationId) {
        // Need to create a new consultation for chat
        console.log('📝 No consultation ID provided - chat messages need consultation context');
        return rejectWithValue('Chat requires an active consultation. Please start a consultation first.');
      }
      
      // Send message through consultation system (this will be handled by socket)
      const messageData = {
        consultationId,
        message,
        type: 'text',
        timestamp: new Date().toISOString()
      };
      
      // For now, return optimistic response since socket will handle the real-time part
      const mockResponse = {
        message: {
          _id: `msg_${Date.now()}`,
          message: message,
          sender: {
            _id: 'currentUser',
            name: 'You'
          },
          timestamp: new Date().toISOString(),
          status: 'sent'
        },
        chatId: consultationId
      };
      
      return mockResponse;
      
    } catch (error) {
      console.error('❌ Send message error:', error);
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  }
);

// Get conversations list (from user's consultations)
export const getConversations = createAsyncThunk(
  'chat/getConversations',
  async (_, { rejectWithValue }) => {
    try {
      console.log('💬 Getting conversations list...');
      
      // Get user's consultations and convert them to conversations
      const response = await apiService.getConsultations({ 
        page: 1, 
        limit: 50 
      });
      
        if (response.data.success || response.data.consultations || response.data.data) {
          const consultations = response.data.consultations || response.data.data || [];
          
          // Convert consultations to conversation format
          const conversations = consultations
            .filter(consultation => consultation.messages && consultation.messages.length > 0)
            .map(consultation => {
              const lastMessage = consultation.messages[consultation.messages.length - 1];
              const provider = consultation.provider;
              
              return {
                _id: consultation._id,
                consultationId: consultation._id,
                otherUser: {
                  _id: provider._id || provider.id,
                  name: provider.fullName || provider.name || 'Provider',
                  isOnline: provider.isOnline !== false // Default to true unless explicitly false
                },
                lastMessage: {
                  message: lastMessage.message,
                  timestamp: lastMessage.timestamp
                },
                unreadCount: 0, // TODO: Calculate based on message status
                consultationType: consultation.consultationType || 'chat'
              };
            })
            .sort((a, b) => new Date(b.lastMessage.timestamp) - new Date(a.lastMessage.timestamp));
          
          console.log('✅ Found conversations:', conversations.length);
          return conversations;
        }
      
      console.log('📝 No consultations found, returning empty conversations');
      return [];
      
    } catch (error) {
      console.error('❌ Conversations error:', error);
      
      // If no consultations found, return empty array instead of error
      if (error.response?.status === 404) {
        console.log('No consultations found, returning empty conversations');
        return [];
      }
      
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  }
);

// Mark messages as read (through consultation system)
export const markMessagesAsRead = createAsyncThunk(
  'chat/markMessagesAsRead',
  async ({ consultationId, messageIds }, { rejectWithValue }) => {
    try {
      console.log('✅ Marking messages as read:', { consultationId, messageIds });
      
      // For now, just return success since the backend doesn't have read receipts implemented
      // This would be implemented when the backend adds message status tracking
      
      return { consultationId, messageIds };
    } catch (error) {
      console.error('❌ Mark as read error:', error);
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  }
);