# WebRTC Setup Guide - QuickChatApp

## Issue: "Failed to initialize peer connection"

This error occurs when the `react-native-webrtc` library is not properly installed or configured. Here's how to fix it:

## 🔧 Installation Steps

### 1. Install react-native-webrtc

```bash
# Navigate to your QuickChatApp directory
cd QuickChatApp

# Install the WebRTC library
npm install react-native-webrtc

# For iOS, install pods
cd ios && pod install && cd ..
```

### 2. Android Configuration

Add these permissions to `android/app/src/main/AndroidManifest.xml`:

```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
<uses-permission android:name="android.permission.CHANGE_NETWORK_STATE" />
<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
<uses-permission android:name="android.permission.INTERNET" />
```

### 3. iOS Configuration

Add these permissions to `ios/QuickChatApp/Info.plist`:

```xml
<key>NSCameraUsageDescription</key>
<string>This app needs access to camera for video calls</string>
<key>NSMicrophoneUsageDescription</key>
<string>This app needs access to microphone for audio calls</string>
```

### 4. Metro Configuration

Update `metro.config.js` to handle WebRTC:

```javascript
const { getDefaultConfig } = require('metro-config');

module.exports = (async () => {
  const {
    resolver: { sourceExts, assetExts },
  } = await getDefaultConfig();

  return {
    transformer: {
      getTransformOptions: async () => ({
        transform: {
          experimentalImportSupport: false,
          inlineRequires: true,
        },
      }),
    },
    resolver: {
      assetExts: assetExts.filter(ext => ext !== 'svg'),
      sourceExts: [...sourceExts, 'svg'],
    },
  };
})();
```

### 5. Rebuild the App

```bash
# Clean and rebuild
npx react-native clean

# For Android
npx react-native run-android

# For iOS
npx react-native run-ios
```

## 🧪 Testing WebRTC Installation

### Option 1: Use the WebRTC Test Component

Add this to your navigation to test WebRTC:

```jsx
// In your navigator
import WebRTCTestComponent from '../components/debug/WebRTCTestComponent';

<Stack.Screen
  name="WebRTCTest"
  component={WebRTCTestComponent}
  options={{ title: 'WebRTC Test' }}
/>;
```

### Option 2: Quick Console Test

Add this to your App.js to test WebRTC availability:

```javascript
// Test WebRTC availability on app start
import webrtcDiagnostic from './src/utils/webrtcDiagnostic';

// In your App component
useEffect(() => {
  webrtcDiagnostic.runComprehensiveDiagnostic().then(report => {
    console.log('WebRTC Diagnostic:', report);
    if (!report.summary.webrtcSupported) {
      console.warn('WebRTC not fully supported on this device');
    }
  });
}, []);
```

## 🔍 Troubleshooting

### Common Issues:

1. **"react-native-webrtc not found"**

   - Solution: Run `npm install react-native-webrtc`
   - Make sure you're in the correct directory

2. **"RTCPeerConnection not available"**

   - Solution: Rebuild the app after installation
   - Check if the library is properly linked

3. **Permissions denied**

   - Solution: Grant camera/microphone permissions in device settings
   - Check AndroidManifest.xml and Info.plist permissions

4. **Metro bundler issues**
   - Solution: Clear Metro cache: `npx react-native start --reset-cache`
   - Update Metro configuration as shown above

### Platform-Specific Issues:

**Android:**

- Minimum SDK version should be 21+
- Make sure all permissions are added to AndroidManifest.xml
- Test on a real device (emulator may have issues)

**iOS:**

- Minimum iOS version should be 10.0+
- Run `pod install` after npm install
- Test on a real device (simulator may have limited WebRTC support)

## 🎯 Fallback Options

If WebRTC still doesn't work:

### 1. Chat-Only Mode

The app will automatically fall back to chat-only mode when WebRTC is not available.

### 2. Web Fallback

Users can use the web version for video calls:

```javascript
// Redirect to web version for video calls
const webUrl = 'https://your-web-app.com/consultation/' + consultationId;
Linking.openURL(webUrl);
```

### 3. Audio-Only Mode

If video fails but audio works, the app can fall back to audio-only calls.

## 📱 Testing Checklist

- [ ] WebRTC library installed
- [ ] Permissions added to manifest files
- [ ] App rebuilt after installation
- [ ] Tested on real device (not emulator)
- [ ] Camera/microphone permissions granted
- [ ] Network connection available

## 🆘 Still Having Issues?

1. **Check the logs**: Look for WebRTC-related errors in the console
2. **Run diagnostic**: Use the WebRTCTestComponent to identify specific issues
3. **Test on different devices**: Some older devices may not support WebRTC
4. **Check network**: Ensure stable internet connection
5. **Update dependencies**: Make sure you're using compatible versions

## 📋 Version Compatibility

Recommended versions:

- React Native: 0.68+
- react-native-webrtc: 1.106.1+
- Android: API 21+ (Android 5.0+)
- iOS: 10.0+

## 🔗 Useful Links

- [react-native-webrtc GitHub](https://github.com/react-native-webrtc/react-native-webrtc)
- [WebRTC Documentation](https://webrtc.org/getting-started/)
- [React Native Permissions](https://github.com/zoontek/react-native-permissions)

---

After following this guide, your WebRTC should work properly. If you're still getting the "Failed to initialize peer connection" error, run the diagnostic tool to identify the specific issue.
