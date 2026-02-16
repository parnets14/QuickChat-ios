/**
 * Permission Service
 * Handles all app permissions on startup
 */

import { Platform, Alert } from 'react-native';
import {
  PERMISSIONS,
  RESULTS,
  requestMultiple,
  checkMultiple,
  request,
  check,
  openSettings,
} from 'react-native-permissions';

class PermissionService {
  constructor() {
    this.requiredPermissions = this.getRequiredPermissions();
  }

  /**
   * Get platform-specific required permissions
   */
  getRequiredPermissions() {
    const permissions = {};
    
    if (Platform.OS === 'ios') {
      permissions.camera = PERMISSIONS.IOS.CAMERA;
      permissions.microphone = PERMISSIONS.IOS.MICROPHONE;
      permissions.photoLibrary = PERMISSIONS.IOS.PHOTO_LIBRARY;
      
      // Only add notifications if available
      if (PERMISSIONS.IOS.NOTIFICATIONS) {
        permissions.notifications = PERMISSIONS.IOS.NOTIFICATIONS;
      }
    } else {
      // Android
      permissions.camera = PERMISSIONS.ANDROID.CAMERA;
      permissions.microphone = PERMISSIONS.ANDROID.RECORD_AUDIO;
      
      // Only add notifications for Android 13+
      if (Platform.Version >= 33 && PERMISSIONS.ANDROID.POST_NOTIFICATIONS) {
        permissions.notifications = PERMISSIONS.ANDROID.POST_NOTIFICATIONS;
      }

      // Add storage permissions based on Android version
      if (Platform.Version < 33) {
        if (PERMISSIONS.ANDROID.WRITE_EXTERNAL_STORAGE) {
          permissions.storage = PERMISSIONS.ANDROID.WRITE_EXTERNAL_STORAGE;
        }
        if (PERMISSIONS.ANDROID.READ_EXTERNAL_STORAGE) {
          permissions.readStorage = PERMISSIONS.ANDROID.READ_EXTERNAL_STORAGE;
        }
      } else {
        // Android 13+ uses scoped storage
        if (PERMISSIONS.ANDROID.READ_MEDIA_IMAGES) {
          permissions.images = PERMISSIONS.ANDROID.READ_MEDIA_IMAGES;
        }
      }
    }

    // Filter out any undefined permissions
    const validPermissions = {};
    Object.entries(permissions).forEach(([key, value]) => {
      if (value != null && value !== undefined) {
        validPermissions[key] = value;
      }
    });

    console.log('📋 Valid permissions to request:', Object.keys(validPermissions));
    return validPermissions;
  }

  /**
   * Request all permissions one by one on app startup
   */
  async requestAllPermissions() {
    try {
      console.log('🔐 Requesting permissions one by one...');
      
      const permissionsList = Object.values(this.requiredPermissions).filter(p => p != null);
      const results = {};
      
      if (permissionsList.length === 0) {
        console.log('⚠️ No permissions to request');
        return true;
      }
      
      // Request each permission one by one
      for (const permission of permissionsList) {
        if (!permission) {
          console.warn('⚠️ Skipping null/undefined permission');
          continue;
        }
        
        try {
          const result = await request(permission);
          results[permission] = result;
          console.log(`📋 Permission ${permission}:`, result);
          
          // Small delay between requests for better UX
          await new Promise(resolve => setTimeout(resolve, 300));
        } catch (error) {
          console.error(`❌ Error requesting permission ${permission}:`, error);
          results[permission] = RESULTS.UNAVAILABLE;
        }
      }

      console.log('📊 All permission results:', results);

      const deniedPermissions = this.getDeniedPermissions(results);
      
      if (deniedPermissions.length > 0) {
        console.log('⚠️ Some permissions were denied:', deniedPermissions.map(p => p.name));
      } else {
        console.log('✅ All permissions granted');
      }

      return true;
    } catch (error) {
      console.error('❌ Error requesting permissions:', error);
      return false;
    }
  }

  /**
   * Check current permission status
   */
  async checkPermissions() {
    try {
      const permissionsList = Object.values(this.requiredPermissions);
      const results = await checkMultiple(permissionsList);
      
      console.log('📋 Current permission status:', results);
      return results;
    } catch (error) {
      console.error('❌ Error checking permissions:', error);
      return {};
    }
  }

  /**
   * Get list of denied permissions
   */
  getDeniedPermissions(results) {
    const denied = [];
    
    Object.entries(this.requiredPermissions).forEach(([key, permission]) => {
      const status = results[permission];
      if (status === RESULTS.DENIED || status === RESULTS.BLOCKED) {
        denied.push({
          key,
          permission,
          status,
          name: this.getPermissionName(key),
        });
      }
    });

    return denied;
  }

  /**
   * Get human-readable permission name
   */
  getPermissionName(key) {
    const names = {
      camera: 'Camera',
      microphone: 'Microphone',
      notifications: 'Notifications',
      photoLibrary: 'Photo Library',
      storage: 'Storage',
      readStorage: 'Storage',
      images: 'Media Images',
    };
    return names[key] || key;
  }

  /**
   * Request specific permission
   */
  async requestPermission(permissionKey) {
    try {
      const permission = this.requiredPermissions[permissionKey];
      if (!permission) {
        console.warn(`⚠️ Unknown permission: ${permissionKey}`);
        return false;
      }

      const result = await request(permission);
      console.log(`📋 ${permissionKey} permission:`, result);

      return result === RESULTS.GRANTED || result === RESULTS.LIMITED;
    } catch (error) {
      console.error(`❌ Error requesting ${permissionKey}:`, error);
      return false;
    }
  }

  /**
   * Check if specific permission is granted
   */
  async isPermissionGranted(permissionKey) {
    try {
      const permission = this.requiredPermissions[permissionKey];
      if (!permission) {
        return false;
      }

      const result = await check(permission);
      return result === RESULTS.GRANTED || result === RESULTS.LIMITED;
    } catch (error) {
      console.error(`❌ Error checking ${permissionKey}:`, error);
      return false;
    }
  }

  /**
   * Request camera and microphone for video calls
   */
  async requestMediaPermissions() {
    try {
      const permissions = [
        this.requiredPermissions.camera,
        this.requiredPermissions.microphone,
      ];

      const results = await requestMultiple(permissions);
      
      const cameraGranted = results[this.requiredPermissions.camera] === RESULTS.GRANTED;
      const micGranted = results[this.requiredPermissions.microphone] === RESULTS.GRANTED;

      return cameraGranted && micGranted;
    } catch (error) {
      console.error('❌ Error requesting media permissions:', error);
      return false;
    }
  }

  /**
   * Request notification permission
   */
  async requestNotificationPermission() {
    try {
      const result = await request(this.requiredPermissions.notifications);
      return result === RESULTS.GRANTED || result === RESULTS.LIMITED;
    } catch (error) {
      console.error('❌ Error requesting notification permission:', error);
      return false;
    }
  }
}

export default new PermissionService();
