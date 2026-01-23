const fs = require('fs');
const path = require('path');

// Read English template
const enPath = path.join(__dirname, 'src/i18n/locales/en.json');
const enData = JSON.parse(fs.readFileSync(enPath, 'utf8'));

// Complete translations for all languages
const translations = {
  bn: require('./src/i18n/locales/translations/bn-complete.json'),
  ta: require('./src/i18n/locales/translations/ta-complete.json'),
  te: require('./src/i18n/locales/translations/te-complete.json'),
  kn: require('./src/i18n/locales/translations/kn-complete.json'),
  ml: require('./src/i18n/locales/translations/ml-complete.json'),
  mr: require('./src/i18n/locales/translations/mr-complete.json')
};

// Write each language file
Object.keys(translations).forEach(lang => {
  const outputPath = path.join(__dirname, `src/i18n/locales/${lang}.json`);
  fs.writeFileSync(outputPath, JSON.stringify(translations[lang], null, 2), 'utf8');
  console.log(`✓ Generated ${lang}.json`);
});

console.log('\n✅ All translation files generated successfully!');
