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
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS } from '../../config/constants';
import { searchProviders, getCategories } from '../../store/actions/providerActions';
import { getWalletBalance } from '../../store/actions/walletActions';
import { selectProviders, selectProviderLoading } from '../../store/slices/providerSlice';
import { selectBalance } from '../../store/slices/walletSlice';
import { selectUser, selectIsGuest } from '../../store/slices/authSlice';

// Import components
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ProviderCard from '../../components/provider/ProviderCard';
import VectorIcon from '../../components/common/VectorIcon';

const { width: screenWidth } = Dimensions.get('window');

// Memoized selector for providers to prevent re-renders
const selectLimitedProviders = createSelector(
  [selectProviders],
  (providers) => {
    // Transform and limit providers for home screen
    return (providers || []).slice(0, 3);
  }
);

const HomeScreenWebMatch = ({ navigation }) => {
  const dispatch = useDispatch();
  const providers = useSelector(selectLimitedProviders);
  const providerLoading = useSelector(selectProviderLoading);
  const walletBalance = useSelector(selectBalance);
  const user = useSelector(selectUser);
  const isGuest = useSelector(selectIsGuest);

  const [refreshing, setRefreshing] = useState(false);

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

  const handleWalletPress = () => {
    navigation.navigate('Wallet');
  };

  const handleConsultationsPress = () => {
    navigation.navigate('Consultations');
  };

  // Stats data matching web dashboard
  const stats = {
    totalEarnings: 2290, // From web dashboard
    walletBalance: walletBalance || 300, // From web dashboard
    totalChats: 11, // From web dashboard
    rating: 4.5, // From web dashboard
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View style={styles.headerContent}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Dashboard</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity style={styles.notificationButton}>
            <VectorIcon name="notifications" size={24} color="#6B7280" filled={false} />
            <View style={styles.notificationBadge}>
              <Text style={styles.notificationCount}>1</Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const renderCongratulationsCard = () => (
    <View style={styles.congratulationsCard}>
      <View style={styles.congratulationsContent}>
        <View style={styles.congratulationsText}>
          <Text style={styles.congratulationsTitle}>Congratulations!</Text>
          <Text style={styles.congratulationsSubtitle}>
            You are cleared to provide at QuickChat
          </Text>
          <TouchableOpacity style={styles.learnMoreButton}>
            <Text style={styles.learnMoreText}>Learn More →</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.congratulationsIcon}>
          <VectorIcon name="checkmark-circle" size={40} color="#22C55E" filled={true} />
        </View>
      </View>
    </View>
  );

  const renderStatsGrid = () => (
    <View style={styles.statsContainer}>
      <View style={styles.statsGrid}>
        {/* Total Earnings */}
        <View style={[styles.statCard, styles.earningsCard]}>
          <View style={styles.statIcon}>
            <VectorIcon name="cash" size={20} color={COLORS.webPrimary[500]} />
          </View>
          <Text style={styles.statLabel}>Total Earnings</Text>
          <Text style={styles.statValue}>₹{stats.totalEarnings.toLocaleString()}</Text>
        </View>

        {/* Wallet Balance */}
        <TouchableOpacity 
          style={[styles.statCard, styles.walletCard]}
          onPress={handleWalletPress}
        >
          <View style={styles.statIcon}>
            <VectorIcon name="wallet" size={20} color={COLORS.success} />
          </View>
          <Text style={styles.statLabel}>Wallet Balance</Text>
          <Text style={styles.statValue}>₹{stats.walletBalance}</Text>
        </TouchableOpacity>

        {/* Total Chats/Calls */}
        <TouchableOpacity 
          style={[styles.statCard, styles.chatsCard]}
          onPress={handleConsultationsPress}
        >
          <View style={styles.statIcon}>
            <VectorIcon name="chatbubble" size={20} color={COLORS.warning} />
          </View>
          <Text style={styles.statLabel}>Total Chats/Calls</Text>
          <Text style={styles.statValue}>{stats.totalChats}</Text>
        </TouchableOpacity>

        {/* Rating */}
        <View style={[styles.statCard, styles.ratingCard]}>
          <View style={styles.statIcon}>
            <VectorIcon name="star" size={20} color={COLORS.accent} />
          </View>
          <Text style={styles.statLabel}>Rating</Text>
          <Text style={styles.statValue}>{stats.rating}</Text>
        </View>
      </View>
    </View>
  );

  const renderUserStats = () => (
    <View style={styles.userStatsContainer}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>User Stats</Text>
        <TouchableOpacity>
          <Text style={styles.viewAllText}>View All</Text>
        </TouchableOpacity>
      </View>
      
      <View style={styles.userStatsCard}>
        <View style={styles.userStatsContent}>
          <View style={styles.userAvatar}>
            <VectorIcon name="person" size={24} color="#6B7280" />
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userStatsTitle}>On Fire! 🔥</Text>
            <Text style={styles.userStatsSubtitle}>
              You stats are improved by state of On Fire!
            </Text>
          </View>
        </View>
      </View>
    </View>
  );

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
            keyExtractor={(item) => item._id}
            scrollEnabled={false}
          />
        )}
      </View>
    );
  };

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
        {!isGuest && renderCongratulationsCard()}
        {renderStatsGrid()}
        {renderUserStats()}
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
  headerRight: {
    position: 'relative',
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