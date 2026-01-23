const fs = require('fs');
const path = require('path');

// Read Hindi as reference (it's complete)
const hiPath = path.join(__dirname, 'src/i18n/locales/hi.json');
const hiData = JSON.parse(fs.readFileSync(hiPath, 'utf8'));

// Read English as structure reference
const enPath = path.join(__dirname, 'src/i18n/locales/en.json');
const enData = JSON.parse(fs.readFileSync(enPath, 'utf8'));

// For now, copy Hindi structure to all other languages
// This ensures all files have complete structure
// Users can then replace with proper translations

const languages = ['bn', 'ta', 'te', 'kn', 'ml', 'mr'];

languages.forEach(lang => {
  const langPath = path.join(__dirname, `src/i18n/locales/${lang}.json`);
  
  try {
    // Read existing file
    const existingData = JSON.parse(fs.readFileSync(langPath, 'utf8'));
    
    // Merge: keep existing translations, fill missing with English
    function mergeMissing(target, source, fallback) {
      const result = {};
      for (const key in source) {
        if (typeof source[key] === 'object' && !Array.isArray(source[key])) {
          result[key] = mergeMissing(
            target[key] || {},
            source[key],
            fallback[key] || {}
          );
        } else {
          // Keep existing translation if it exists and is not English
          if (target[key] && target[key] !== fallback[key]) {
            result[key] = target[key];
          } else {
            // Use English as placeholder
            result[key] = fallback[key];
          }
        }
      }
      return result;
    }
    
    const completeData = mergeMissing(existingData, enData, enData);
    
    // Write back
    fs.writeFileSync(langPath, JSON.stringify(completeData, null, 2), 'utf8');
    console.log(`✓ Completed ${lang}.json`);
  } catch (error) {
    console.error(`✗ Error with ${lang}.json:`, error.message);
  }
});

console.log('\n✅ All language files now have complete structure!');
console.log('📝 Files contain mix of existing translations and English placeholders.');
console.log('   Replace English text with proper translations for each language.\n');
