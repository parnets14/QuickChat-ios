import { createAsyncThunk } from '@reduxjs/toolkit';
import { apiService, handleApiError } from '../../services/api';

// Create consultation
export const createConsultation = createAsyncThunk(
  'consultation/createConsultation',
  async (
    { providerId, type, paymentCompleted = false },
    { rejectWithValue },
  ) => {
    try {
      const response = await apiService.createConsultation({
        providerId,
        type,
        paymentCompleted,
      });
      return response.data.data;
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
);

// Get consultations
export const getConsultations = createAsyncThunk(
  'consultation/getConsultations',
  async (
    { page = 1, limit = 20, status = null, role = null },
    { rejectWithValue },
  ) => {
    try {
      console.log('Fetching consultations with params:', {
        page,
        limit,
        status,
        role,
      });

      const params = { page, limit };
      if (status) params.status = status;
      if (role) params.role = role;

      const response = await apiService.getConsultations(params);
      console.log('Consultations API response:', response.data);

      return {
        consultations: response.data.consultations || response.data.data || [],
        pagination: response.data.pagination || {
          page: 1,
          limit: 20,
          total: 0,
          hasMore: false,
        },
      };
    } catch (error) {
      console.error('Error fetching consultations:', error);
      const errorMessage = handleApiError(error);

      // For development, return mock data if API fails
      console.log('Returning mock consultation data for development');
      return {
        consultations: [
          {
            _id: 'mock1',
            type: 'chat',
            status: 'pending',
            createdAt: new Date().toISOString(),
            totalAmount: 100,
            user: {
              _id: 'user1',
              fullName: 'John Doe',
            },
            provider: {
              _id: 'provider1',
              fullName: 'Dr. Smith',
            },
          },
          {
            _id: 'mock2',
            type: 'video',
            status: 'completed',
            createdAt: new Date(Date.now() - 86400000).toISOString(), // Yesterday
            totalAmount: 200,
            duration: 1800, // 30 minutes
            user: {
              _id: 'user2',
              fullName: 'Jane Smith',
            },
            provider: {
              _id: 'provider1',
              fullName: 'Dr. Smith',
            },
          },
          {
            _id: 'mock3',
            type: 'audio',
            status: 'ongoing',
            createdAt: new Date().toISOString(),
            totalAmount: 150,
            user: {
              _id: 'user3',
              fullName: 'Mike Johnson',
            },
            provider: {
              _id: 'provider1',
              fullName: 'Dr. Smith',
            },
          },
        ],
        pagination: { page: 1, limit: 20, total: 3, hasMore: false },
      };
    }
  },
);

// Get consultation details
export const getConsultation = createAsyncThunk(
  'consultation/getConsultation',
  async (consultationId, { rejectWithValue }) => {
    try {
      const response = await apiService.getConsultation(consultationId);
      return response.data.data;
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
);

// Start consultation
export const startConsultation = createAsyncThunk(
  'consultation/startConsultation',
  async (consultationId, { rejectWithValue }) => {
    try {
      const response = await apiService.startConsultation(consultationId);
      return response.data.data;
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
);

// End consultation
export const endConsultation = createAsyncThunk(
  'consultation/endConsultation',
  async (consultationId, { rejectWithValue }) => {
    try {
      const response = await apiService.endConsultation(consultationId);
      return response.data.data;
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
);

// Cancel consultation
export const cancelConsultation = createAsyncThunk(
  'consultation/cancelConsultation',
  async (consultationId, { rejectWithValue }) => {
    try {
      const response = await apiService.cancelConsultation(consultationId);
      return response.data.data;
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
);

// Submit rating
export const submitRating = createAsyncThunk(
  'consultation/submitRating',
  async ({ consultationId, rating }, { rejectWithValue }) => {
    try {
      const response = await apiService.submitRating(consultationId, rating);
      return {
        consultationId,
        rating: response.data.rating,
      };
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
);

// Check affordability
export const checkAffordability = createAsyncThunk(
  'consultation/checkAffordability',
  async ({ providerId, consultationType }, { rejectWithValue }) => {
    try {
      const response = await apiService.checkAffordability({
        providerId,
        consultationType,
      });
      return response.data;
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
);

// Send message
export const sendMessage = createAsyncThunk(
  'consultation/sendMessage',
  async ({ consultationId, text, type = 'text' }, { rejectWithValue }) => {
    try {
      const response = await apiService.sendConsultationMessage({
        consultationId,
        text,
        type,
      });
      return response.data.message;
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
);

// Get consultation messages
export const getConsultationMessages = createAsyncThunk(
  'consultation/getConsultationMessages',
  async ({ consultationId, page = 1, limit = 50 }, { rejectWithValue }) => {
    try {
      const response = await apiService.getConsultationMessages(
        consultationId,
        {
          page,
          limit,
        },
      );
      return {
        messages: response.data.messages,
        pagination: response.data.pagination,
      };
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
);

// Accept call
export const acceptCall = createAsyncThunk(
  'consultation/acceptCall',
  async ({ consultationId, callType }, { rejectWithValue }) => {
    try {
      const response = await apiService.acceptCall({
        consultationId,
        callType,
      });
      return response.data;
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
);

// Decline call
export const declineCall = createAsyncThunk(
  'consultation/declineCall',
  async ({ consultationId, reason }, { rejectWithValue }) => {
    try {
      const response = await apiService.declineCall({
        consultationId,
        reason,
      });
      return response.data;
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
);

// Start billing
export const startBilling = createAsyncThunk(
  'consultation/startBilling',
  async ({ consultationId, callType }, { rejectWithValue }) => {
    try {
      const response = await apiService.startBilling({
        consultationId,
        callType,
      });
      return response.data;
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
);

// End billing
export const endBilling = createAsyncThunk(
  'consultation/endBilling',
  async ({ consultationId }, { rejectWithValue }) => {
    try {
      const response = await apiService.endBilling({
        consultationId,
      });
      return response.data;
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
);
