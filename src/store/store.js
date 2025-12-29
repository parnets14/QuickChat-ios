import { configureStore } from '@reduxjs/toolkit';
import authSlice from './slices/authSlice';
import consultationSlice from './slices/consultationSlice';
import walletSlice from './slices/walletSlice';
import notificationSlice from './slices/notificationSlice';
import providerSlice from './slices/providerSlice';
import chatSlice from './slices/chatSlice';

export const store = configureStore({
  reducer: {
    auth: authSlice,
    consultation: consultationSlice,
    wallet: walletSlice,
    notification: notificationSlice,
    provider: providerSlice,
    chat: chatSlice,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['persist/PERSIST'],
      },
    }),
});

export default store;