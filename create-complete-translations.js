const fs = require('fs');
const path = require('path');

// Read English as template
const enPath = path.join(__dirname, 'src/i18n/locales/en.json');
const enData = JSON.parse(fs.readFileSync(enPath, 'utf8'));

// Read Hindi as it's complete
const hiPath = path.join(__dirname, 'src/i18n/locales/hi.json');
const hiData = JSON.parse(fs.readFileSync(hiPath, 'utf8'));

// Function to merge objects deeply
function mergeDeep(target, source) {
  const output = Object.assign({}, target);
  if (isObject(target) && isObject(source)) {
    Object.keys(source).forEach(key => {
      if (isObject(source[key])) {
        if (!(key in target))
          Object.assign(output, { [key]: source[key] });
        else
          output[key] = mergeDeep(target[key], source[key]);
      } else {
        Object.assign(output, { [key]: source[key] });
      }
    });
  }
  return output;
}

function isObject(item) {
  return item && typeof item === 'object' && !Array.isArray(item);
}

// Update each language file
const languages = ['bn', 'ta', 'te', 'kn', 'ml', 'mr'];

languages.forEach(lang => {
  const langPath = path.join(__dirname, `src/i18n/locales/${lang}.json`);
  
  try {
    // Read existing translations
    const existingData = JSON.parse(fs.readFileSync(langPath, 'utf8'));
    
    // Merge with English structure to ensure all keys exist
    const completeData = mergeDeep(enData, existingData);
    
    // Write back
    fs.writeFileSync(langPath, JSON.stringify(completeData, null, 2), 'utf8');
    console.log(`✓ Updated ${lang}.json with complete structure`);
  } catch (error) {
    console.error(`✗ Error updating ${lang}.json:`, error.message);
  }
});

console.log('\n✅ All files updated with complete structure!');
console.log('📝 Note: Missing translations are filled with English text.');
console.log('   Please replace them with proper translations for each language.\n');
