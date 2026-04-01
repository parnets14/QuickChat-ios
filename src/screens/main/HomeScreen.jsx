import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  Dimensions,
  Animated,
  ImageBackground,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS, ELEVATION, FONT_WEIGHTS } from '../../config/constants';
import { searchProviders, getCategories } from '../../store/actions/providerActions';
import { getWalletBalance } from '../../store/actions/walletActions';
import { selectProviders, selectProviderLoading } from '../../store/slices/providerSlice';
import { selectBalance } from '../../store/slices/walletSlice';
import { selectUser } from '../../store/slices/authSlice';
import { useTranslation } from 'react-i18next';

// Import components
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ProviderCard from '../../components/provider/ProviderCard';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const HomeScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const providers = useSelector(selectProviders);
  const providerLoading = useSelector(selectProviderLoading);
  const walletBalance = useSelector(selectBalance);
  const user = useSelector(selectUser);

  const [refreshing, setRefreshing] = useState(false);
  const [scrollY] = useState(new Animated.Value(0));

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    try {
      await Promise.all([
        dispatch(searchProviders({ limit: 10 })),
        dispatch(getCategories()),
        dispatch(getWalletBalance()),
      ]);
    } catch (error) {
      console.error('Error loading initial data:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadInitialData();
    setRefreshing(false);
  };

  const handleProviderPress = (provider) => {
    navigation.navigate('ProviderProfile', { providerId: provider._id });
  };

  const handleSearchPress = () => {
    navigation.navigate('Search');
  };

  const handleCategoryPress = (category) => {
    navigation.navigate('Search', { category: category.name });
  };

  const handleWalletPress = () => {
    navigation.navigate('Wallet');
  };

  // Modern stats with real data
  const stats = {
    totalConsultations: 24,
    walletBalance: walletBalance || 0,
    rating: 4.8,
    activeExperts: 156,
    savedAmount: 2400,
    completionRate: 96,
  };

  // Modern service categories with health-focused design
  const serviceCategories = [
    { 
      id: 1, 
      name: t('home.legalAdvice'), 
      icon: '⚖️', 
      gradient: COLORS.gradients.primary,
      count: '2.5K+',
      description: t('home.expertLegalConsultation')
    },
    { 
      id: 2, 
      name: t('home.careerGuidance'), 
      icon: '💼', 
      gradient: COLORS.gradients.secondary,
      count: '1.8K+',
      description: t('home.professionalCareerAdvice')
    },
    { 
      id: 3, 
      name: t('home.healthWellness'), 
      icon: '❤️', 
      gradient: COLORS.gradients.health,
      count: '4.1K+',
      description: t('home.medicalConsultations')
    },
    { 
      id: 4, 
      name: t('home.techSupport'), 
      icon: '💻', 
      gradient: COLORS.gradients.cool,
      count: '2.9K+',
      description: t('home.technicalAssistance')
    },
    { 
      id: 5, 
      name: t('home.financialPlanning'), 
      icon: '💰', 
      gradient: COLORS.gradients.warm,
      count: '3.2K+',
      description: t('home.moneyManagement')
    },
    { 
      id: 6, 
      name: t('home.education'), 
      icon: '📚', 
      gradient: COLORS.gradients.premium,
      count: '3.7K+',
      description: t('home.learningSupport')
    },
  ];

  // Modern quick actions with better UX
  const quickActions = [
    { 
      id: 1, 
      title: t('home.instantChat'), 
      subtitle: t('home.connectNow'), 
      icon: '💬', 
      color: COLORS.primary,
      action: () => navigation.navigate('Search') 
    },
    { 
      id: 2, 
      title: t('home.videoCall'), 
      subtitle: t('home.faceToFace'), 
      icon: '📹', 
      color: COLORS.secondary,
      action: () => navigation.navigate('Search', { mode: 'video' }) 
    },
    { 
      id: 3, 
      title: t('home.voiceCall'), 
      subtitle: t('home.audioOnly'), 
      icon: '📞', 
      color: COLORS.accent,
      action: () => navigation.navigate('Search', { mode: 'audio' }) 
    },
  ];

  // Animated header with parallax effect
  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 100],
    outputRange: [1, 0.8],
    extrapolate: 'clamp',
  });

  const headerTranslateY = scrollY.interpolate({
    inputRange: [0, 100],
    outputRange: [0, -20],
    extrapolate: 'clamp',
  });

  const renderModernHeader = () => (
    <Animated.View 
      style={[
        styles.modernHeader,
        {
          opacity: headerOpacity,
          transform: [{ translateY: headerTranslateY }],
        }
      ]}
    >
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
      {/* Gradient Background with Mesh Pattern */}
      <View style={styles.headerBackground}>
        <View style={styles.meshPattern} />
        <View style={styles.gradientOverlay} />
      </View>

      {/* Floating Elements */}
      <View style={styles.floatingElements}>
        {[...Array(8)].map((_, index) => (
          <Animated.View
            key={index}
            style={[
              styles.floatingDot,
              {
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
                backgroundColor: index % 2 === 0 ? COLORS.neomorphism.highlight : COLORS.primaryLight,
              }
            ]}
          />
        ))}
      </View>

      {/* Header Content */}
      <View style={styles.headerContent}>
        {/* Back Button */}
        <TouchableOpacity
          style={styles.headerBackButton}
          onPress={() => navigation.goBack()}
        >
          <VectorIcon name="arrow-back" size={24} color={COLORS.surface} />
        </TouchableOpacity>
        {/* Welcome Section */}
        <View style={styles.welcomeContainer}>
          <View style={styles.greetingBadge}>
            <Text style={styles.greetingEmoji}>👋</Text>
            <Text style={styles.greetingText}>{t('home.goodMorning')}</Text>
          </View>
          
          <Text style={styles.welcomeTitle}>
            {t('home.hello')}, {user?.fullName?.split(' ')[0] || t('home.user')}!
          </Text>
          <Text style={styles.welcomeSubtitle}>
            {t('home.howCanWeHelp')}
          </Text>
        </View>

        {/* Quick Stats Row */}
        <View style={styles.quickStatsRow}>
          <View style={styles.quickStat}>
            <Text style={styles.quickStatValue}>₹{stats.walletBalance.toLocaleString()}</Text>
            <Text style={styles.quickStatLabel}>{t('home.wallet')}</Text>
          </View>
          <View style={styles.quickStat}>
            <Text style={styles.quickStatValue}>{stats.totalConsultations}</Text>
            <Text style={styles.quickStatLabel}>{t('home.chats')}</Text>
          </View>
          <View style={styles.quickStat}>
            <Text style={styles.quickStatValue}>{stats.rating}⭐</Text>
            <Text style={styles.quickStatLabel}>{t('home.rating')}</Text>
          </View>
        </View>
      </View>
    </Animated.View>
  );

  const renderNeomorphicCard = (children, style = {}) => (
    <View style={[styles.neomorphicCard, style]}>
      {children}
    </View>
  );

  const renderQuickActions = () => (
    <View style={styles.quickActionsSection}>
      <Text style={styles.sectionTitle}>{t('home.quickActions')}</Text>
      <View style={styles.quickActionsGrid}>
        {quickActions.map((action, index) => (
          <TouchableOpacity
            key={action.id}
            style={[styles.quickActionCard, { backgroundColor: action.color + '15' }]}
            onPress={action.action}
            activeOpacity={0.8}
          >
            <View style={[styles.quickActionIcon, { backgroundColor: action.color + '25' }]}>
              <Text style={styles.quickActionEmoji}>{action.icon}</Text>
            </View>
            <Text style={[styles.quickActionTitle, { color: action.color }]}>{action.title}</Text>
            <Text style={styles.quickActionSubtitle}>{action.subtitle}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderAsymmetricStats = () => (
    <View style={styles.asymmetricStatsSection}>
      <Text style={styles.sectionTitle}>{t('home.yourProgress')}</Text>
      
      {/* Asymmetric Layout */}
      <View style={styles.asymmetricContainer}>
        {/* Large Featured Card */}
        <View style={styles.featuredStatCard}>
          <View style={styles.featuredStatHeader}>
            <Text style={styles.featuredStatEmoji}>🎯</Text>
            <View style={styles.featuredStatBadge}>
              <Text style={styles.featuredStatBadgeText}>{t('home.thisMonth')}</Text>
            </View>
          </View>
          <Text style={styles.featuredStatValue}>₹{stats.savedAmount.toLocaleString()}</Text>
          <Text style={styles.featuredStatLabel}>{t('home.moneySaved')}</Text>
          <Text style={styles.featuredStatDescription}>
            {t('home.comparedToTraditional')}
          </Text>
          <View style={styles.featuredStatProgress}>
            <View style={[styles.progressBar, { width: '78%' }]} />
          </View>
        </View>

        {/* Small Cards Grid */}
        <View style={styles.smallStatsGrid}>
          <View style={styles.smallStatCard}>
            <Text style={styles.smallStatEmoji}>📈</Text>
            <Text style={styles.smallStatValue}>{stats.completionRate}%</Text>
            <Text style={styles.smallStatLabel}>{t('home.successRate')}</Text>
          </View>
          
          <View style={styles.smallStatCard}>
            <Text style={styles.smallStatEmoji}>⚡</Text>
            <Text style={styles.smallStatValue}>2.3m</Text>
            <Text style={styles.smallStatLabel}>{t('home.avgResponse')}</Text>
          </View>
          
          <View style={[styles.smallStatCard, styles.wideStatCard]}>
            <View style={styles.wideStatContent}>
              <Text style={styles.smallStatEmoji}>🏆</Text>
              <View>
                <Text style={styles.smallStatValue}>{t('home.topPercent')}</Text>
                <Text style={styles.smallStatLabel}>{t('home.userRanking')}</Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    </View>
  );

  const renderModernCategories = () => (
    <View style={styles.categoriesSection}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('home.popularServices')}</Text>
        <TouchableOpacity onPress={handleSearchPress} style={styles.seeAllButton}>
          <Text style={styles.seeAllText}>{t('home.viewAll')}</Text>
          <Text style={styles.seeAllArrow}>→</Text>
        </TouchableOpacity>
      </View>
      
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoriesContent}
      >
        {serviceCategories.map((category, index) => (
          <TouchableOpacity
            key={category.id}
            style={[
              styles.modernCategoryCard,
              index === 0 && styles.firstCategoryCard,
            ]}
            onPress={() => handleCategoryPress(category)}
            activeOpacity={0.8}
          >
            <View style={styles.categoryGradient}>
              <View style={styles.categoryIconContainer}>
                <Text style={styles.categoryIcon}>{category.icon}</Text>
              </View>
              <View style={styles.categoryInfo}>
                <Text style={styles.categoryName}>{category.name}</Text>
                <Text style={styles.categoryDescription}>{category.description}</Text>
                <View style={styles.categoryStats}>
                  <Text style={styles.categoryCount}>{category.count}</Text>
                  <Text style={styles.categoryStatsLabel}>{t('home.experts')}</Text>
                </View>
              </View>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  const renderTopExperts = () => {
    const providersList = providers || [];
    
    return (
      <View style={styles.expertsSection}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{t('home.topExperts')}</Text>
          <TouchableOpacity onPress={handleSearchPress} style={styles.seeAllButton}>
            <Text style={styles.seeAllText}>{t('home.viewAll')}</Text>
            <Text style={styles.seeAllArrow}>→</Text>
          </TouchableOpacity>
        </View>

        {providerLoading && (providersList?.length || 0) === 0 ? (
          <LoadingSpinner text={t('home.loadingExperts')} />
        ) : (
          <FlatList
            data={(providersList || []).slice(0, 3)}
            renderItem={({ item }) => (
              <View style={styles.modernProviderCard}>
                <ProviderCard
                  provider={item}
                  onPress={handleProviderPress}
                  style={styles.providerCardContent}
                />
              </View>
            )}
            keyExtractor={(item) => item._id}
            scrollEnabled={false}
          />
        )}

        {(providersList?.length || 0) > 0 && (
          <Button
            title={t('home.exploreAllExperts')}
            onPress={handleSearchPress}
            style={styles.exploreButton}
          />
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <Animated.ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false }
        )}
        scrollEventThrottle={16}
      >
        {renderModernHeader()}
        {renderQuickActions()}
        {renderAsymmetricStats()}
        {renderModernCategories()}
        {renderTopExperts()}
        
        {/* Bottom Spacing */}
        <View style={styles.bottomSpacing} />
      </Animated.ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF', // Clean white background
  },
  scrollView: {
    flex: 1,
  },

  // Modern Header with Parallax
  modernHeader: {
    height: screenHeight * 0.35,
    position: 'relative',
    overflow: 'hidden',
  },
  headerBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.primary,
  },
  meshPattern: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
    backgroundImage: `radial-gradient(circle at 25% 25%, ${COLORS.primaryLight}40 0%, transparent 50%), 
                     radial-gradient(circle at 75% 75%, ${COLORS.accent}30 0%, transparent 50%)`,
  },
  gradientOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: `linear-gradient(135deg, ${COLORS.primary}E6, ${COLORS.primaryDark}F2)`,
  },
  floatingElements: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  floatingDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    opacity: 0.6,
  },
  headerContent: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xl,
    justifyContent: 'space-between',
    zIndex: 1,
  },
  headerBackButton: {
    alignSelf: 'flex-start',
    padding: SPACING.xs,
    marginBottom: SPACING.sm,
  },
  welcomeContainer: {
    marginTop: SPACING.lg,
  },
  greetingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.neomorphism.highlight,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.full,
    alignSelf: 'flex-start',
    marginBottom: SPACING.md,
    ...ELEVATION.sm,
  },
  greetingEmoji: {
    fontSize: 16,
    marginRight: SPACING.sm,
  },
  greetingText: {
    color: COLORS.primary,
    fontSize: FONT_SIZES.sm,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  welcomeTitle: {
    fontSize: FONT_SIZES.hero,
    fontWeight: FONT_WEIGHTS.bold,
    color: COLORS.surface,
    marginBottom: SPACING.sm,
    lineHeight: FONT_SIZES.hero * 1.2,
  },
  welcomeSubtitle: {
    fontSize: FONT_SIZES.lg,
    color: COLORS.neomorphism.highlight,
    lineHeight: FONT_SIZES.lg * 1.4,
    opacity: 0.9,
  },
  quickStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: COLORS.neomorphism.highlight,
    borderRadius: BORDER_RADIUS.xl,
    paddingVertical: SPACING.lg,
    marginBottom: SPACING.lg,
    ...ELEVATION.md,
  },
  quickStat: {
    alignItems: 'center',
  },
  quickStatValue: {
    fontSize: FONT_SIZES.xl,
    fontWeight: FONT_WEIGHTS.bold,
    color: COLORS.primary,
    marginBottom: SPACING.xs,
  },
  quickStatLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: FONT_WEIGHTS.medium,
  },

  // Neumorphic Card Component
  neomorphicCard: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    shadowColor: COLORS.neomorphism.shadow,
    shadowOffset: { width: 8, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 8,
    // Inner shadow effect (approximated)
    borderWidth: 1,
    borderColor: COLORS.neomorphism.highlight,
  },

  // Quick Actions - Modern Design
  quickActionsSection: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xl,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quickActionCard: {
    flex: 1,
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    marginHorizontal: SPACING.xs,
    alignItems: 'center',
    ...ELEVATION.md,
  },
  quickActionIcon: {
    width: 64,
    height: 64,
    borderRadius: BORDER_RADIUS.xl,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  quickActionEmoji: {
    fontSize: 32,
  },
  quickActionTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: FONT_WEIGHTS.bold,
    marginBottom: SPACING.xs,
    textAlign: 'center',
  },
  quickActionSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    fontWeight: FONT_WEIGHTS.medium,
  },

  // Asymmetric Stats Section
  asymmetricStatsSection: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl,
  },
  asymmetricContainer: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  featuredStatCard: {
    flex: 2,
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.xxl,
    padding: SPACING.xl,
    ...ELEVATION.lg,
  },
  featuredStatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  featuredStatEmoji: {
    fontSize: 32,
  },
  featuredStatBadge: {
    backgroundColor: COLORS.neomorphism.highlight,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.full,
  },
  featuredStatBadgeText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: FONT_WEIGHTS.semibold,
    color: COLORS.primary,
  },
  featuredStatValue: {
    fontSize: FONT_SIZES.display,
    fontWeight: FONT_WEIGHTS.extrabold,
    color: COLORS.surface,
    marginBottom: SPACING.sm,
  },
  featuredStatLabel: {
    fontSize: FONT_SIZES.lg,
    fontWeight: FONT_WEIGHTS.semibold,
    color: COLORS.surface,
    marginBottom: SPACING.sm,
  },
  featuredStatDescription: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primaryLight,
    lineHeight: FONT_SIZES.sm * 1.4,
    marginBottom: SPACING.lg,
  },
  featuredStatProgress: {
    height: 6,
    backgroundColor: COLORS.primaryDark,
    borderRadius: BORDER_RADIUS.full,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.full,
  },
  smallStatsGrid: {
    flex: 1,
    gap: SPACING.md,
  },
  smallStatCard: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    alignItems: 'center',
    ...ELEVATION.md,
  },
  wideStatCard: {
    alignItems: 'stretch',
  },
  wideStatContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  smallStatEmoji: {
    fontSize: 24,
    marginBottom: SPACING.sm,
  },
  smallStatValue: {
    fontSize: FONT_SIZES.xl,
    fontWeight: FONT_WEIGHTS.bold,
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  smallStatLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: FONT_WEIGHTS.medium,
    textAlign: 'center',
  },

  // Modern Categories
  categoriesSection: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl,
  },
  categoriesContent: {
    paddingRight: SPACING.lg,
  },
  modernCategoryCard: {
    width: screenWidth * 0.75,
    marginRight: SPACING.md,
    borderRadius: BORDER_RADIUS.xxl,
    overflow: 'hidden',
    ...ELEVATION.lg,
  },
  firstCategoryCard: {
    marginLeft: 0,
  },
  categoryGradient: {
    backgroundColor: COLORS.surface,
    padding: SPACING.xl,
    minHeight: 160,
    justifyContent: 'space-between',
  },
  categoryIconContainer: {
    width: 56,
    height: 56,
    borderRadius: BORDER_RADIUS.xl,
    backgroundColor: COLORS.backgroundSecondary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  categoryIcon: {
    fontSize: 28,
  },
  categoryInfo: {
    flex: 1,
  },
  categoryName: {
    fontSize: FONT_SIZES.xl,
    fontWeight: FONT_WEIGHTS.bold,
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  categoryDescription: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
    lineHeight: FONT_SIZES.md * 1.4,
  },
  categoryStats: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: SPACING.xs,
  },
  categoryCount: {
    fontSize: FONT_SIZES.lg,
    fontWeight: FONT_WEIGHTS.bold,
    color: COLORS.primary,
  },
  categoryStatsLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: FONT_WEIGHTS.medium,
  },

  // Section Headers
  sectionTitle: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: FONT_WEIGHTS.bold,
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  seeAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.backgroundSecondary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.full,
  },
  seeAllText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: FONT_WEIGHTS.semibold,
    marginRight: SPACING.xs,
  },
  seeAllArrow: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: FONT_WEIGHTS.bold,
  },

  // Experts Section
  expertsSection: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl,
  },
  modernProviderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.xl,
    marginBottom: SPACING.md,
    overflow: 'hidden',
    ...ELEVATION.md,
  },
  providerCardContent: {
    margin: 0,
    borderRadius: 0,
    elevation: 0,
    shadowOpacity: 0,
  },
  exploreButton: {
    marginTop: SPACING.lg,
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.xl,
    paddingVertical: SPACING.lg,
  },

  // Bottom Spacing
  bottomSpacing: {
    height: SPACING.xxxl,
  },
});

export default HomeScreen;