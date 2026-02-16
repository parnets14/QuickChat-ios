/**
 * Permission Testing Utility
 * Use this to test and debug permission flow
 */

import permissionService from '../services/permissionService';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Test permission flow
 */
export const testPermissionFlow = async () => {
  console.log('\n🧪 === TESTING PERMISSION FLOW ===\n');

  // 1. Check current status
  console.log('1️⃣ Checking current permission status...');
  const status = await permissionService.checkPermissions();
  console.log('Current status:', status);

  // 2. Check if all granted
  console.log('\n2️⃣ Checking if all permissions granted...');
  const { allGranted, results } = await permissionService.checkIfPermissionsGranted();
  console.log('All granted?', allGranted);
  console.log('Results:', results);

  // 3. Get permissions to request
  console.log('\n3️⃣ Getting permissions to request...');
  const toRequest = await permissionService.getPermissionsToRequest();
  console.log('To request:', toRequest);

  // 4. Check what was asked before
  console.log('\n4️⃣ Checking what was asked before...');
  const permissions = ['camera', 'microphone', 'notifications', 'photoLibrary', 'storage', 'images'];
  for (const perm of permissions) {
    const wasAsked = await permissionService.wasPermissionAsked(perm);
    console.log(`${perm}: ${wasAsked ? '✅ Asked' : '❌ Not asked'}`);
  }

  console.log('\n✅ === TEST COMPLETE ===\n');
};

/**
 * Reset all permission tracking (for testing)
 */
export const resetPermissionTracking = async () => {
  console.log('🔄 Resetting permission tracking...');
  
  const permissions = ['camera', 'microphone', 'notifications', 'photoLibrary', 'storage', 'images'];
  
  for (const perm of permissions) {
    await AsyncStorage.removeItem(`@permission_asked_${perm}`);
  }
  
  console.log('✅ Permission tracking reset - app will ask again on next launch');
};

/**
 * Log current permission state
 */
export const logPermissionState = async () => {
  console.log('\n📊 === CURRENT PERMISSION STATE ===\n');
  
  const result = await permissionService.requestAllPermissions();
  
  console.log('Result:', {
    success: result.success,
    needsRequest: result.needsRequest,
    toRequestCount: result.toRequest?.length || 0,
    message: result.message,
  });
  
  if (result.toRequest && result.toRequest.length > 0) {
    console.log('\nPermissions to request:');
    result.toRequest.forEach((p, i) => {
      console.log(`  ${i + 1}. ${p.name} (${p.key})`);
    });
  }
  
  console.log('\n=================================\n');
};

// Export for use in dev menu or console
export default {
  testPermissionFlow,
  resetPermissionTracking,
  logPermissionState,
};
