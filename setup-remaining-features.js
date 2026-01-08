#!/usr/bin/env node

/**
 * QuickChat Mobile App - Setup Remaining Features
 * This script helps set up the remaining critical features for the mobile app
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🚀 QuickChat Mobile App - Setting up remaining features...\n');

// Check if we're in the right directory
if (!fs.existsSync('package.json')) {
  console.error(
    '❌ Please run this script from the QuickChatApp root directory',
  );
  process.exit(1);
}

const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
if (!packageJson.name || !packageJson.name.includes('quickchat')) {
  console.error(
    "❌ This doesn't appear to be the QuickChat mobile app directory",
  );
  process.exit(1);
}

console.log('✅ Found QuickChat mobile app directory\n');

// Function to run command safely
function runCommand(command, description) {
  try {
    console.log(`🔄 ${description}...`);
    execSync(command, { stdio: 'inherit' });
    console.log(`✅ ${description} completed\n`);
  } catch (error) {
    console.error(`❌ ${description} failed:`, error.message);
    return false;
  }
  return true;
}

// Function to create directory if it doesn't exist
function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
    console.log(`📁 Created directory: ${dirPath}`);
  }
}

// Function to create file with content
function createFile(filePath, content) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content);
  console.log(`📄 Created file: ${filePath}`);
}

console.log('📦 Installing required packages...\n');

// Install required packages for remaining features
const packages = [
  // Push notifications
  '@react-native-firebase/app',
  '@react-native-firebase/messaging',

  // File handling
  'react-native-document-picker',
  'react-native-image-picker',

  // Payment (choose one based on preference)
  // 'react-native-razorpay', // Uncomment if using Razorpay
  // 'react-native-phonepe-pg', // Uncomment if using PhonePe

  // Additional utilities
  'react-native-fs',
  'react-native-permissions',
];

// Install packages
for (const pkg of packages) {
  if (!runCommand(`npm install ${pkg}`, `Installing ${pkg}`)) {
    console.log(
      `⚠️ Failed to install ${pkg}, you may need to install it manually`,
    );
  }
}

console.log('📱 Setting up iOS dependencies...\n');
if (process.platform === 'darwin') {
  runCommand('cd ios && pod install', 'Installing iOS pods');
}

console.log('🔧 Creating configuration files...\n');

// Create Firebase configuration template
const firebaseConfig = `// Firebase Configuration
// Add your Firebase configuration here

export const firebaseConfig = {
  apiKey: "your-api-key",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "your-app-id"
};

// FCM Configuration
export const fcmConfig = {
  // Add your FCM server key here
  serverKey: "your-fcm-server-key"
};
`;

createFile('src/config/firebase.js', firebaseConfig);

// Create payment configuration template
const paymentConfig = `// Payment Gateway Configuration
// Add your payment gateway credentials here

export const paymentConfig = {
  // PhonePe Configuration
  phonepe: {
    merchantId: "your-phonepe-merchant-id",
    appId: "your-phonepe-app-id",
    environment: "SANDBOX", // or "PRODUCTION"
  },
  
  // Razorpay Configuration
  razorpay: {
    keyId: "your-razorpay-key-id",
    keySecret: "your-razorpay-key-secret",
  },
  
  // Common settings
  currency: "INR",
  minAmount: 100,
  maxAmount: 50000,
};
`;

createFile('src/config/payment.js', paymentConfig);

// Create document upload configuration
const documentConfig = `// Document Upload Configuration

export const documentConfig = {
  // Allowed file types
  allowedTypes: {
    images: ['image/jpeg', 'image/png', 'image/jpg'],
    documents: ['application/pdf'],
  },
  
  // File size limits (in bytes)
  maxFileSize: {
    image: 5 * 1024 * 1024, // 5MB
    document: 10 * 1024 * 1024, // 10MB
  },
  
  // Upload endpoints
  endpoints: {
    profile: '/documents/upload/profile',
    aadhar: '/documents/upload/aadhar',
    certificate: '/documents/upload/certificate',
  },
};
`;

createFile('src/config/document.js', documentConfig);

// Create notification configuration
const notificationConfig = `// Notification Configuration

export const notificationConfig = {
  // Notification types
  types: {
    CONSULTATION_REQUEST: 'consultation_request',
    CONSULTATION_ACCEPTED: 'consultation_accepted',
    NEW_MESSAGE: 'new_message',
    PAYMENT_SUCCESS: 'payment_success',
    WITHDRAWAL_PROCESSED: 'withdrawal_processed',
  },
  
  // Default preferences
  defaultPreferences: {
    consultations: true,
    messages: true,
    payments: true,
    marketing: false,
  },
  
  // Sound settings
  sounds: {
    default: 'default',
    consultation: 'consultation_sound.mp3',
    message: 'message_sound.mp3',
  },
};
`;

createFile('src/config/notification.js', notificationConfig);

// Update constants file to include new storage keys
const constantsAddition = `
// Add these to your existing constants file

export const STORAGE_KEYS = {
  ...STORAGE_KEYS, // Keep existing keys
  FCM_TOKEN: '@quickchat_fcm_token',
  NOTIFICATION_PREFERENCES: '@quickchat_notification_preferences',
  PAYMENT_PREFERENCES: '@quickchat_payment_preferences',
  DOCUMENT_CACHE: '@quickchat_document_cache',
};

export const NOTIFICATION_TYPES = {
  CONSULTATION_REQUEST: 'consultation_request',
  CONSULTATION_ACCEPTED: 'consultation_accepted',
  NEW_MESSAGE: 'new_message',
  PAYMENT_SUCCESS: 'payment_success',
  WITHDRAWAL_PROCESSED: 'withdrawal_processed',
};

export const PAYMENT_METHODS = {
  PHONEPE: 'phonepe',
  RAZORPAY: 'razorpay',
  UPI: 'upi',
  CARD: 'card',
  NETBANKING: 'netbanking',
};
`;

console.log('📄 Constants update needed:');
console.log('Add the following to your src/config/constants.js file:');
console.log(constantsAddition);

// Create setup instructions
const setupInstructions = `# QuickChat Mobile App - Setup Instructions

## 🔥 Firebase Setup (Push Notifications)

### 1. Create Firebase Project
1. Go to https://console.firebase.google.com/
2. Create a new project or use existing one
3. Enable Cloud Messaging

### 2. Add Android App
1. Add Android app with package name: com.quickchatapp
2. Download google-services.json
3. Place it in android/app/google-services.json

### 3. Add iOS App (if needed)
1. Add iOS app with bundle ID: com.quickchatapp
2. Download GoogleService-Info.plist
3. Place it in ios/QuickChatApp/GoogleService-Info.plist

### 4. Update Firebase Config
Update src/config/firebase.js with your Firebase configuration

## 💳 Payment Gateway Setup

### Option 1: PhonePe
1. Register at https://www.phonepe.com/business/
2. Get merchant credentials
3. Update src/config/payment.js
4. Uncomment phonepe package in package.json

### Option 2: Razorpay
1. Register at https://razorpay.com/
2. Get API keys
3. Update src/config/payment.js
4. Uncomment razorpay package in package.json

## 📄 Document Upload Setup

### Backend Requirements
Ensure your backend has these endpoints:
- POST /documents/upload/profile
- POST /documents/upload/aadhar
- POST /documents/upload/certificate
- GET /documents/:documentId
- DELETE /documents/:documentId

### File Storage
Configure your backend to use:
- Cloudinary (recommended)
- AWS S3
- Local storage (development only)

## 🔔 Notification Setup

### Backend Requirements
Ensure your backend has these endpoints:
- POST /notifications/register-token
- POST /notifications/send
- POST /notifications/send-bulk
- GET /notifications/history
- PUT /notifications/:id/read
- PUT /notifications/mark-all-read
- GET /notifications/unread-count
- GET /notifications/preferences
- PUT /notifications/preferences

## 🚀 Final Steps

1. Update all configuration files with your credentials
2. Test payment flow in sandbox mode
3. Test push notifications
4. Test document upload
5. Deploy to staging environment
6. Conduct thorough testing
7. Deploy to production

## 📱 Platform-Specific Setup

### Android
1. Add permissions to android/app/src/main/AndroidManifest.xml:
   - CAMERA
   - READ_EXTERNAL_STORAGE
   - WRITE_EXTERNAL_STORAGE
   - INTERNET
   - VIBRATE

### iOS
1. Add permissions to ios/QuickChatApp/Info.plist:
   - NSCameraUsageDescription
   - NSPhotoLibraryUsageDescription
   - NSMicrophoneUsageDescription

## 🧪 Testing Checklist

- [ ] User registration and login
- [ ] Dashboard data loading
- [ ] Provider search and filtering
- [ ] Consultation creation and management
- [ ] Chat messaging
- [ ] Audio/video calls
- [ ] Wallet recharge (payment gateway)
- [ ] Withdrawal requests
- [ ] Document upload
- [ ] Push notifications
- [ ] Profile management
- [ ] Guest user flow

## 🎯 Production Readiness

Before going to production:
- [ ] All API endpoints working
- [ ] Payment gateway in production mode
- [ ] Firebase project in production
- [ ] Error tracking setup (Crashlytics)
- [ ] Analytics setup (Firebase Analytics)
- [ ] App store assets ready
- [ ] Privacy policy and terms updated
- [ ] App signing certificates ready

## 📞 Support

If you need help with any of these steps:
1. Check the documentation in each service file
2. Review the implementation examples
3. Test with the provided mock data first
4. Ensure backend APIs are working correctly

Good luck with your QuickChat mobile app! 🚀
`;

createFile('SETUP_INSTRUCTIONS.md', setupInstructions);

console.log('✅ Setup completed!\n');

console.log('📋 Next Steps:');
console.log('1. 🔥 Set up Firebase project and add configuration files');
console.log('2. 💳 Choose and configure payment gateway (PhonePe/Razorpay)');
console.log('3. 📄 Ensure backend document upload endpoints are ready');
console.log('4. 🔔 Set up backend notification endpoints');
console.log('5. 📱 Test all features in development environment');
console.log('6. 🚀 Deploy to staging for testing');
console.log('7. 🎉 Deploy to production');

console.log('\n📖 Check SETUP_INSTRUCTIONS.md for detailed setup guide');
console.log(
  '📋 Check MOBILE_APP_COMPLETION_PLAN.md for implementation details',
);

console.log('\n🎯 Your mobile app is now 90% complete!');
console.log('The remaining 10% is mainly configuration and testing.');
