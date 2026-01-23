const fs = require('fs');
const path = require('path');

// Complete translations mapping
const completeTranslations = {
  bn: {
    // Bengali translations
    common: {
      search: "অনুসন্ধান", cancel: "বাতিল করুন", save: "সংরক্ষণ করুন", delete: "মুছে ফেলুন",
      edit: "সম্পাদনা করুন", send: "পাঠান", back: "ফিরে যান", next: "পরবর্তী", done: "সম্পন্ন",
      loading: "লোড হচ্ছে...", error: "ত্রুটি", success: "সফল", yes: "হ্যাঁ", no: "না",
      ok: "ঠিক আছে", close: "বন্ধ করুন", submit: "জমা দিন", confirm: "নিশ্চিত করুন",
      continue: "চালিয়ে যান", skip: "এড়িয়ে যান", retry: "পুনরায় চেষ্টা করুন",
      refresh: "রিফ্রেশ করুন", view: "দেখুন", share: "শেয়ার করুন", download: "ডাউনলোড করুন",
      upload: "আপলোড করুন", select: "নির্বাচন করুন", remove: "সরান", add: "যোগ করুন",
      update: "আপডেট করুন", apply: "প্রয়োগ করুন", filter: "ফিল্টার", sort: "সাজান",
      clear: "পরিষ্কার করুন", all: "সব", none: "কোনটিই নয়", name: "নাম"
    },
    auth: {
      welcome: "স্বাগতম", welcomeBack: "পুনরায় স্বাগতম", login: "লগইন", logout: "লগআউট",
      signup: "সাইন আপ", register: "নিবন্ধন করুন", email: "ইমেল", phone: "ফোন নম্বর",
      password: "পাসওয়ার্ড", confirmPassword: "পাসওয়ার্ড নিশ্চিত করুন",
      forgotPassword: "পাসওয়ার্ড ভুলে গেছেন?", resetPassword: "পাসওয়ার্ড রিসেট করুন",
      enterEmail: "আপনার ইমেল লিখুন", enterPhone: "আপনার ফোন নম্বর লিখুন",
      enterPassword: "আপনার পাসওয়ার্ড লিখুন", enterOTP: "OTP লিখুন",
      verifyOTP: "OTP যাচাই করুন", resendOTP: "OTP পুনরায় পাঠান",
      otpSent: "OTP সফলভাবে পাঠানো হয়েছে", loginSuccess: "লগইন সফল",
      registerSuccess: "নিবন্ধন সফল", loginAsGuest: "অতিথি হিসেবে চালিয়ে যান",
      alreadyHaveAccount: "ইতিমধ্যে অ্যাকাউন্ট আছে?", dontHaveAccount: "অ্যাকাউন্ট নেই?",
      fullName: "পুরো নাম", createAccount: "অ্যাকাউন্ট তৈরি করুন",
      termsAndConditions: "শর্তাবলী", privacyPolicy: "গোপনীয়তা নীতি",
      agreeToTerms: "আমি শর্তাবলীতে সম্মত", loginRequired: "লগইন প্রয়োজন",
      loginRequiredMessage: "পরামর্শ বৈশিষ্ট্যগুলি অ্যাক্সেস করতে দয়া করে লগইন করুন বা অতিথি হিসেবে চালিয়ে যান।",
      authenticationRequired: "প্রমাণীকরণ প্রয়োজন"
    }
  },
  ta: {
    // Tamil translations
    common: {
      search: "தேடு", cancel: "ரத்து செய்", save: "சேமிக்க", delete: "அழி",
      edit: "திருத்து", send: "அனுப்பு", back: "மீண்டும்", next: "அடுத்து", done: "முடிந்தது",
      loading: "ஏற்றுகிறது...", error: "பிழை", success: "வெற்றி", yes: "ஆம்", no: "இல்லை",
      ok: "சரி", close: "மூடு", submit: "சமர்ப்பிக்க", confirm: "உறுதிப்படுத்து",
      continue: "தொடர்க", skip: "தவிர்க்க", retry: "மீண்டும் முயற்சிக்கவும்",
      refresh: "புதுப்பிக்க", view: "பார்க்க", share: "பகிர்", download: "பதிவிறக்க",
      upload: "பதிவேற்று", select: "தேர்ந்தெடு", remove: "அகற்று", add: "சேர்",
      update: "புதுப்பிக்க", apply: "பயன்படுத்து", filter: "வடிகட்டி", sort: "வரிசைப்படுத்து",
      clear: "அழி", all: "அனைத்தும்", none: "எதுவுமில்லை", name: "பெயர்"
    },
    auth: {
      welcome: "வரவேற்கிறோம்", welcomeBack: "மீண்டும் வரவேற்கிறோம்", login: "உள்நுழைய",
      logout: "வெளியேறு", signup: "பதிவு செய்", register: "பதிவு செய்யவும்",
      email: "மின்னஞ்சல்", phone: "தொலைபேசி எண்", password: "கடவுச்சொல்",
      confirmPassword: "கடவுச்சொல்லை உறுதிப்படுத்தவும்",
      forgotPassword: "கடவுச்சொல் மறந்துவிட்டீர்களா?",
      resetPassword: "கடவுச்சொல்லை மீட்டமைக்கவும்",
      enterEmail: "உங்கள் மின்னஞ்சலை உள்ளிடவும்",
      enterPhone: "உங்கள் தொலைபேசி எண்ணை உள்ளிடவும்",
      enterPassword: "உங்கள் கடவுச்சொல்லை உள்ளிடவும்", enterOTP: "OTP உள்ளிடவும்",
      verifyOTP: "OTP சரிபார்க்கவும்", resendOTP: "OTP மீண்டும் அனுப்பு",
      otpSent: "OTP வெற்றிகரமாக அனுப்பப்பட்டது", loginSuccess: "உள்நுழைவு வெற்றி",
      registerSuccess: "பதிவு வெற்றி", loginAsGuest: "விருந்தினராக தொடரவும்",
      alreadyHaveAccount: "ஏற்கனவே கணக்கு உள்ளது?", dontHaveAccount: "கணக்கு இல்லையா?",
      fullName: "முழு பெயர்", createAccount: "கணக்கை உருவாக்கவும்",
      termsAndConditions: "விதிமுறைகள் மற்றும் நிபந்தனைகள்",
      privacyPolicy: "தனியுரிமை கொள்கை",
      agreeToTerms: "நான் விதிமுறைகள் மற்றும் நிபந்தனைகளுக்கு ஒப்புக்கொள்கிறேன்",
      loginRequired: "உள்நுழைவு தேவை",
      loginRequiredMessage: "ஆலோசனை அம்சங்களை அணுக தயவுசெய்து உள்நுழையவும் அல்லது விருந்தினராக தொடரவும்.",
      authenticationRequired: "அங்கீகாரம் தேவை"
    }
  }
};

// Apply translations to each language file
Object.keys(completeTranslations).forEach(lang => {
  const filePath = path.join(__dirname, `src/i18n/locales/${lang}.json`);
  const currentData = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  
  // Deep merge translations
  function deepMerge(target, source) {
    for (const key in source) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        target[key] = target[key] || {};
        deepMerge(target[key], source[key]);
      } else {
        target[key] = source[key];
      }
    }
    return target;
  }
  
  const updatedData = deepMerge(currentData, completeTranslations[lang]);
  fs.writeFileSync(filePath, JSON.stringify(updatedData, null, 2), 'utf8');
  console.log(`✓ Applied translations to ${lang}.json`);
});

console.log('\n✅ Translations applied successfully!');
