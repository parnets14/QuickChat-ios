import { createSlice } from '@reduxjs/toolkit';
import {
  createConsultation,
  getConsultations,
  getConsultation,
  startConsultation,
  endConsultation,
  cancelConsultation,
  submitRating,
  checkAffordability,
} from '../actions/consultationActions';

const initialState = {
  consultations: [],
  currentConsultation: null,
  messages: [],
  billingInfo: null,
  callState: 'idle', // idle, ringing, connecting, connected, ended
  affordabilityCheck: null,
  loading: false,
  error: null,
  pagination: {
    page: 1,
    limit: 20,
    total: 0,
    hasMore: true,
  },
};

const consultationSlice = createSlice({
  name: 'consultation',
  initialState,
  reducers: {
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    setError: (state, action) => {
      state.error = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
    setConsultations: (state, action) => {
      state.consultations = action.payload;
    },
    addConsultations: (state, action) => {
      state.consultations = [...state.consultations, ...action.payload];
    },
    updateConsultation: (state, action) => {
      const index = state.consultations.findIndex(c => c._id === action.payload._id);
      if (index !== -1) {
        state.consultations[index] = action.payload;
      }
      if (state.currentConsultation?._id === action.payload._id) {
        state.currentConsultation = action.payload;
      }
    },
    setCurrentConsultation: (state, action) => {
      state.currentConsultation = action.payload;
    },
    clearCurrentConsultation: (state) => {
      state.currentConsultation = null;
      state.messages = [];
      state.billingInfo = null;
      state.callState = 'idle';
    },
    setMessages: (state, action) => {
      state.messages = action.payload;
    },
    addMessage: (state, action) => {
      state.messages.push(action.payload);
    },
    updateMessage: (state, action) => {
      const index = state.messages.findIndex(m => m._id === action.payload._id);
      if (index !== -1) {
        state.messages[index] = action.payload;
      }
    },
    setBillingInfo: (state, action) => {
      state.billingInfo = action.payload;
    },
    updateBillingInfo: (state, action) => {
      if (state.billingInfo) {
        state.billingInfo = { ...state.billingInfo, ...action.payload };
      }
    },
    setCallState: (state, action) => {
      state.callState = action.payload;
    },
    setPagination: (state, action) => {
      state.pagination = { ...state.pagination, ...action.payload };
    },
    clearAffordabilityCheck: (state) => {
      state.affordabilityCheck = null;
    },
    resetConsultation: () => initialState,
  },
  extraReducers: (builder) => {
    // Create consultation
    builder
      .addCase(createConsultation.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createConsultation.fulfilled, (state, action) => {
        state.loading = false;
        state.consultations.unshift(action.payload);
        state.currentConsultation = action.payload;
      })
      .addCase(createConsultation.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

    // Get consultations
    builder
      .addCase(getConsultations.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getConsultations.fulfilled, (state, action) => {
        state.loading = false;
        const { consultations, pagination } = action.payload;
        
        if (pagination.page === 1) {
          state.consultations = consultations;
        } else {
          state.consultations = [...state.consultations, ...consultations];
        }
        
        state.pagination = pagination;
      })
      .addCase(getConsultations.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

    // Get consultation
    builder
      .addCase(getConsultation.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getConsultation.fulfilled, (state, action) => {
        state.loading = false;
        state.currentConsultation = action.payload;
      })
      .addCase(getConsultation.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

    // Start consultation
    builder
      .addCase(startConsultation.fulfilled, (state, action) => {
        const consultation = action.payload;
        const index = state.consultations.findIndex(c => c._id === consultation._id);
        if (index !== -1) {
          state.consultations[index] = consultation;
        }
        if (state.currentConsultation?._id === consultation._id) {
          state.currentConsultation = consultation;
        }
      });

    // End consultation
    builder
      .addCase(endConsultation.fulfilled, (state, action) => {
        const consultation = action.payload;
        const index = state.consultations.findIndex(c => c._id === consultation._id);
        if (index !== -1) {
          state.consultations[index] = consultation;
        }
        if (state.currentConsultation?._id === consultation._id) {
          state.currentConsultation = consultation;
        }
        state.callState = 'ended';
      });

    // Cancel consultation
    builder
      .addCase(cancelConsultation.fulfilled, (state, action) => {
        const consultation = action.payload;
        const index = state.consultations.findIndex(c => c._id === consultation._id);
        if (index !== -1) {
          state.consultations[index] = consultation;
        }
        if (state.currentConsultation?._id === consultation._id) {
          state.currentConsultation = consultation;
        }
      });

    // Submit rating
    builder
      .addCase(submitRating.fulfilled, (state, action) => {
        const { consultationId, rating } = action.payload;
        const index = state.consultations.findIndex(c => c._id === consultationId);
        if (index !== -1) {
          state.consultations[index].rating = rating;
        }
        if (state.currentConsultation?._id === consultationId) {
          state.currentConsultation.rating = rating;
        }
      });

    // Check affordability
    builder
      .addCase(checkAffordability.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(checkAffordability.fulfilled, (state, action) => {
        state.loading = false;
        state.affordabilityCheck = action.payload;
      })
      .addCase(checkAffordability.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const {
  setLoading,
  setError,
  clearError,
  setConsultations,
  addConsultations,
  updateConsultation,
  setCurrentConsultation,
  clearCurrentConsultation,
  setMessages,
  addMessage,
  updateMessage,
  setBillingInfo,
  updateBillingInfo,
  setCallState,
  setPagination,
  clearAffordabilityCheck,
  resetConsultation,
} = consultationSlice.actions;

// Selectors
export const selectConsultation = (state) => state.consultation;
export const selectConsultations = (state) => state.consultation.consultations || [];
export const selectCurrentConsultation = (state) => state.consultation.currentConsultation;
export const selectMessages = (state) => state.consultation.messages || [];
export const selectBillingInfo = (state) => state.consultation.billingInfo;
export const selectCallState = (state) => state.consultation.callState;
export const selectAffordabilityCheck = (state) => state.consultation.affordabilityCheck;
export const selectConsultationLoading = (state) => state.consultation.loading;
export const selectConsultationError = (state) => state.consultation.error;
export const selectPagination = (state) => state.consultation.pagination;

export default consultationSlice.reducer;