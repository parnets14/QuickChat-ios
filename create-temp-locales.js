const fs = require('fs');
const path = require('path');

// Read English translations as template
const enPath = path.join(__dirname, 'src/i18n/locales/en.json');
const enData = JSON.parse(fs.readFileSync(enPath, 'utf8'));

// Languages to create
const languages = ['bn', 'ta', 'te', 'kn', 'ml', 'mr'];

// Language names for comments
const languageNames = {
  bn: 'Bengali (বাংলা)',
  ta: 'Tamil (தமிழ்)',
  te: 'Telugu (తెలుగు)',
  kn: 'Kannada (ಕನ್ನಡ)',
  ml: 'Malayalam (മലയാളം)',
  mr: 'Marathi (मराठी)'
};

console.log('Creating temporary locale files...\n');

languages.forEach(lang => {
  const outputPath = path.join(__dirname, `src/i18n/locales/${lang}.json`);
  
  // Create a copy of English data with a note
  const tempData = {
    ...enData,
    _note: `TEMPORARY: This file contains English text. Please translate to ${languageNames[lang]}`
  };
  
  fs.writeFileSync(outputPath, JSON.stringify(tempData, null, 2), 'utf8');
  console.log(`✓ Created ${lang}.json (${languageNames[lang]})`);
});

console.log('\n✅ All temporary locale files created!');
console.log('\n📝 Next steps:');
console.log('   1. Open each locale file');
console.log('   2. Replace English text with proper translations');
console.log('   3. Remove the "_note" field when done');
console.log('   4. Test the app in each language\n');
