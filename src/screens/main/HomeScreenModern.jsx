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
import LinearGradient from '../../components/common/LinearGradient';
import VectorIcon from '../../components/common/VectorIcon';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const HomeScreenModern = ({ navigation }) => {
  const dispatch = useDispatch();
  const providers = useSelector(selectProviders);
  const providerLoading = useSelector(selectProviderLoading);
  const walletBalance = useSelector(selectBalance);
  const user = useSelector(selectUser);

  const [refreshing, setRefreshing] = useState(false);
  const scrollY = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  useEffect(() => {
    loadInitialData();
    // Start entrance animations
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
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

  // 2024 Design Trends Data
  const stats = {
    totalConsultations: 24,
    walletBalance: walletBalance || 0,
    rating: 4.8,
    activeExperts: 156,
  };

  // Modern 3D-style service categories with iridescent colors
  const serviceCategories = [
    { 
      id: 1, 
      name: 'Legal Advice', 
      icon: '⚖️', 
      gradient: [COLORS.primary, COLORS.secondary],
      count: '2.5K+',
      description: 'Expert legal consultation'
    },
    { 
      id: 2, 
      name: 'Career Guidance', 
      icon: '💼', 
      gradient: ['#f093fb', '#f5576c'],
      count: '1.8K+',
      description: 'Professional career advice'
    },
    { 
      id: 3, 
      name: 'Health & Wellness', 
      icon: '❤️', 
      gradient: ['#4facfe', '#00f2fe'],
      count: '4.1K+',
      description: 'Health & wellness support'
    },
    { 
      id: 4, 
      name: 'Tech Support', 
      icon: '💻', 
      gradient: ['#43e97b', '#38f9d7'],
      count: '2.9K+',
      description: 'Technical assistance'
    },
    { 
      id: 5, 
      name: 'Financial Planning', 
      icon: '💰', 
      gradient: ['#fa709a', '#fee140'],
      count: '3.2K+',
      description: 'Financial guidance'
    },
    { 
      id: 6, 
      name: 'Education', 
      icon: '📚', 
      gradient: ['#a8edea', '#fed6e3'],
      count: '3.7K+',
      description: 'Learning & tutoring'
    },
  ];

  // AI-powered quick actions with gamification
  const quickActions = [
    { 
      id: 1, 
      title: 'AI Match', 
      subtitle: 'Smart expert matching', 
      icon: '🤖', 
      gradient: [COLORS.primary, COLORS.secondary],
      action: () => navigation.navigate('Search', { aiMatch: true })
    },
    { 
      id: 2, 
      title: 'Video Call', 
      subtitle: 'Face-to-face chat', 
      icon: '📹', 
      gradient: ['#f093fb', '#f5576c'],
      action: () => navigation.navigate('Search', { mode: 'video' })
    },
    { 
      id: 3, 
      title: 'Quick Chat', 
      subtitle: 'Instant messaging', 
      icon: '💬', 
      gradient: ['#4facfe', '#00f2fe'],
      action: () => navigation.navigate('Search', { mode: 'chat' })
    },
  ];

  // Animated header with parallax effect
  const headerTranslateY = scrollY.interpolate({
    inputRange: [0, 200],
    outputRange: [0, -100],
    extrapolate: 'clamp',
  });

  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 200],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const renderModernHero = () => (
    <Animated.View 
      style={[
        styles.heroContainer,
        {
          transform: [{ translateY: headerTranslateY }],
          opacity: headerOpacity,
        }
      ]}
    >
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
      {/* Iridescent Background with 3D Elements */}
      <View style={styles.heroBackground}>
        <View style={[styles.floatingOrb, styles.orb1]} />
        <View style={[styles.floatingOrb, styles.orb2]} />
        <View style={[styles.floatingOrb, styles.orb3]} />
        
        {/* Animated mesh gradient overlay */}
        <View style={styles.meshOverlay} />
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
        {/* Back Button */}
        <TouchableOpacity
          style={styles.heroBackButton}
          onPress={() => navigation.goBack()}
        >
          <VectorIcon name="arrow-back" size={24} color="#ffffff" />
        </TouchableOpacity>

        {/* Modern greeting with glassmorphism */}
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

        {/* AI-powered tagline */}
        <Text style={styles.heroTagline}>
          Connect with verified experts using AI-powered matching
        </Text>

        {/* Gamified achievement badges */}
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          style={styles.achievementContainer}
          contentContainerStyle={styles.achievementContent}
        >
          {[
            { icon: '🔥', label: 'Streak Master', value: '5 days', color: '#ff6b6b' },
            { icon: '⚡', label: 'Quick Learner', value: '24 chats', color: '#4ecdc4' },
            { icon: '💎', label: 'Top Rated', value: '4.8★', color: '#45b7d1' },
            { icon: '🎯', label: 'Goal Crusher', value: 'Level 3', color: '#96ceb4' },
          ].map((badge, index) => (
            <Animated.View
              key={index}
              style={[
                styles.achievementBadge,
                { backgroundColor: badge.color + '20' }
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
    </Animated.View>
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
            gradient: [COLORS.primary, COLORS.secondary],
            progress: 75 
          },
          { 
            icon: '💰', 
            label: 'Wallet', 
            value: `₹${stats.walletBalance.toLocaleString()}`, 
            gradient: ['#f093fb', '#f5576c'],
            progress: 45,
            onPress: handleWalletPress
          },
          { 
            icon: '⭐', 
            label: 'Rating', 
            value: stats.rating, 
            gradient: ['#4facfe', '#00f2fe'],
            progress: 96 
          },
          { 
            icon: '👥', 
            label: 'Experts', 
            value: stats.activeExperts, 
            gradient: ['#43e97b', '#38f9d7'],
            progress: 85 
          },
        ].map((stat, index) => (
          <TouchableOpacity
            key={index}
            style={styles.statCard}
            onPress={stat.onPress}
            activeOpacity={0.8}
          >
            {/* 3D Card Effect */}
            <View style={styles.cardShadow} />
            <View style={styles.cardContent}>
              {/* Holographic icon */}
              <View style={[styles.statIcon, { backgroundColor: stat.gradient[0] + '20' }]}>
                <Text style={styles.statEmoji}>{stat.icon}</Text>
              </View>
              
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
              
              {/* Animated progress ring */}
              <View style={styles.progressRing}>
                <View style={[styles.progressFill, { width: `${stat.progress}%` }]} />
              </View>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderAIQuickActions = () => (
    <View style={styles.quickActionsContainer}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>AI-Powered Actions</Text>
        <View style={styles.aiIndicator}>
          <Text style={styles.aiText}>✨ AI</Text>
        </View>
      </View>
      
      <View style={styles.quickActionsGrid}>
        {quickActions.map((action, index) => (
          <TouchableOpacity
            key={action.id}
            style={styles.quickActionCard}
            onPress={action.action}
            activeOpacity={0.8}
          >
            {/* Glassmorphism effect */}
            <View style={styles.glassBackground} />
            
            <View style={styles.actionIcon}>
              <Text style={styles.actionEmoji}>{action.icon}</Text>
            </View>
            <Text style={styles.actionTitle}>{action.title}</Text>
            <Text style={styles.actionSubtitle}>{action.subtitle}</Text>
            
            {/* Hover effect indicator */}
            <View style={styles.hoverIndicator} />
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
            style={styles.categoryCard}
            onPress={() => handleCategoryPress(item)}
            activeOpacity={0.8}
          >
            {/* 3D Holographic Effect */}
            <View style={styles.categoryBackground}>
              <View style={[styles.categoryGradient, { 
                backgroundColor: item.gradient[0] + '40' 
              }]} />
            </View>
            
            <View style={styles.categoryContent}>
              <View style={[styles.categoryIcon, { 
                backgroundColor: item.gradient[0] + '20',
                borderColor: item.gradient[1] + '40'
              }]}>
                <Text style={styles.categoryEmoji}>{item.icon}</Text>
              </View>
              
              <Text style={styles.categoryName}>{item.name}</Text>
              <Text style={styles.categoryDescription}>{item.description}</Text>
              <Text style={styles.categoryCount}>{item.count} experts</Text>
            </View>
            
            {/* Shimmer effect */}
            <View style={styles.shimmerOverlay} />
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
      <Animated.ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[COLORS.primary, COLORS.secondary]}
            tintColor={COLORS.primary}
          />
        }
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
        scrollEventThrottle={16}
      >
        {renderModernHero()}
        {renderModernStats()}
        {renderAIQuickActions()}
        {renderModernCategories()}
        {renderTopExperts()}
        
        {/* Bottom spacing for tab bar */}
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

  // Modern Hero Section with 3D Elements
  heroContainer: {
    height: screenHeight * 0.45,
    position: 'relative',
    overflow: 'hidden',
  },
  heroBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.primary, // Use primary color
  },
  floatingOrb: {
    position: 'absolute',
    borderRadius: 100,
    opacity: 0.6,
  },
  orb1: {
    width: 200,
    height: 200,
    backgroundColor: COLORS.primaryLight,
    top: -50,
    right: -50,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 50,
    elevation: 20,
  },
  orb2: {
    width: 150,
    height: 150,
    backgroundColor: '#f093fb',
    bottom: 50,
    left: -30,
    shadowColor: '#f093fb',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 40,
    elevation: 15,
  },
  orb3: {
    width: 100,
    height: 100,
    backgroundColor: '#4facfe',
    top: 100,
    left: screenWidth * 0.7,
    shadowColor: '#4facfe',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 30,
    elevation: 10,
  },
  meshOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  heroContent: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xxl,
    justifyContent: 'center',
    zIndex: 10,
  },
  heroBackButton: {
    alignSelf: 'flex-start',
    padding: SPACING.xs,
    marginBottom: SPACING.sm,
  },

  // Glassmorphism Greeting Card
  greetingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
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
    backgroundColor: '#ff6b6b',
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

  // Achievement Badges with Gamification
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
    borderColor: 'rgba(255, 255, 255, 0.2)',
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

  // Modern Stats Section
  statsContainer: {
    padding: SPACING.lg,
    backgroundColor: '#ffffff',
    borderTopLeftRadius: BORDER_RADIUS.xxl,
    borderTopRightRadius: BORDER_RADIUS.xxl,
    marginTop: -SPACING.xl,
    zIndex: 5,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: SPACING.lg,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statCard: {
    width: (screenWidth - SPACING.lg * 3) / 2,
    marginBottom: SPACING.md,
    position: 'relative',
  },
  cardShadow: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: -8,
    bottom: -8,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    borderRadius: BORDER_RADIUS.xl,
  },
  cardContent: {
    backgroundColor: '#ffffff',
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f0f0f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.1,
    shadowRadius: 15,
    elevation: 8,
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
    color: '#1a1a1a',
    marginBottom: SPACING.xs,
  },
  statLabel: {
    fontSize: FONT_SIZES.sm,
    color: '#666666',
    marginBottom: SPACING.sm,
  },
  progressRing: {
    width: '100%',
    height: 4,
    backgroundColor: '#f0f0f0',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 2,
  },

  // AI Quick Actions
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
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  glassBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: BORDER_RADIUS.xl,
  },
  actionIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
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
    color: '#1a1a1a',
    marginBottom: SPACING.xs,
    textAlign: 'center',
  },
  actionSubtitle: {
    fontSize: FONT_SIZES.xs,
    color: '#666666',
    textAlign: 'center',
  },
  hoverIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: COLORS.primary,
    borderRadius: 2,
  },

  // Modern Categories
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
    height: 200,
    marginRight: SPACING.md,
    borderRadius: BORDER_RADIUS.xl,
    position: 'relative',
    overflow: 'hidden',
  },
  categoryBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  categoryGradient: {
    flex: 1,
    borderRadius: BORDER_RADIUS.xl,
  },
  categoryContent: {
    flex: 1,
    padding: SPACING.lg,
    justifyContent: 'space-between',
    zIndex: 2,
  },
  categoryIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
  },
  categoryEmoji: {
    fontSize: 24,
  },
  categoryName: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: SPACING.xs,
  },
  categoryDescription: {
    fontSize: FONT_SIZES.xs,
    color: '#666666',
    marginBottom: SPACING.xs,
  },
  categoryCount: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.primary,
    fontWeight: '600',
  },
  shimmerOverlay: {
    position: 'absolute',
    top: 0,
    left: -100,
    width: 100,
    height: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    transform: [{ skewX: '-20deg' }],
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
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.1,
    shadowRadius: 15,
    elevation: 8,
  },
  modernProviderCard: {
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  viewAllButton: {
    marginTop: SPACING.md,
    borderRadius: BORDER_RADIUS.xl,
  },

  bottomSpacing: {
    height: 100,
  },
});

export default HomeScreenModern;