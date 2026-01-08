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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { createSelector } from '@reduxjs/toolkit';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
  API_CONFIG,
} from '../../config/constants';
import {
  searchProviders,
  getCategories,
} from '../../store/actions/providerActions';
import { getWalletBalance } from '../../store/actions/walletActions';
import {
  selectProviders,
  selectProviderLoading,
} from '../../store/slices/providerSlice';
import { selectBalance } from '../../store/slices/walletSlice';
import {
  selectUser,
  selectIsGuest,
  selectTokens,
} from '../../store/slices/authSlice';

// Import components
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ProviderCard from '../../components/provider/ProviderCard';
import VectorIcon from '../../components/common/VectorIcon';
import IncomingCallTest from '../../components/debug/IncomingCallTest';

const { width: screenWidth } = Dimensions.get('window');

// Memoized selector for providers to prevent re-renders
const selectLimitedProviders = createSelector([selectProviders], providers => {
  // Transform and limit providers for home screen
  return (providers || []).slice(0, 3);
});

const HomeScreenWebMatch = ({ navigation }) => {
  const dispatch = useDispatch();
  const providers = useSelector(selectLimitedProviders);
  const providerLoading = useSelector(selectProviderLoading);
  const walletBalance = useSelector(selectBalance);
  const user = useSelector(selectUser);
  const isGuest = useSelector(selectIsGuest);
  const tokens = useSelector(selectTokens);

  const [refreshing, setRefreshing] = useState(false);
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedRole, setSelectedRole] = useState('provider'); // 'provider', 'user', 'both'

  // Get the access token
  const getAccessToken = () => {
    return tokens?.accessToken || null;
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    try {
      await Promise.all([
        dispatch(searchProviders({ limit: 10 })),
        dispatch(getCategories()),
        dispatch(getWalletBalance()),
        loadDashboardData(),
      ]);
    } catch (error) {
      console.error('Error loading initial data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadDashboardData = async () => {
    try {
      const accessToken = getAccessToken();
      if (!accessToken) {
        console.log('⚠️ No access token available for dashboard data');
        return;
      }

      console.log(
        '📊 Loading dashboard data from:',
        `${API_CONFIG.BASE_URL}/users/dashboard`,
      );

      const response = await fetch(`${API_CONFIG.BASE_URL}/users/dashboard`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      if (result.success) {
        console.log('📊 Dashboard data loaded successfully:', result.data);
        setDashboardData(result.data);
      } else {
        throw new Error(result.message || 'Failed to load dashboard data');
      }
    } catch (error) {
      console.error('❌ Error loading dashboard data:', error);

      // Show user-friendly error message
      if (error.message.includes('Network request failed')) {
        console.log('🌐 Network connectivity issue detected');
        // You could show a toast or alert here
      }
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadInitialData();
    setRefreshing(false);
  };

  const handleProviderPress = provider => {
    navigation.navigate('ProviderProfile', { providerId: provider._id });
  };

  const handleSearchPress = () => {
    navigation.navigate('Search');
  };

  const handleWalletPress = () => {
    navigation.navigate('Wallet');
  };

  const handleConsultationsPress = () => {
    navigation.navigate('Consultations');
  };

  // Get role-based stats
  const getStatsForRole = () => {
    if (!dashboardData) {
      return {
        totalEarnings: 0,
        walletBalance: walletBalance || 0,
        totalConsultations: 0,
        rating: 0,
        totalSpent: 0,
        clientConsultations: 0,
        providerConsultations: 0,
        notifications: 0,
      };
    }

    const stats = {
      // Provider stats
      totalEarnings: dashboardData.providerStats?.totalEarnings || 0,
      providerConsultations:
        dashboardData.providerStats?.totalConsultations || 0,

      // User/Client stats
      totalSpent: dashboardData.clientStats?.totalSpent || 0,
      clientConsultations: dashboardData.clientStats?.totalConsultations || 0,

      // Common stats
      walletBalance: dashboardData.wallet?.balance || walletBalance || 0,
      rating: dashboardData.rating || 0,
      notifications: dashboardData.notifications?.unreadCount || 0,

      // Combined stats
      totalConsultations:
        (dashboardData.providerStats?.totalConsultations || 0) +
        (dashboardData.clientStats?.totalConsultations || 0),
    };

    return stats;
  };

  const stats = getStatsForRole();
  const isProvider = user?.isServiceProvider;

  // Role toggle options
  const roleOptions = [
    { key: 'provider', label: 'Provider', icon: 'briefcase' },
    { key: 'user', label: 'User', icon: 'person' },
    { key: 'both', label: 'Both', icon: 'apps' },
  ];

  const renderHeader = () => (
    <View style={styles.header}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View style={styles.headerContent}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Dashboard</Text>
          <Text style={styles.headerSubtitle}>
            Welcome back,{' '}
            {isGuest ? 'Guest' : user?.fullName?.split(' ')[0] || 'User'}!
          </Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity style={styles.notificationButton}>
            <VectorIcon
              name="notifications"
              size={24}
              color="#6B7280"
              filled={false}
            />
            {stats.notifications > 0 && (
              <View style={styles.notificationBadge}>
                <Text style={styles.notificationCount}>
                  {stats.notifications}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const renderRoleToggle = () => {
    if (isGuest || !isProvider) return null;

    return (
      <View style={styles.roleToggleContainer}>
        <Text style={styles.roleToggleTitle}>View as:</Text>
        <View style={styles.roleToggle}>
          {roleOptions.map(option => (
            <TouchableOpacity
              key={option.key}
              style={[
                styles.roleOption,
                selectedRole === option.key && styles.roleOptionActive,
              ]}
              onPress={() => setSelectedRole(option.key)}
            >
              <VectorIcon
                name={option.icon}
                size={16}
                color={
                  selectedRole === option.key
                    ? COLORS.webPrimary[500]
                    : '#6B7280'
                }
              />
              <Text
                style={[
                  styles.roleOptionText,
                  selectedRole === option.key && styles.roleOptionTextActive,
                ]}
              >
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  };

  const renderStatsGrid = () => {
    const getStatsToShow = () => {
      switch (selectedRole) {
        case 'provider':
          return [
            {
              key: 'earnings',
              label: 'Total Earnings',
              value: `₹${stats.totalEarnings.toLocaleString()}`,
              icon: 'cash',
              color: COLORS.webPrimary[500],
              onPress: () => navigation.navigate('EarningsScreen'),
            },
            {
              key: 'consultations',
              label: 'Consultations Given',
              value: stats.providerConsultations,
              icon: 'call',
              color: COLORS.success,
              onPress: handleConsultationsPress,
            },
            {
              key: 'wallet',
              label: 'Wallet Balance',
              value: `₹${stats.walletBalance}`,
              icon: 'wallet',
              color: COLORS.warning,
              onPress: handleWalletPress,
            },
            {
              key: 'rating',
              label: 'Rating',
              value: stats.rating > 0 ? stats.rating.toFixed(1) : '0.0',
              icon: 'star',
              color: COLORS.accent,
            },
          ];
        case 'user':
          return [
            {
              key: 'spent',
              label: 'Total Spent',
              value: `₹${stats.totalSpent.toLocaleString()}`,
              icon: 'card',
              color: COLORS.error,
              onPress: handleWalletPress,
            },
            {
              key: 'consultations',
              label: 'Consultations Taken',
              value: stats.clientConsultations,
              icon: 'chatbubble',
              color: COLORS.info,
              onPress: handleConsultationsPress,
            },
            {
              key: 'wallet',
              label: 'Wallet Balance',
              value: `₹${stats.walletBalance}`,
              icon: 'wallet',
              color: COLORS.success,
              onPress: handleWalletPress,
            },
            {
              key: 'saved',
              label: 'Money Saved',
              value: `₹${Math.floor(stats.totalSpent * 0.15)}`,
              icon: 'trending-up',
              color: COLORS.webPrimary[500],
            },
          ];
        case 'both':
        default:
          return [
            {
              key: 'earnings',
              label: 'Total Earnings',
              value: `₹${stats.totalEarnings.toLocaleString()}`,
              icon: 'cash',
              color: COLORS.webPrimary[500],
              onPress: () => navigation.navigate('EarningsScreen'),
            },
            {
              key: 'spent',
              label: 'Total Spent',
              value: `₹${stats.totalSpent.toLocaleString()}`,
              icon: 'card',
              color: COLORS.error,
              onPress: handleWalletPress,
            },
            {
              key: 'consultations',
              label: 'Total Consultations',
              value: stats.totalConsultations,
              icon: 'call',
              color: COLORS.success,
              onPress: handleConsultationsPress,
            },
            {
              key: 'wallet',
              label: 'Wallet Balance',
              value: `₹${stats.walletBalance}`,
              icon: 'wallet',
              color: COLORS.warning,
              onPress: handleWalletPress,
            },
          ];
      }
    };

    const statsToShow = getStatsToShow();

    return (
      <View style={styles.statsContainer}>
        <View style={styles.statsGrid}>
          {statsToShow.map(stat => (
            <TouchableOpacity
              key={stat.key}
              style={styles.statCard}
              onPress={stat.onPress}
              disabled={!stat.onPress}
            >
              <View
                style={[
                  styles.statIcon,
                  { backgroundColor: `${stat.color}15` },
                ]}
              >
                <VectorIcon name={stat.icon} size={20} color={stat.color} />
              </View>
              <Text style={styles.statLabel}>{stat.label}</Text>
              <Text style={styles.statValue}>{stat.value}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  };

  const renderQuickActions = () => (
    <View style={styles.quickActionsContainer}>
      <Text style={styles.sectionTitle}>Quick Actions</Text>
      <View style={styles.quickActionsGrid}>
        <TouchableOpacity
          style={styles.quickActionCard}
          onPress={handleSearchPress}
        >
          <VectorIcon name="search" size={32} color={COLORS.webPrimary[500]} />
          <Text style={styles.quickActionTitle}>Find Advisor</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickActionCard}
          onPress={handleConsultationsPress}
        >
          <VectorIcon name="call" size={32} color={COLORS.webPrimary[500]} />
          <Text style={styles.quickActionTitle}>Consultations</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickActionCard}
          onPress={handleWalletPress}
        >
          <VectorIcon name="wallet" size={32} color={COLORS.webPrimary[500]} />
          <Text style={styles.quickActionTitle}>Wallet</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickActionCard}
          onPress={() => navigation.navigate('Profile')}
        >
          <VectorIcon name="person" size={32} color={COLORS.webPrimary[500]} />
          <Text style={styles.quickActionTitle}>Profile</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderTopExperts = () => {
    const providersList = providers || [];

    return (
      <View style={styles.expertsContainer}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Top Experts</Text>
          <TouchableOpacity onPress={handleSearchPress}>
            <Text style={styles.viewAllText}>View All</Text>
          </TouchableOpacity>
        </View>

        {providerLoading && (providersList?.length || 0) === 0 ? (
          <LoadingSpinner text="Loading experts..." />
        ) : (
          <FlatList
            data={providersList}
            renderItem={({ item }) => (
              <ProviderCard
                provider={item}
                onPress={() => handleProviderPress(item)}
                style={styles.providerCard}
              />
            )}
            keyExtractor={item => item._id}
            scrollEnabled={false}
          />
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <LoadingSpinner text="Loading dashboard..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {renderHeader()}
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
        {!isGuest && isProvider && (
          <View style={styles.congratulationsCard}>
            <View style={styles.congratulationsContent}>
              <View style={styles.congratulationsText}>
                <Text style={styles.congratulationsTitle}>
                  Congratulations!
                </Text>
                <Text style={styles.congratulationsSubtitle}>
                  You are cleared to provide at QuickChat
                </Text>
                <TouchableOpacity style={styles.learnMoreButton}>
                  <Text style={styles.learnMoreText}>Learn More →</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.congratulationsIcon}>
                <VectorIcon
                  name="checkmark-circle"
                  size={40}
                  color="#22C55E"
                  filled={true}
                />
              </View>
            </View>
          </View>
        )}

        {/* Debug Component for Testing Incoming Calls */}
        <IncomingCallTest />

        {renderRoleToggle()}
        {renderStatsGrid()}
        {renderQuickActions()}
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

  // Header matching web app
  header: {
    backgroundColor: '#FFFFFF', // Clean white header
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: '#E4E6EB', // Light border
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: '#1F2937', // Dark text for white background
  },
  headerSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: '#6B7280',
    marginTop: 2,
  },
  headerRight: {
    position: 'relative',
  },

  // Role toggle styles
  roleToggleContainer: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  roleToggleTitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
    fontWeight: '600',
  },
  roleToggle: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: BORDER_RADIUS.lg,
    padding: 4,
  },
  roleOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
  },
  roleOptionActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  roleOptionText: {
    fontSize: FONT_SIZES.sm,
    color: '#6B7280',
    marginLeft: SPACING.xs,
    fontWeight: '500',
  },
  roleOptionTextActive: {
    color: COLORS.webPrimary[500],
    fontWeight: '600',
  },

  notificationButton: {
    position: 'relative',
    padding: SPACING.sm,
  },
  notificationBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: COLORS.error,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationCount: {
    color: '#FFFFFF', // White text on red badge
    fontSize: FONT_SIZES.xs,
    fontWeight: 'bold',
  },

  // Congratulations card matching web
  congratulationsCard: {
    margin: SPACING.lg,
    backgroundColor: COLORS.webPrimary[500],
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
  },
  congratulationsContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  congratulationsText: {
    flex: 1,
  },
  congratulationsTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: '#FFFFFF', // White text on colored background
    marginBottom: SPACING.xs,
  },
  congratulationsSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: SPACING.md,
  },
  learnMoreButton: {
    alignSelf: 'flex-start',
  },
  learnMoreText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textLight,
    fontWeight: '600',
  },
  congratulationsIcon: {
    marginLeft: SPACING.md,
  },

  // Stats grid matching web dashboard
  statsContainer: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statCard: {
    width: (screenWidth - SPACING.lg * 3) / 2,
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  earningsCard: {
    borderLeftWidth: 4,
    borderLeftColor: COLORS.webPrimary[500],
  },
  walletCard: {
    borderLeftWidth: 4,
    borderLeftColor: COLORS.success,
  },
  chatsCard: {
    borderLeftWidth: 4,
    borderLeftColor: COLORS.warning,
  },
  ratingCard: {
    borderLeftWidth: 4,
    borderLeftColor: COLORS.accent,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.webPrimary[50],
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  statLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  statValue: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },

  // User stats section
  userStatsContainer: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textLight,
  },
  viewAllText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.webPrimary[400],
    fontWeight: '600',
  },
  userStatsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
  },
  userStatsContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.webPrimary[500],
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  userInfo: {
    flex: 1,
  },
  userStatsTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  userStatsSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },

  // Quick actions
  quickActionsContainer: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  quickActionCard: {
    width: (screenWidth - SPACING.lg * 3) / 2,
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    alignItems: 'center',
    marginBottom: SPACING.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  quickActionTitle: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginTop: SPACING.sm,
  },

  // Experts section
  expertsContainer: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
  },
  providerCard: {
    marginBottom: SPACING.md,
  },

  bottomSpacing: {
    height: 100,
  },
});

export default HomeScreenWebMatch;
