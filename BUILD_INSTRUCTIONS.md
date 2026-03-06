# Build Instructions for Legal Screens

## ✅ Package Installed Successfully

The `react-native-webview` package has been installed and is compiling (you can see it in the build output at 93%).

## 🔨 Complete the Build

The build is currently running in the background. Let it finish, or you can:

### Option 1: Let Current Build Finish
Just wait for the current build to complete. It's at 93% and compiling native modules.

### Option 2: Rebuild Manually
If the build stopped, run:

```bash
cd QuickChatApp
npm run android
```

## 📱 Test the Legal Screens

Once the build completes and the app installs:

1. Open the app
2. You'll see the Welcome/Login screen
3. Scroll to the bottom
4. You'll see: "By continuing, you agree to our Terms of Service and Privacy Policy"
5. Tap on "Terms of Service" or "Privacy Policy"
6. The WebView will open showing your website content
7. Header/logo will be automatically hidden

## ✅ What's Working

- ✅ Package installed: `react-native-webview@13.16.0`
- ✅ Legal screens created
- ✅ Navigation configured
- ✅ Links added to Welcome screen
- ✅ Links added to Register screen
- ✅ URLs pointing to: `https://quickchatindia.com/legal/terms-of-service`
- ✅ Build is compiling (93% complete)

## 🎯 URLs Configured

The legal screens load from:
- Terms: `https://quickchatindia.com/legal/terms-of-service`
- Privacy: `https://quickchatindia.com/legal/privacy-policy`

## 🔧 If Build Fails

If you see any errors after the build completes:

1. **Clean the build:**
   ```bash
   cd QuickChatApp/android
   ./gradlew clean
   cd ..
   ```

2. **Rebuild:**
   ```bash
   npm run android
   ```

3. **If still failing, try:**
   ```bash
   cd android
   ./gradlew clean
   cd ..
   rm -rf node_modules
   npm install
   npm run android
   ```

## 📝 Notes

- The build process compiles native modules which takes time
- WebView warnings are normal (deprecation warnings from the library)
- Once built, the app will hot-reload for JS changes
- No rebuild needed when you update website content

## 🎉 Success Indicators

When the build completes successfully, you'll see:
```
BUILD SUCCESSFUL in Xm Ys
Installing the app...
```

Then the app will launch on your device/emulator automatically.
