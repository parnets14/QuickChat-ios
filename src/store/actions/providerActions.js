import { createAsyncThunk } from '@reduxjs/toolkit';
import { apiService, handleApiError } from '../../services/api';

// Search providers
export const searchProviders = createAsyncThunk(
  'provider/searchProviders',
  async (searchParams, { rejectWithValue }) => {
    try {
      console.log('🔍 API: Searching providers with params:', searchParams);
      const response = await apiService.searchProviders(searchParams);
      console.log('🔍 API: Search response:', response.data);
      
      return {
        providers: response.data.data || response.data.providers || [],
        pagination: response.data.pagination || { page: 1, limit: 20, total: 0, hasMore: false },
        searchParams,
      };
    } catch (error) {
      console.error('🔍 API: Search error:', error);
      const errorMessage = handleApiError(error);
      
      // Return mock data for development if API fails
      console.log('🔍 Returning mock data for development');
      return {
        providers: [
          {
            _id: 'mock-1',
            fullName: 'Dr. Priya Sharma',
            profession: 'Psychologist',
            bio: 'Experienced psychologist specializing in anxiety, depression, and relationship counseling.',
            skills: ['Counseling', 'Therapy', 'Mental Health'],
            languagesKnown: ['English', 'Hindi', 'Marathi'],
            rating: { average: 4.8, count: 127 },
            totalReviews: 127,
            consultationStatus: 'available',
            consultationModes: { chat: true, audio: true, video: true },
            rates: { 
              chat: 25, 
              audio: 50, 
              video: 50,
              perMinute: { audio: 50, video: 50, audioVideo: 50 }
            },
            place: { city: 'Mumbai', state: 'Maharashtra' },
            isVerified: true,
          },
          {
            _id: 'mock-2',
            fullName: 'Raj Kumar',
            profession: 'Software Developer',
            bio: 'Full-stack developer with 8+ years of experience. I help aspiring developers learn coding.',
            skills: ['React', 'Node.js', 'Python'],
            languagesKnown: ['English', 'Hindi', 'Tamil'],
            rating: { average: 4.9, count: 89 },
            totalReviews: 89,
            consultationStatus: 'available',
            consultationModes: { chat: true, audio: true, video: true },
            rates: { 
              chat: 20, 
              audio: 40, 
              video: 40,
              perMinute: { audio: 40, video: 40, audioVideo: 40 }
            },
            place: { city: 'Bengaluru', state: 'Karnataka' },
            isVerified: true,
          },
          {
            _id: 'mock-3',
            fullName: 'Dr. Anita Desai',
            profession: 'Career Coach',
            bio: 'Helping professionals navigate career transitions and achieve their goals.',
            skills: ['Career Guidance', 'Interview Prep', 'Resume Building'],
            languagesKnown: ['English', 'Hindi', 'Gujarati'],
            rating: { average: 4.7, count: 156 },
            totalReviews: 156,
            consultationStatus: 'available',
            consultationModes: { chat: true, audio: true, video: true },
            rates: { 
              chat: 30, 
              audio: 60, 
              video: 60,
              perMinute: { audio: 60, video: 60, audioVideo: 60 }
            },
            place: { city: 'Ahmedabad', state: 'Gujarat' },
            isVerified: true,
          },
        ],
        pagination: { page: 1, limit: 20, total: 3, hasMore: false },
        searchParams,
      };
    }
  }
);

// Get provider profile
export const getProviderProfile = createAsyncThunk(
  'provider/getProviderProfile',
  async (providerId, { rejectWithValue }) => {
    try {
      const response = await apiService.getProviderProfile(providerId);
      return response.data.provider;
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  }
);

// Get provider ratings
export const getProviderRatings = createAsyncThunk(
  'provider/getProviderRatings',
  async ({ providerId, page = 1, limit = 10 }, { rejectWithValue }) => {
    try {
      const response = await apiService.getProviderRatings(providerId, { page, limit });
      return {
        ratings: response.data.ratings,
        pagination: response.data.pagination,
        averageRating: response.data.averageRating,
        totalReviews: response.data.totalReviews,
      };
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  }
);

// Get categories
export const getCategories = createAsyncThunk(
  'provider/getCategories',
  async (_, { rejectWithValue }) => {
    try {
      const response = await apiService.getCategories();
      return response.data.categories;
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  }
);