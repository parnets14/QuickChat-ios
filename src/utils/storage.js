import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../config/constants';

export const storeData = async (key, value) => {
  try {
    const jsonValue = JSON.stringify(value);
    await AsyncStorage.setItem(key, jsonValue);
    return true;
  } catch (error) {
    console.error('Error storing data:', error);
    return false;
  }
};

export const getData = async (key) => {
  try {
    const jsonValue = await AsyncStorage.getItem(key);
    return jsonValue != null ? JSON.parse(jsonValue) : null;
  } catch (error) {
    console.error('Error getting data:', error);
    return null;
  }
};

export const removeData = async (key) => {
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
export const storeAuthTokens = async (tokens) => {
  return await storeData(STORAGE_KEYS.AUTH_TOKENS, tokens);
};

export const getAuthTokens = async () => {
  return await getData(STORAGE_KEYS.AUTH_TOKENS);
};

export const removeAuthTokens = async () => {
  return await removeData(STORAGE_KEYS.AUTH_TOKENS);
};

export const storeUserData = async (userData) => {
  return await storeData(STORAGE_KEYS.USER_DATA, userData);
};

export const getUserData = async () => {
  return await getData(STORAGE_KEYS.USER_DATA);
};

export const removeUserData = async () => {
  return await removeData(STORAGE_KEYS.USER_DATA);
};

export const storeGuestData = async (guestData) => {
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
    await Promise.all([
      removeAuthTokens(),
      removeUserData(),
      removeGuestData(),
    ]);
    return true;
  } catch (error) {
    console.error('Error during logout:', error);
    return false;
  }
};