# Legal Screens Setup Guide

## Overview
The Terms of Service and Privacy Policy screens load content from your web application using WebView. This means when you update the content on your website, it automatically updates in the mobile app without needing to rebuild or redeploy the app.

## Installation

### 1. Install react-native-webview

```bash
npm install react-native-webview
```

### 2. Link native dependencies (for React Native < 0.60)
If you're using React Native 0.60+, autolinking will handle this automatically. Otherwise:

```bash
npx react-native link react-native-webview
```

### 3. iOS Setup (if targeting iOS)

```bash
cd ios
pod install
cd ..
```

## Usage

### Navigate to Terms of Service
```javascript
import { useNavigation } from '@react-navigation/native';

const MyComponent = () => {
  const navigation = useNavigation();

  const openTerms = () => {
    navigation.navigate('TermsOfService');
  };

  return (
    <TouchableOpacity onPress={openTerms}>
      <Text>View Terms of Service</Text>
    </TouchableOpacity>
  );
};
```

### Navigate to Privacy Policy
```javascript
const openPrivacy = () => {
  navigation.navigate('PrivacyPolicy');
};
```

## Features

✅ Loads web content directly from your website
✅ Automatically hides header/navigation elements
✅ Shows loading indicator while content loads
✅ Mobile-optimized view
✅ No app rebuild needed when you update web content
✅ Error handling for network issues

## Customization

### Change URLs
Edit the URLs in the screen files:
- `QuickChatApp/src/screens/legal/TermsOfService.jsx`
- `QuickChatApp/src/screens/legal/PrivacyPolicy.jsx`

```javascript
const TERMS_URL = 'https://quickchatindia.com/legal/terms-of-service';
```

### Customize CSS Injection
The screens inject CSS to hide header elements. Modify the `injectedCSS` variable to customize:

```javascript
const injectedCSS = `
  header, .header, nav, .navbar {
    display: none !important;
  }
  body {
    padding-top: 0 !important;
    margin-top: 0 !important;
  }
`;
```

### Change Loading Color
Update the ActivityIndicator color in the styles:

```javascript
<ActivityIndicator size="large" color="#00A896" />
```

## Testing

1. Run the app:
```bash
npm run android
# or
npm run ios
```

2. Navigate to the legal screens from your settings or profile screen

3. Verify that:
   - Content loads correctly
   - Header is hidden
   - Mobile view is responsive
   - Loading indicator appears

## Troubleshooting

### WebView not loading
- Check internet connection
- Verify the URL is accessible
- Check console for errors: `npx react-native log-android` or `npx react-native log-ios`

### Header still visible
- Adjust the CSS selectors in `injectedCSS` to match your web app's structure
- Use browser dev tools to inspect your web page and find the correct selectors

### Build errors
- Make sure you ran `pod install` for iOS
- Clean and rebuild: `npx react-native run-android --reset-cache`

## Files Created

- `QuickChatApp/src/screens/legal/TermsOfService.jsx`
- `QuickChatApp/src/screens/legal/PrivacyPolicy.jsx`
- Updated: `QuickChatApp/src/navigation/MainNavigator.jsx`
