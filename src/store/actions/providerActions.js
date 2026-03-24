import { createAsyncThunk } from '@reduxjs/toolkit';
import { apiService, handleApiError } from '../../services/api';

// Search providers
export const searchProviders = createAsyncThunk(
  'provider/searchProviders',
  async (searchParams, { rejectWithValue }) => {
    // TEMPORARY: Force mock data for testing pagination
    const FORCE_MOCK_DATA = false;

    if (!FORCE_MOCK_DATA) {
      try {
        const response = await apiService.searchProviders(searchParams);

        // Calculate hasMore from backend pagination data
        const pagination = response.data.pagination || {};
        const hasMore = pagination.page < pagination.pages;

        return {
          providers: response.data.data || response.data.providers || [],
          pagination: {
            page: pagination.page || 1,
            limit: pagination.limit || 20,
            total: pagination.total || 0,
            hasMore: hasMore, // Calculate hasMore from pages
          },
          searchParams,
        };
      } catch (error) {
        console.error('🔍 API: Search error:', error);
        // Fall through to mock data
      }
    }

    // Return mock data for development if API fails OR if forced
    // Create more mock providers for pagination testing
    const mockProviders = [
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
          perMinute: { audio: 50, video: 50, audioVideo: 50 },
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
          perMinute: { audio: 40, video: 40, audioVideo: 40 },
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
          perMinute: { audio: 60, video: 60, audioVideo: 60 },
        },
        place: { city: 'Ahmedabad', state: 'Gujarat' },
        isVerified: true,
      },
      {
        _id: 'mock-4',
        fullName: 'Dr. Vikram Singh',
        profession: 'Financial Advisor',
        bio: 'Expert in investment planning, tax optimization, and wealth management.',
        skills: ['Investment Planning', 'Tax Advisory', 'Wealth Management'],
        languagesKnown: ['English', 'Hindi', 'Punjabi'],
        rating: { average: 4.6, count: 203 },
        totalReviews: 203,
        consultationStatus: 'available',
        consultationModes: { chat: true, audio: true, video: true },
        rates: {
          chat: 35,
          audio: 70,
          video: 70,
          perMinute: { audio: 70, video: 70, audioVideo: 70 },
        },
        place: { city: 'Delhi', state: 'Delhi' },
        isVerified: true,
      },
      {
        _id: 'mock-5',
        fullName: 'Meera Patel',
        profession: 'Fitness Trainer',
        bio: 'Certified fitness trainer specializing in weight loss and strength training.',
        skills: ['Weight Loss', 'Strength Training', 'Nutrition'],
        languagesKnown: ['English', 'Hindi', 'Gujarati'],
        rating: { average: 4.5, count: 98 },
        totalReviews: 98,
        consultationStatus: 'available',
        consultationModes: { chat: true, audio: true, video: true },
        rates: {
          chat: 15,
          audio: 30,
          video: 30,
          perMinute: { audio: 30, video: 30, audioVideo: 30 },
        },
        place: { city: 'Pune', state: 'Maharashtra' },
        isVerified: true,
      },
      {
        _id: 'mock-6',
        fullName: 'Dr. Arjun Reddy',
        profession: 'Legal Advisor',
        bio: 'Experienced lawyer specializing in corporate law and legal compliance.',
        skills: ['Corporate Law', 'Legal Compliance', 'Contract Review'],
        languagesKnown: ['English', 'Hindi', 'Telugu'],
        rating: { average: 4.8, count: 145 },
        totalReviews: 145,
        consultationStatus: 'available',
        consultationModes: { chat: true, audio: true, video: true },
        rates: {
          chat: 40,
          audio: 80,
          video: 80,
          perMinute: { audio: 80, video: 80, audioVideo: 80 },
        },
        place: { city: 'Hyderabad', state: 'Telangana' },
        isVerified: true,
      },
      {
        _id: 'mock-7',
        fullName: 'Sanya Kapoor',
        profession: 'UI/UX Designer',
        bio: 'Creative designer with expertise in user experience and interface design.',
        skills: ['UI Design', 'UX Research', 'Prototyping'],
        languagesKnown: ['English', 'Hindi'],
        rating: { average: 4.7, count: 76 },
        totalReviews: 76,
        consultationStatus: 'available',
        consultationModes: { chat: true, audio: true, video: true },
        rates: {
          chat: 25,
          audio: 50,
          video: 50,
          perMinute: { audio: 50, video: 50, audioVideo: 50 },
        },
        place: { city: 'Gurgaon', state: 'Haryana' },
        isVerified: true,
      },
      {
        _id: 'mock-8',
        fullName: 'Dr. Kavita Joshi',
        profession: 'Nutritionist',
        bio: 'Certified nutritionist helping people achieve their health goals through proper diet.',
        skills: ['Diet Planning', 'Weight Management', 'Health Coaching'],
        languagesKnown: ['English', 'Hindi', 'Marathi'],
        rating: { average: 4.6, count: 112 },
        totalReviews: 112,
        consultationStatus: 'available',
        consultationModes: { chat: true, audio: true, video: true },
        rates: {
          chat: 20,
          audio: 40,
          video: 40,
          perMinute: { audio: 40, video: 40, audioVideo: 40 },
        },
        place: { city: 'Nashik', state: 'Maharashtra' },
        isVerified: true,
      },
      {
        _id: 'mock-9',
        fullName: 'Rohit Sharma',
        profession: 'Digital Marketing Expert',
        bio: 'Digital marketing specialist with expertise in SEO, social media, and online advertising.',
        skills: ['SEO', 'Social Media Marketing', 'Google Ads'],
        languagesKnown: ['English', 'Hindi'],
        rating: { average: 4.5, count: 89 },
        totalReviews: 89,
        consultationStatus: 'available',
        consultationModes: { chat: true, audio: true, video: true },
        rates: {
          chat: 30,
          audio: 60,
          video: 60,
          perMinute: { audio: 60, video: 60, audioVideo: 60 },
        },
        place: { city: 'Noida', state: 'Uttar Pradesh' },
        isVerified: true,
      },
      {
        _id: 'mock-10',
        fullName: 'Dr. Deepika Rao',
        profession: 'Relationship Counselor',
        bio: 'Experienced counselor specializing in relationship therapy and family counseling.',
        skills: [
          'Relationship Therapy',
          'Family Counseling',
          'Communication Skills',
        ],
        languagesKnown: ['English', 'Hindi', 'Kannada'],
        rating: { average: 4.9, count: 167 },
        totalReviews: 167,
        consultationStatus: 'available',
        consultationModes: { chat: true, audio: true, video: true },
        rates: {
          chat: 35,
          audio: 70,
          video: 70,
          perMinute: { audio: 70, video: 70, audioVideo: 70 },
        },
        place: { city: 'Bangalore', state: 'Karnataka' },
        isVerified: true,
      },
      {
        _id: 'mock-11',
        fullName: 'Dr. Amit Gupta',
        profession: 'Business Consultant',
        bio: 'Strategic business consultant helping startups and SMEs grow their business.',
        skills: ['Business Strategy', 'Market Analysis', 'Growth Planning'],
        languagesKnown: ['English', 'Hindi'],
        rating: { average: 4.6, count: 134 },
        totalReviews: 134,
        consultationStatus: 'available',
        consultationModes: { chat: true, audio: true, video: true },
        rates: {
          chat: 40,
          audio: 80,
          video: 80,
          perMinute: { audio: 80, video: 80, audioVideo: 80 },
        },
        place: { city: 'Chennai', state: 'Tamil Nadu' },
        isVerified: true,
      },
      {
        _id: 'mock-12',
        fullName: 'Priya Nair',
        profession: 'Language Tutor',
        bio: 'Experienced language tutor specializing in English and French language learning.',
        skills: ['English Teaching', 'French Language', 'Communication Skills'],
        languagesKnown: ['English', 'Hindi', 'French', 'Malayalam'],
        rating: { average: 4.7, count: 98 },
        totalReviews: 98,
        consultationStatus: 'available',
        consultationModes: { chat: true, audio: true, video: true },
        rates: {
          chat: 20,
          audio: 40,
          video: 40,
          perMinute: { audio: 40, video: 40, audioVideo: 40 },
        },
        place: { city: 'Kochi', state: 'Kerala' },
        isVerified: true,
      },
      {
        _id: 'mock-13',
        fullName: 'Dr. Rajesh Kumar',
        profession: 'Data Scientist',
        bio: 'Senior data scientist with expertise in machine learning and AI solutions.',
        skills: ['Machine Learning', 'Data Analysis', 'Python', 'AI'],
        languagesKnown: ['English', 'Hindi', 'Bengali'],
        rating: { average: 4.8, count: 156 },
        totalReviews: 156,
        consultationStatus: 'available',
        consultationModes: { chat: true, audio: true, video: true },
        rates: {
          chat: 35,
          audio: 70,
          video: 70,
          perMinute: { audio: 70, video: 70, audioVideo: 70 },
        },
        place: { city: 'Kolkata', state: 'West Bengal' },
        isVerified: true,
      },
      {
        _id: 'mock-14',
        fullName: 'Sneha Sharma',
        profession: 'Content Writer',
        bio: 'Professional content writer and copywriter with 6+ years of experience.',
        skills: ['Content Writing', 'Copywriting', 'SEO Writing', 'Blogging'],
        languagesKnown: ['English', 'Hindi'],
        rating: { average: 4.5, count: 87 },
        totalReviews: 87,
        consultationStatus: 'available',
        consultationModes: { chat: true, audio: true, video: true },
        rates: {
          chat: 25,
          audio: 50,
          video: 50,
          perMinute: { audio: 50, video: 50, audioVideo: 50 },
        },
        place: { city: 'Jaipur', state: 'Rajasthan' },
        isVerified: true,
      },
      {
        _id: 'mock-15',
        fullName: 'Dr. Suresh Reddy',
        profession: 'Investment Advisor',
        bio: 'Certified investment advisor specializing in mutual funds and stock market.',
        skills: [
          'Investment Planning',
          'Stock Market',
          'Mutual Funds',
          'Portfolio Management',
        ],
        languagesKnown: ['English', 'Hindi', 'Telugu'],
        rating: { average: 4.9, count: 203 },
        totalReviews: 203,
        consultationStatus: 'available',
        consultationModes: { chat: true, audio: true, video: true },
        rates: {
          chat: 40,
          audio: 80,
          video: 80,
          perMinute: { audio: 80, video: 80, audioVideo: 80 },
        },
        place: { city: 'Vijayawada', state: 'Andhra Pradesh' },
        isVerified: true,
      },
    ];

    // Simulate pagination for mock data
    const page = searchParams?.page || 1;
    const limit = searchParams?.limit || 10;
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedProviders = mockProviders.slice(startIndex, endIndex);
    const hasMore = endIndex < mockProviders.length;

    return {
      providers: paginatedProviders,
      pagination: {
        page,
        limit,
        total: mockProviders.length,
        hasMore,
      },
      searchParams,
    };
  },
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
  },
);

// Get provider ratings
export const getProviderRatings = createAsyncThunk(
  'provider/getProviderRatings',
  async ({ providerId, page = 1, limit = 10 }, { rejectWithValue }) => {
    try {
      const response = await apiService.getProviderRatings(providerId, {
        page,
        limit,
      });
      return {
        ratings: response.data.data?.ratings || response.data.ratings || [],
        pagination: response.data.data?.pagination || response.data.pagination || {},
        averageRating: response.data.data?.summary?.average ?? response.data.averageRating ?? 0,
        totalReviews: response.data.data?.summary?.count ?? response.data.totalReviews ?? 0,
      };
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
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
  },
);
