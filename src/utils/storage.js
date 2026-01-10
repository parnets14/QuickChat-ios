import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../config/constants';

export const storeData = async (key, value) => {
  try {
    // Prevent storing null or undefined values
    if (value === null || value === undefined) {
      console.warn(`Attempting to store null/undefined value for key: ${key}`);
      return false;
    }

    const jsonValue = JSON.stringify(value);
    await AsyncStorage.setItem(key, jsonValue);
    return true;
  } catch (error) {
    console.error('Error storing data:', error);
    return false;
  }
};

export const getData = async key => {
  try {
    const jsonValue = await AsyncStorage.getItem(key);

    // Handle null, undefined, or 'null' string values
    if (jsonValue === null || jsonValue === undefined || jsonValue === 'null') {
      return null;
    }

    return JSON.parse(jsonValue);
  } catch (error) {
    console.error('Error getting data:', error);
    return null;
  }
};

export const removeData = async key => {
  try {
    await AsyncStorage.removeItem(key);
    return true;
  } catch (error) {
    console.error('Error removing data:', error);
    return false;
  }
};

export const clearAllData = async () => {
  try {
    await AsyncStorage.clear();
    return true;
  } catch (error) {
    console.error('Error clearing data:', error);
    return false;
  }
};

// Auth specific storage functions
export const storeAuthTokens = async tokens => {
  if (!tokens || typeof tokens !== 'object') {
    console.warn('Invalid tokens provided to storeAuthTokens:', tokens);
    return false;
  }
  return await storeData(STORAGE_KEYS.AUTH_TOKENS, tokens);
};

export const getAuthTokens = async () => {
  return await getData(STORAGE_KEYS.AUTH_TOKENS);
};

export const removeAuthTokens = async () => {
  return await removeData(STORAGE_KEYS.AUTH_TOKENS);
};

export const storeUserData = async userData => {
  if (!userData || typeof userData !== 'object') {
    console.warn('Invalid userData provided to storeUserData:', userData);
    return false;
  }
  return await storeData(STORAGE_KEYS.USER_DATA, userData);
};

export const getUserData = async () => {
  return await getData(STORAGE_KEYS.USER_DATA);
};

export const removeUserData = async () => {
  return await removeData(STORAGE_KEYS.USER_DATA);
};

export const storeGuestData = async guestData => {
  if (!guestData || typeof guestData !== 'object') {
    console.warn('Invalid guestData provided to storeGuestData:', guestData);
    return false;
  }
  return await storeData(STORAGE_KEYS.GUEST_DATA, guestData);
};

export const getGuestData = async () => {
  return await getData(STORAGE_KEYS.GUEST_DATA);
};

export const removeGuestData = async () => {
  return await removeData(STORAGE_KEYS.GUEST_DATA);
};

export const logout = async () => {
  try {
    console.log('🔄 Starting logout process...');

    // Clear all auth-related data from AsyncStorage
    const clearPromises = [
      removeAuthTokens(),
      removeUserData(),
      removeGuestData(),
    ];

    // Also clear any other potential auth-related keys
    const additionalKeys = [
      STORAGE_KEYS.FCM_TOKEN,
      STORAGE_KEYS.NOTIFICATION_PREFERENCES,
      STORAGE_KEYS.PAYMENT_PREFERENCES,
    ];

    // Add additional key removal promises
    additionalKeys.forEach(key => {
      clearPromises.push(removeData(key));
    });

    await Promise.all(clearPromises);

    console.log('✅ All auth data cleared from AsyncStorage');
    return true;
  } catch (error) {
    console.error('❌ Error during logout:', error);

    // Fallback: try to clear everything
    try {
      console.log('🔄 Attempting fallback clear...');
      await AsyncStorage.multiRemove([
        STORAGE_KEYS.AUTH_TOKENS,
        STORAGE_KEYS.USER_DATA,
        STORAGE_KEYS.GUEST_DATA,
        STORAGE_KEYS.FCM_TOKEN,
        STORAGE_KEYS.NOTIFICATION_PREFERENCES,
        STORAGE_KEYS.PAYMENT_PREFERENCES,
      ]);
      console.log('✅ Fallback clear successful');
      return true;
    } catch (fallbackError) {
      console.error('❌ Fallback clear failed:', fallbackError);
      return false;
    }
  }
};
