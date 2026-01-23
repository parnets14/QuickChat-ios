# Internationalization (i18n) Guide

This app supports multiple Indian languages using `i18next` and `react-i18next`.

## Supported Languages

- 🇮🇳 English (en)
- 🇮🇳 हिंदी (hi)
- 🇮🇳 ಕನ್ನಡ (kn)
- 🇮🇳 தமிழ் (ta)
- 🇮🇳 తెలుగు (te)
- 🇮🇳 മലയാളം (ml)
- 🇮🇳 বাংলা (bn)
- 🇮🇳 मराठी (mr)

## How to Use Translations in Your Components

### 1. Import the hook
```javascript
import { useTranslation } from 'react-i18next';
```

### 2. Use the hook in your component
```javascript
const MyComponent = () => {
  const { t, i18n } = useTranslation();
  
  return (
    <View>
      <Text>{t('common.search')}</Text>
      <Text>{t('auth.login')}</Text>
      <Text>{t('chat.typeMessage')}</Text>
    </View>
  );
};
```

### 3. Change language programmatically
```javascript
const changeLanguage = async (languageCode) => {
  await i18n.changeLanguage(languageCode);
};

// Example: Change to Hindi
changeLanguage('hi');
```

### 4. Get current language
```javascript
const { i18n } = useTranslation();
const currentLanguage = i18n.language; // 'en', 'hi', 'kn', etc.
```

## Translation File Structure

Translation files are located in `src/i18n/locales/`:
- `en.json` - English
- `hi.json` - Hindi
- `kn.json` - Kannada
- `ta.json` - Tamil
- `te.json` - Telugu
- `ml.json` - Malayalam
- `bn.json` - Bengali
- `mr.json` - Marathi

### Example Translation File Structure
```json
{
  "common": {
    "search": "Search",
    "cancel": "Cancel",
    "save": "Save"
  },
  "auth": {
    "login": "Login",
    "logout": "Logout"
  },
  "chat": {
    "typeMessage": "Type a message..."
  }
}
```

## Adding New Translations

1. Open the appropriate language file in `src/i18n/locales/`
2. Add your new key-value pair following the existing structure
3. Add the same key to ALL language files (translate the value)
4. Use the key in your component with `t('category.key')`

Example:
```json
// In en.json
{
  "settings": {
    "theme": "Theme",
    "darkMode": "Dark Mode"
  }
}

// In hi.json
{
  "settings": {
    "theme": "थीम",
    "darkMode": "डार्क मोड"
  }
}
```

Then use in component:
```javascript
<Text>{t('settings.theme')}</Text>
<Text>{t('settings.darkMode')}</Text>
```

## Language Selector Component

The app includes a `LanguageSelector` component that displays a modal with all available languages. Users can:
- See all supported languages with their native scripts
- Select their preferred language
- See a checkmark next to the currently selected language

The selected language is automatically saved to AsyncStorage and persists across app restarts.

## Best Practices

1. **Always use translation keys** - Never hardcode text in your components
2. **Keep keys organized** - Group related translations under common categories
3. **Use descriptive keys** - Make keys self-explanatory (e.g., `auth.forgotPassword` not `auth.fp`)
4. **Maintain consistency** - Use the same key structure across all language files
5. **Test all languages** - Verify that text displays correctly in all supported languages
6. **Handle long text** - Some languages may have longer translations, ensure your UI can accommodate them

## Common Translation Categories

- `common` - Shared UI elements (buttons, labels, etc.)
- `auth` - Authentication screens
- `chat` - Chat-related text
- `consultation` - Consultation features
- `settings` - Settings screen
- `languages` - Language names in native scripts
- `errors` - Error messages
- `validation` - Form validation messages

## Troubleshooting

### Translations not showing
- Check that you've imported and initialized i18n in App.jsx
- Verify the translation key exists in all language files
- Check console for any i18n errors

### Language not persisting
- Ensure AsyncStorage is properly installed
- Check that the language detector is configured correctly

### Missing translations
- If a key is missing, i18n will fall back to English (fallbackLng: 'en')
- Add the missing key to the appropriate language file
