import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

/**
 * Example component showing how to use translations in your app
 * 
 * Usage:
 * 1. Import useTranslation hook: import { useTranslation } from 'react-i18next';
 * 2. Get the t function: const { t } = useTranslation();
 * 3. Use t() to translate keys: t('common.search')
 * 
 * Translation keys are defined in src/i18n/locales/*.json files
 */
const TranslationExample = () => {
  const { t, i18n } = useTranslation();

  return (
    <View style={styles.container}>
      {/* Basic translation */}
      <Text style={styles.text}>{t('common.search')}</Text>
      
      {/* Nested translation keys */}
      <Text style={styles.text}>{t('auth.login')}</Text>
      <Text style={styles.text}>{t('chat.typeMessage')}</Text>
      
      {/* Current language */}
      <Text style={styles.text}>Current Language: {i18n.language}</Text>
      
      {/* Language name in native script */}
      <Text style={styles.text}>{t('languages.' + i18n.language)}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
  },
  text: {
    fontSize: 16,
    marginVertical: 5,
  },
});

export default TranslationExample;
