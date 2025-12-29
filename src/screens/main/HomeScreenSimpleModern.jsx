import React, { useEffect, useState, useRef } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS } from '../../config/constants';
import { searchProviders, getCategories } from '../../store/actions/providerActions';
import { getWalletBalance } from '../../store/actions/walletActions';
import { selectProviders, selectProviderLoading } from '../../store/slices/providerSlice';
import { selectBalance } from '../../store/slices/walletSlice';
import { selectUser } from '../../store/slices/authSlice';

// Import components
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ProviderCard from '../../components/provider/ProviderCard';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const HomeScreenSimpleModern = ({ navigation }) => {
  const dispatch = useDispatch();
  const providers = useSelector(selectProviders);
  const providerLoading = useSelector(selectProviderLoading);
  const walletBalance = useSelector(selectBalance);
  const user = useSelector(selectUser);

  const [refreshing, setRefreshing] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    loadInitialData();
    // Start entrance animations
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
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

  // Stats data
  const stats = {
    totalConsultations: 24,
    walletBalance: walletBalance || 0,
    rating: 4.8,
    activeExperts: 156,
  };

  // Modern service categories with beautiful colors
  const serviceCategories = [
    { 
      id: 1, 
      name: 'Legal Advice', 
      icon: '⚖️', 
      color: '#6366F1',
      lightColor: '#EEF2FF',
      count: '2.5K+',
      description: 'Expert legal consultation'
    },
    { 
      id: 2, 
      name: 'Career Guidance', 
      icon: '💼', 
      color: '#EC4899',
      lightColor: '#FDF2F8',
      count: '1.8K+',
      description: 'Professional career advice'
    },
    { 
      id: 3, 
      name: 'Health & Wellness', 
      icon: '❤️', 
      color: '#06D6A0',
      lightColor: '#ECFDF5',
      count: '4.1K+',
      description: 'Health & wellness support'
    },
    { 
      id: 4, 
      name: 'Tech Support', 
      icon: '💻', 
      color: '#8B5CF6',
      lightColor: '#F3E8FF',
      count: '2.9K+',
      description: 'Technical assistance'
    },
    { 
      id: 5, 
      name: 'Financial Planning', 
      icon: '💰', 
      color: '#F59E0B',
      lightColor: '#FFFBEB',
      count: '3.2K+',
      description: 'Financial guidance'
    },
    { 
      id: 6, 
      name: 'Education', 
      icon: '📚', 
      color: '#3B82F6',
      lightColor: '#EBF8FF',
      count: '3.7K+',
      description: 'Learning & tutoring'
    },
  ];

  // Quick actions
  const quickActions = [
    { 
      id: 1, 
      title: 'Quick Chat', 
      subtitle: 'Instant messaging', 
      icon: '💬', 
      color: '#6366F1',
      action: () => navigation.navigate('Search', { mode: 'chat' })
    },
    { 
      id: 2, 
      title: 'Video Call', 
      subtitle: 'Face-to-face chat', 
      icon: '📹', 
      color: '#EC4899',
      action: () => navigation.navigate('Search', { mode: 'video' })
    },
    { 
      id: 3, 
      title: 'Audio Call', 
      subtitle: 'Voice consultation', 
      icon: '📞', 
      color: '#06D6A0',
      action: () => navigation.navigate('Search', { mode: 'audio' })
    },
  ];

  const renderModernHero = () => (
    <View style={styles.heroContainer}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
      {/* Modern gradient background simulation */}
      <View style={styles.heroBackground}>
        <View style={[styles.gradientLayer1]} />
        <View style={[styles.gradientLayer2]} />
        <View style={[styles.gradientLayer3]} />
      </View>

      <Animated.View 
        style={[
          styles.heroContent,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          }
        ]}
      >
        {/* Modern greeting card */}
        <View style={styles.greetingCard}>
          <View style={styles.avatarContainer}>
            <Text style={styles.avatarEmoji}>👋</Text>
          </View>
          <View style={styles.greetingText}>
            <Text style={styles.welcomeText}>Welcome back,</Text>
            <Text style={styles.userName}>{user?.fullName?.split(' ')[0] || 'User'}!</Text>
          </View>
          <View style={styles.notificationBadge}>
            <Text style={styles.badgeText}>3</Text>
          </View>
        </View>

        {/* Modern tagline */}
        <Text style={styles.heroTagline}>
          Connect with verified experts instantly
        </Text>

        {/* Achievement badges */}
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          style={styles.achievementContainer}
          contentContainerStyle={styles.achievementContent}
        >
          {[
            { icon: '🔥', label: 'Streak Master', value: '5 days', color: '#EF4444' },
            { icon: '⚡', label: 'Quick Learner', value: '24 chats', color: '#06D6A0' },
            { icon: '💎', label: 'Top Rated', value: '4.8★', color: '#3B82F6' },
            { icon: '🎯', label: 'Goal Crusher', value: 'Level 3', color: '#8B5CF6' },
          ].map((badge, index) => (
            <Animated.View
              key={index}
              style={[
                styles.achievementBadge,
                { backgroundColor: badge.color + '20', borderColor: badge.color + '40' }
              ]}
            >
              <Text style={styles.badgeIcon}>{badge.icon}</Text>
              <View>
                <Text style={styles.badgeLabel}>{badge.label}</Text>
                <Text style={styles.badgeValue}>{badge.value}</Text>
              </View>
            </Animated.View>
          ))}
        </ScrollView>
      </Animated.View>
    </View>
  );

  const renderModernStats = () => (
    <View style={styles.statsContainer}>
      <Text style={styles.sectionTitle}>Your Journey</Text>
      <View style={styles.statsGrid}>
        {[
          { 
            icon: '💬', 
            label: 'Total Chats', 
            value: stats.totalConsultations, 
            color: '#6366F1',
            lightColor: '#EEF2FF',
            progress: 75 
          },
          { 
            icon: '💰', 
            label: 'Wallet', 
            value: `₹${stats.walletBalance.toLocaleString()}`, 
            color: '#EC4899',
            lightColor: '#FDF2F8',
            progress: 45,
            onPress: handleWalletPress
          },
          { 
            icon: '⭐', 
            label: 'Rating', 
            value: stats.rating, 
            color: '#F59E0B',
            lightColor: '#FFFBEB',
            progress: 96 
          },
          { 
            icon: '👥', 
            label: 'Experts', 
            value: stats.activeExperts, 
            color: '#06D6A0',
            lightColor: '#ECFDF5',
            progress: 85 
          },
        ].map((stat, index) => (
          <TouchableOpacity
            key={index}
            style={[styles.statCard, { backgroundColor: stat.lightColor }]}
            onPress={stat.onPress}
            activeOpacity={0.8}
          >
            <View style={[styles.statIcon, { backgroundColor: stat.color + '20' }]}>
              <Text style={styles.statEmoji}>{stat.icon}</Text>
            </View>
            
            <Text style={styles.statValue}>{stat.value}</Text>
            <Text style={styles.statLabel}>{stat.label}</Text>
            
            {/* Progress bar */}
            <View style={styles.progressContainer}>
              <View style={[styles.progressBar, { width: `${stat.progress}%`, backgroundColor: stat.color }]} />
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderQuickActions = () => (
    <View style={styles.quickActionsContainer}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.aiIndicator}>
          <Text style={styles.aiText}>✨ Smart</Text>
        </View>
      </View>
      
      <View style={styles.quickActionsGrid}>
        {quickActions.map((action, index) => (
          <TouchableOpacity
            key={action.id}
            style={[styles.quickActionCard, { backgroundColor: action.color + '10' }]}
            onPress={action.action}
            activeOpacity={0.8}
          >
            <View style={[styles.actionIcon, { backgroundColor: action.color + '20' }]}>
              <Text style={styles.actionEmoji}>{action.icon}</Text>
            </View>
            <Text style={styles.actionTitle}>{action.title}</Text>
            <Text style={styles.actionSubtitle}>{action.subtitle}</Text>
            
            {/* Bottom accent */}
            <View style={[styles.actionAccent, { backgroundColor: action.color }]} />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderModernCategories = () => (
    <View style={styles.categoriesContainer}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Expert Services</Text>
        <TouchableOpacity onPress={handleSearchPress}>
          <Text style={styles.seeAllText}>Explore All →</Text>
        </TouchableOpacity>
      </View>
      
      <FlatList
        data={serviceCategories}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoriesContent}
        renderItem={({ item, index }) => (
          <TouchableOpacity
            style={[styles.categoryCard, { backgroundColor: item.lightColor }]}
            onPress={() => handleCategoryPress(item)}
            activeOpacity={0.8}
          >
            <View style={[styles.categoryIcon, { backgroundColor: item.color + '20' }]}>
              <Text style={styles.categoryEmoji}>{item.icon}</Text>
            </View>
            
            <Text style={styles.categoryName}>{item.name}</Text>
            <Text style={styles.categoryDescription}>{item.description}</Text>
            <Text style={[styles.categoryCount, { color: item.color }]}>{item.count} experts</Text>
            
            {/* Accent line */}
            <View style={[styles.categoryAccent, { backgroundColor: item.color }]} />
          </TouchableOpacity>
        )}
        keyExtractor={(item) => item.id.toString()}
      />
    </View>
  );

  const renderTopExperts = () => {
    const providersList = providers || [];
    
    return (
      <View style={styles.expertsContainer}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Featured Experts</Text>
          <TouchableOpacity onPress={handleSearchPress}>
            <Text style={styles.seeAllText}>View All →</Text>
          </TouchableOpacity>
        </View>

        {providerLoading && (providersList?.length || 0) === 0 ? (
          <LoadingSpinner text="Loading experts..." />
        ) : (
          <FlatList
            data={(providersList || []).slice(0, 5)}
            renderItem={({ item }) => (
              <View style={styles.expertCardWrapper}>
                <ProviderCard
                  provider={item}
                  onPress={handleProviderPress}
                  style={styles.modernProviderCard}
                />
              </View>
            )}
            keyExtractor={(item) => item._id}
            scrollEnabled={false}
          />
        )}

        {(providersList?.length || 0) > 0 && (
          <Button
            title="Discover More Experts"
            onPress={handleSearchPress}
            variant="outline"
            style={styles.viewAllButton}
          />
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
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
      >
        {renderModernHero()}
        {renderModernStats()}
        {renderQuickActions()}
        {renderModernCategories()}
        {renderTopExperts()}
        
        {/* Bottom spacing for tab bar */}
        <View style={styles.bottomSpacing} />
      </ScrollView>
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

  // Modern Hero Section
  heroContainer: {
    height: screenHeight * 0.4,
    position: 'relative',
    overflow: 'hidden',
  },
  heroBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.primary,
  },
  gradientLayer1: {
    position: 'absolute',
    top: -50,
    right: -50,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  gradientLayer2: {
    position: 'absolute',
    bottom: 50,
    left: -30,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  gradientLayer3: {
    position: 'absolute',
    top: 100,
    left: screenWidth * 0.7,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  heroContent: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xl,
    justifyContent: 'center',
    zIndex: 10,
  },

  // Greeting Card
  greetingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  avatarContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  avatarEmoji: {
    fontSize: 24,
  },
  greetingText: {
    flex: 1,
  },
  welcomeText: {
    fontSize: FONT_SIZES.sm,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '500',
  },
  userName: {
    fontSize: FONT_SIZES.xl,
    color: '#ffffff',
    fontWeight: 'bold',
  },
  notificationBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: {
    color: '#ffffff',
    fontSize: FONT_SIZES.xs,
    fontWeight: 'bold',
  },

  heroTagline: {
    fontSize: FONT_SIZES.lg,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
    marginBottom: SPACING.xl,
    lineHeight: 24,
  },

  // Achievement Badges
  achievementContainer: {
    marginTop: SPACING.md,
  },
  achievementContent: {
    paddingRight: SPACING.lg,
  },
  achievementBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    marginRight: SPACING.md,
    borderWidth: 1,
  },
  badgeIcon: {
    fontSize: 20,
    marginRight: SPACING.sm,
  },
  badgeLabel: {
    color: '#ffffff',
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
  },
  badgeValue: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: FONT_SIZES.xs,
  },

  // Stats Section
  statsContainer: {
    padding: SPACING.lg,
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: BORDER_RADIUS.xxl,
    borderTopRightRadius: BORDER_RADIUS.xxl,
    marginTop: -SPACING.xl,
    zIndex: 5,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statCard: {
    width: (screenWidth - SPACING.lg * 3) / 2,
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  statIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  statEmoji: {
    fontSize: 28,
  },
  statValue: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  statLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  progressContainer: {
    width: '100%',
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 2,
  },

  // Quick Actions
  quickActionsContainer: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  aiIndicator: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.full,
  },
  aiText: {
    color: '#ffffff',
    fontSize: FONT_SIZES.xs,
    fontWeight: 'bold',
  },
  quickActionsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quickActionCard: {
    flex: 1,
    marginHorizontal: SPACING.xs,
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  actionIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  actionEmoji: {
    fontSize: 28,
  },
  actionTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
    textAlign: 'center',
  },
  actionSubtitle: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  actionAccent: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    borderBottomLeftRadius: BORDER_RADIUS.xl,
    borderBottomRightRadius: BORDER_RADIUS.xl,
  },

  // Categories
  categoriesContainer: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
  },
  seeAllText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '600',
  },
  categoriesContent: {
    paddingRight: SPACING.lg,
  },
  categoryCard: {
    width: 160,
    height: 180,
    marginRight: SPACING.md,
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  categoryIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  categoryEmoji: {
    fontSize: 24,
  },
  categoryName: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  categoryDescription: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
    flex: 1,
  },
  categoryCount: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
  },
  categoryAccent: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 4,
    height: 40,
    borderTopRightRadius: BORDER_RADIUS.xl,
    borderBottomRightRadius: BORDER_RADIUS.md,
  },

  // Experts Section
  expertsContainer: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
  },
  expertCardWrapper: {
    marginBottom: SPACING.md,
    borderRadius: BORDER_RADIUS.xl,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  modernProviderCard: {
    borderRadius: BORDER_RADIUS.xl,
  },
  viewAllButton: {
    marginTop: SPACING.md,
    borderRadius: BORDER_RADIUS.xl,
  },

  bottomSpacing: {
    height: 100,
  },
});

export default HomeScreenSimpleModern;