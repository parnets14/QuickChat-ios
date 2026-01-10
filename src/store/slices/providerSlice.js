import { createSlice } from '@reduxjs/toolkit';
import { createSelector } from '@reduxjs/toolkit';
import {
  searchProviders,
  getProviderProfile,
  getProviderRatings,
  getCategories,
} from '../actions/providerActions';

const initialState = {
  providers: [],
  currentProvider: null,
  categories: [],
  ratings: [],
  searchParams: {},
  loading: false,
  error: null,
  pagination: {
    page: 1,
    limit: 20,
    total: 0,
    hasMore: true,
  },
  ratingsPagination: {
    page: 1,
    limit: 10,
    total: 0,
    hasMore: true,
  },
  averageRating: 0,
  totalReviews: 0,
};

const providerSlice = createSlice({
  name: 'provider',
  initialState,
  reducers: {
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    setError: (state, action) => {
      state.error = action.payload;
    },
    clearError: state => {
      state.error = null;
    },
    clearProviders: state => {
      state.providers = [];
      state.pagination = initialState.pagination;
    },
    clearCurrentProvider: state => {
      state.currentProvider = null;
      state.ratings = [];
      state.ratingsPagination = initialState.ratingsPagination;
    },
    setSearchParams: (state, action) => {
      state.searchParams = action.payload;
    },
    updateProviderStatus: (state, action) => {
      const { providerId, status } = action.payload;
      state.providers = state.providers.map(provider =>
        provider._id === providerId
          ? {
              ...provider,
              consultationStatus: status,
              available: status === 'available',
            }
          : provider,
      );
    },
    resetProvider: () => initialState,
  },
  extraReducers: builder => {
    // Search providers
    builder
      .addCase(searchProviders.pending, state => {
        state.loading = true;
        state.error = null;
      })
      .addCase(searchProviders.fulfilled, (state, action) => {
        state.loading = false;
        const { providers, pagination, searchParams } = action.payload;

        if (!pagination || pagination.page === 1) {
          state.providers = providers;
        } else {
          state.providers = [...state.providers, ...providers];
        }

        state.pagination = pagination || {
          page: 1,
          limit: 20,
          total: 0,
          hasMore: false,
        };
        state.searchParams = searchParams;
      })
      .addCase(searchProviders.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

    // Get provider profile
    builder
      .addCase(getProviderProfile.pending, state => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getProviderProfile.fulfilled, (state, action) => {
        state.loading = false;
        state.currentProvider = action.payload;
      })
      .addCase(getProviderProfile.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

    // Get provider ratings
    builder
      .addCase(getProviderRatings.pending, state => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getProviderRatings.fulfilled, (state, action) => {
        state.loading = false;
        const { ratings, pagination, averageRating, totalReviews } =
          action.payload;

        if (!pagination || pagination.page === 1) {
          state.ratings = ratings;
        } else {
          state.ratings = [...state.ratings, ...ratings];
        }

        state.ratingsPagination = pagination || {
          page: 1,
          limit: 10,
          total: 0,
          hasMore: false,
        };
        state.averageRating = averageRating;
        state.totalReviews = totalReviews;
      })
      .addCase(getProviderRatings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

    // Get categories
    builder
      .addCase(getCategories.pending, state => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getCategories.fulfilled, (state, action) => {
        state.loading = false;
        state.categories = action.payload;
      })
      .addCase(getCategories.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const {
  setLoading,
  setError,
  clearError,
  clearProviders,
  clearCurrentProvider,
  setSearchParams,
  updateProviderStatus,
  resetProvider,
} = providerSlice.actions;

// Memoized selectors to prevent unnecessary re-renders
export const selectProvider = state => state.provider;
export const selectProviderLoading = state => state.provider.loading;
export const selectProviderError = state => state.provider.error;
export const selectSearchParams = state => state.provider.searchParams;
export const selectAverageRating = state => state.provider.averageRating;
export const selectTotalReviews = state => state.provider.totalReviews;

// Memoized selectors for arrays to prevent re-renders
export const selectProviders = createSelector(
  [state => state.provider.providers],
  providers => {
    // Always return the same empty array reference if providers is empty
    if (!Array.isArray(providers) || providers.length === 0) {
      return [];
    }
    // Transform providers to ensure consistent structure and prevent re-renders
    return providers.map(provider => ({
      ...provider,
      rating: provider.rating || { average: 0, count: 0 },
      totalReviews: provider.totalReviews || provider.rating?.count || 0,
      consultationModes: provider.consultationModes || {
        chat: true,
        audio: true,
        video: true,
      },
      rates: provider.rates || { chat: 0, audio: 50, video: 50 },
    }));
  },
);

export const selectCategories = createSelector(
  [state => state.provider.categories],
  categories => {
    // Always return the same empty array reference if categories is empty
    if (!Array.isArray(categories) || categories.length === 0) {
      return [];
    }
    // Transform categories to ensure consistent structure
    return categories.map(category => ({
      ...category,
      name: category.name || 'Unknown Category',
    }));
  },
);

export const selectRatings = createSelector(
  [state => state.provider.ratings],
  ratings => {
    // Always return a consistent array
    if (!Array.isArray(ratings) || ratings.length === 0) {
      return [];
    }
    return ratings.map(rating => ({
      ...rating,
      user: rating.user || { fullName: 'Anonymous' },
      stars: rating.stars || 0,
      review: rating.review || '',
    }));
  },
);

export const selectPagination = createSelector(
  [state => state.provider.pagination],
  pagination => {
    // Always return a consistent pagination object
    return {
      page: pagination?.page || 1,
      limit: pagination?.limit || 20,
      total: pagination?.total || 0,
      hasMore: pagination?.hasMore || false,
    };
  },
);

export const selectCurrentProvider = createSelector(
  [state => state.provider.currentProvider],
  currentProvider => {
    // Return null if no provider, otherwise ensure consistent structure
    if (!currentProvider) {
      return null;
    }
    return {
      ...currentProvider,
      rating: currentProvider.rating || { average: 0, count: 0 },
      totalReviews:
        currentProvider.totalReviews || currentProvider.rating?.count || 0,
      consultationModes: currentProvider.consultationModes || {
        chat: true,
        audio: true,
        video: true,
      },
      rates: currentProvider.rates || { chat: 0, audio: 50, video: 50 },
      skills: currentProvider.skills || [],
      languagesKnown: currentProvider.languagesKnown || [],
    };
  },
);

export default providerSlice.reducer;
