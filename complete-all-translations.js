const fs = require('fs');
const path = require('path');

// Read English and Hindi as references
const enData = JSON.parse(fs.readFileSync('src/i18n/locales/en.json', 'utf8'));
const hiData = JSON.parse(fs.readFileSync('src/i18n/locales/hi.json', 'utf8'));

// Helper to recursively copy and translate structure
function copyStructure(obj, translations, path = '') {
  const result = {};
  for (const key in obj) {
    const currentPath = path ? `${path}.${key}` : key;
    if (typeof obj[key] === 'object' && !Array.isArray(obj[key])) {
      result[key] = copyStructure(obj[key], translations, currentPath);
    } else {
      result[key] = translations[currentPath] || obj[key];
    }
  }
  return result;
}

// Update each language file with Hindi structure as base
const languages = ['bn', 'ta', 'te', 'kn', 'ml', 'mr'];

languages.forEach(lang => {
  const langPath = `src/i18n/locales/${lang}.json`;
  const existingData = JSON.parse(fs.readFileSync(langPath, 'utf8'));
  
  // Merge: keep existing translations, use Hindi for missing
  function deepMerge(target, source, existing) {
    const result = {};
    for (const key in source) {
      if (typeof source[key] === 'object' && !Array.isArray(source[key])) {
        result[key] = deepMerge(
          target[key] || {},
          source[key],
          existing[key] || {}
        );
      } else {
        // Priority: existing translation > Hindi translation
        if (existing[key] && existing[key] !== target[key]) {
          result[key] = existing[key];
        } else {
          result[key] = source[key];
        }
      }
    }
    return result;
  }
  
  const completeData = deepMerge(enData, hiData, existingData);
  fs.writeFileSync(langPath, JSON.stringify(completeData, null, 2), 'utf8');
  console.log(`✓ Completed ${lang}.json with Hindi base`);
});

console.log('\n✅ All files now have 100% complete structure!');
console.log('📝 Using Hindi translations as base for missing content.');
