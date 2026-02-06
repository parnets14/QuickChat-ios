import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Animated,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import LinearGradient from '../../components/common/LinearGradient';
import VectorIcon from '../../components/common/VectorIcon';
import { applyStatusBarConfig } from '../../utils/statusBar';

const LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇬🇧', gradient: [COLORS.primary, '#764ba2'] },
  { code: 'hi', name: 'Hindi', nativeName: 'हिंदी', flag: '🇮🇳', gradient: ['#f093fb', '#f5576c'] },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', flag: '🇮🇳', gradient: ['#4facfe', '#00f2fe'] },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', flag: '🇮🇳', gradient: ['#43e97b', '#38f9d7'] },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', flag: '🇮🇳', gradient: ['#fa709a', '#fee140'] },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', flag: '🇮🇳', gradient: ['#30cfd0', '#330867'] },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', flag: '🇮🇳', gradient: ['#a8edea', '#fed6e3'] },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', flag: '🇮🇳', gradient: ['#ff9a9e', '#fecfef'] },
];

const SettingsScreen = ({ navigation }) => {
  const { t, i18n } = useTranslation();
  const scaleAnim = React.useRef(new Animated.Value(1)).current;

  // Apply status bar configuration when component mounts
  React.useEffect(() => {
    applyStatusBarConfig('primary');
  }, []);

  const handleLanguageChange = async (languageCode) => {
    try {
      // Animate selection
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 0.95,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
      ]).start();

      console.log('🌐 Changing language to:', languageCode);
      await i18n.changeLanguage(languageCode);
      console.log('✅ Language changed successfully to:', languageCode);
      
      // Navigate back after language change
      setTimeout(() => {
        navigation.goBack();
      }, 400);
    } catch (error) {
      console.error('❌ Error changing language:', error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar 
            barStyle="light-content" 
            backgroundColor={COLORS.primary} 
            translucent={false}
          />
      {/* Enhanced Header with Gradient */}
      <LinearGradient
        colors={[COLORS.primary, '#764ba2']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.headerGradient}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}>
            <VectorIcon name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <VectorIcon name="language" size={24} color="#FFFFFF" style={styles.headerIcon} />
            <Text style={styles.headerTitle}>{t('settings.selectLanguage') || 'Select Language'}</Text>
          </View>
          <View style={styles.placeholder} />
        </View>
      </LinearGradient>

      <ScrollView 
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Enhanced Subtitle with Icon */}
        <View style={styles.subtitleContainer}>
          <VectorIcon name="globe" size={20} color={COLORS.primary} />
          <Text style={styles.subtitle}>
            {'Choose your preferred language'}
          </Text>
        </View>

        {/* Language Grid */}
        <View style={styles.languageGrid}>
          {LANGUAGES.map((language) => {
            const isSelected = i18n.language === language.code;
            return (
              <Animated.View
                key={language.code}
                style={[
                  styles.cardWrapper,
                  { 
                    transform: [{ scale: isSelected ? scaleAnim : 1 }],
                    opacity: 1,
                  }
                ]}
              >
                <TouchableOpacity
                  style={[
                    styles.languageCard,
                    isSelected && styles.selectedCard,
                  ]}
                  onPress={() => handleLanguageChange(language.code)}
                  activeOpacity={0.8}
                >
                  {isSelected && (
                    <LinearGradient
                      colors={language.gradient}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.selectedGradient}
                    />
                  )}
                  
                  <View style={styles.cardContent}>
                    <View style={[
                      styles.flagContainer,
                      isSelected && styles.selectedFlagContainer
                    ]}>
                      <Text style={styles.flag}>{language.flag}</Text>
                    </View>
                    
                    <Text
                      style={[
                        styles.languageName,
                        isSelected && styles.selectedText,
                      ]}
                      numberOfLines={1}
                    >
                      {language.nativeName}
                    </Text>
                    
                    <Text
                      style={[
                        styles.languageSubtext,
                        isSelected && styles.selectedSubtext,
                      ]}
                      numberOfLines={1}
                    >
                      {language.name}
                    </Text>

                    {isSelected && (
                      <View style={styles.checkmarkBadge}>
                        <VectorIcon name="checkmark" size={16} color="#FFFFFF" />
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              </Animated.View>
            );
          })}
        </View>

        {/* Footer Info */}
        <View style={styles.footerInfo}>
          <VectorIcon name="information-circle" size={18} color="#1BB4AD" />
          <Text style={styles.footerText}>
            Language will be applied immediately across the app
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FD',
  },
  headerGradient: {
    elevation: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIcon: {
    marginRight: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  subtitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 24,
    paddingHorizontal: 16,
  },
  subtitle: {
    fontSize: 15,
    color: '#6B7280',
    textAlign: 'center',
    fontWeight: '500',
  },
  languageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  cardWrapper: {
    width: '48.5%',
    marginBottom: 16,
  },
  languageCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 140,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    borderWidth: 2,
    borderColor: '#F3F4F6',
    position: 'relative',
    overflow: 'hidden',
  },
  selectedCard: {
    borderColor: 'transparent',
    elevation: 8,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.25,
    shadowRadius: 12,
  },
  selectedGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.95,
  },
  cardContent: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  flagContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  selectedFlagContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    elevation: 4,
  },
  flag: {
    fontSize: 36,
  },
  languageName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 4,
    letterSpacing: 0.3,
  },
  selectedText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  languageSubtext: {
    fontSize: 12,
    fontWeight: '500',
    color: '#9CA3AF',
    textAlign: 'center',
  },
  selectedSubtext: {
    color: 'rgba(255, 255, 255, 0.9)',
  },
  checkmarkBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.success,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: COLORS.success,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  footerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 32,
    paddingHorizontal: 24,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  footerText: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    flex: 1,
    fontWeight: '500',
  },
});

export default SettingsScreen;
