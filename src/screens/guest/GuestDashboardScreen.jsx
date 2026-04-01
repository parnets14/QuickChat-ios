import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import {
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
  COLORS,
} from '../../config/constants';
import api from '../../services/api';

// Import components
import VectorIcon from '../../components/common/VectorIcon';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useTranslation } from 'react-i18next';

const { width } = Dimensions.get('window');

const GuestDashboardScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const { user, guest } = useSelector(state => state.auth);
  const currentUser = guest || user; // Use guest data if available, fallback to user

  const [walletData, setWalletData] = useState({
    balance: 0,
    totalSpent: 0,
    recentTransactions: [],
  });
  const [consultations, setConsultations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      // Fetch wallet data
      const walletResponse = await api.get('/guest-wallet/balance');
      console.log('💰 Wallet response:', walletResponse.data);

      const walletInfo = walletResponse.data.data.wallet;
      const transactions = walletResponse.data.data.recentTransactions;

      setWalletData({
        balance: walletInfo.balance,
        totalSpent: walletInfo.totalSpent || 0,
        recentTransactions: transactions || [],
      });

      // Fetch recent consultations
      try {
        const consultationsResponse = await api.get(
          '/consultations/guest-history?limit=5',
        );
        if (consultationsResponse.data.success) {
          setConsultations(consultationsResponse.data.data.consultations || []);
        }
      } catch (consultationError) {
        console.log(
          'No consultations found or error fetching:',
          consultationError,
        );
        setConsultations([]);
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      Alert.alert('Error', 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchDashboardData();
    setRefreshing(false);
  };

  const quickActions = [
    {
      title: 'Add Money',
      description: 'Top up your wallet',
      icon: 'add-circle',
      color: COLORS.success,
      action: () => navigation.navigate('GuestWallet', { tab: 'add-money' }),
    },
    {
      title: 'Withdraw Money',
      description: 'Withdraw to bank',
      icon: 'arrow-down-circle',
      color: COLORS.error,
      action: () => navigation.navigate('GuestWallet', { tab: 'withdraw' }),
    },
    {
      title: 'Find Consultant',
      description: 'Browse experts',
      icon: 'search',
      color: COLORS.primary,
      action: () => navigation.navigate('Search'),
    },
    {
      title: 'My Chats',
      description: 'View conversations',
      icon: 'chatbubbles',
      color: COLORS.secondary,
      action: () => navigation.navigate('GuestChats'),
    },
  ];

  const stats = [
    {
      title: 'Wallet Balance',
      value: `₹${walletData.balance || 0}`,
      icon: 'wallet',
      color: COLORS.success,
      bgColor: COLORS.success + '20',
    },
    {
      title: 'Total Spent',
      value: `₹${walletData.totalSpent || 0}`,
      icon: 'trending-up',
      color: COLORS.primary,
      bgColor: COLORS.primary + '20',
    },
    {
      title: 'Consultations',
      value: consultations.length,
      icon: 'chatbubbles',
      color: COLORS.secondary,
      bgColor: COLORS.secondary + '20',
    },
    {
      title: 'This Month',
      value: consultations.filter(c => {
        const consultationDate = new Date(c.createdAt);
        const now = new Date();
        return (
          consultationDate.getMonth() === now.getMonth() &&
          consultationDate.getFullYear() === now.getFullYear()
        );
      }).length,
      icon: 'calendar',
      color: COLORS.warning,
      bgColor: COLORS.warning + '20',
    },
  ];

  const formatTransactionDate = dateString => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  };

  const getTransactionIcon = type => {
    switch (type) {
      case 'wallet_credit':
        return 'arrow-down-circle';
      case 'consultation_payment':
        return 'chatbubbles';
      default:
        return 'arrow-up-circle';
    }
  };

  const getTransactionColor = type => {
    switch (type) {
      case 'wallet_credit':
        return COLORS.success;
      case 'consultation_payment':
        return COLORS.primary;
      default:
        return COLORS.error;
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <LoadingSpinner size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading your dashboard...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <VectorIcon name="arrow-back" size={24} color={COLORS.textPrimary} />
            </TouchableOpacity>
            <View>
              <Text style={styles.welcomeText}>Welcome back!</Text>
              <Text style={styles.userName}>
                {currentUser?.name || currentUser?.fullName || 'Guest'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.refreshButton}
              onPress={fetchDashboardData}
              disabled={loading}
            >
              <VectorIcon name="refresh" size={20} color={COLORS.primary} />
            </TouchableOpacity>
          </View>
          <View style={styles.guestBadge}>
            <View style={styles.onlineIndicator} />
            <Text style={styles.guestBadgeText}>Guest Account</Text>
          </View>
        </View>

        {/* Stats Grid */}
        <View style={styles.statsContainer}>
          <Text style={styles.sectionTitle}>Overview</Text>
          <View style={styles.statsGrid}>
            {stats.map((stat, index) => (
              <View key={stat.title} style={styles.statCard}>
                <View style={styles.statContent}>
                  <View>
                    <Text style={styles.statTitle}>{stat.title}</Text>
                    <Text style={styles.statValue}>{stat.value}</Text>
                  </View>
                  <View
                    style={[
                      styles.statIconContainer,
                      { backgroundColor: stat.bgColor },
                    ]}
                  >
                    <VectorIcon name={stat.icon} size={24} color={stat.color} />
                  </View>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActionsContainer}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.quickActionsGrid}>
            {quickActions.map((action, index) => (
              <TouchableOpacity
                key={action.title}
                style={styles.quickActionCard}
                onPress={action.action}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.quickActionIcon,
                    { backgroundColor: action.color },
                  ]}
                >
                  <VectorIcon
                    name={action.icon}
                    size={24}
                    color={COLORS.white}
                  />
                </View>
                <Text style={styles.quickActionTitle}>{action.title}</Text>
                <Text style={styles.quickActionDescription}>
                  {action.description}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Recent Transactions */}
        <View style={styles.transactionsContainer}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Transactions</Text>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('GuestWallet', { tab: 'history' })
              }
            >
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>

          {walletData.recentTransactions &&
          walletData.recentTransactions.length > 0 ? (
            <View style={styles.transactionsList}>
              {walletData.recentTransactions
                .slice(0, 3)
                .map((transaction, index) => (
                  <View
                    key={transaction.id || index}
                    style={styles.transactionItem}
                  >
                    <View style={styles.transactionLeft}>
                      <View
                        style={[
                          styles.transactionIconContainer,
                          {
                            backgroundColor:
                              getTransactionColor(transaction.type) + '20',
                          },
                        ]}
                      >
                        <VectorIcon
                          name={getTransactionIcon(transaction.type)}
                          size={20}
                          color={getTransactionColor(transaction.type)}
                        />
                      </View>
                      <View style={styles.transactionInfo}>
                        <Text style={styles.transactionDescription}>
                          {transaction.description}
                        </Text>
                        <Text style={styles.transactionDate}>
                          {formatTransactionDate(transaction.createdAt)}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.transactionRight}>
                      <Text
                        style={[
                          styles.transactionAmount,
                          {
                            color:
                              transaction.type === 'wallet_credit'
                                ? COLORS.success
                                : COLORS.error,
                          },
                        ]}
                      >
                        {transaction.type === 'wallet_credit' ? '+' : '-'}₹
                        {transaction.amount}
                      </Text>
                      <Text style={styles.transactionStatus}>
                        {transaction.status}
                      </Text>
                    </View>
                  </View>
                ))}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <VectorIcon name="card" size={48} color={COLORS.textSecondary} />
              <Text style={styles.emptyStateTitle}>No transactions yet</Text>
              <Text style={styles.emptyStateText}>
                Your transaction history will appear here
              </Text>
            </View>
          )}
        </View>

        {/* Recent Consultations */}
        <View style={styles.consultationsContainer}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Consultations</Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('GuestConsultationHistory')}
            >
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>

          {consultations.length > 0 ? (
            <View style={styles.consultationsList}>
              {consultations.slice(0, 3).map((consultation, index) => (
                <View
                  key={consultation._id || index}
                  style={styles.consultationItem}
                >
                  <View style={styles.consultationLeft}>
                    <View style={styles.consultationIconContainer}>
                      <VectorIcon
                        name={
                          consultation.type === 'video'
                            ? 'videocam'
                            : consultation.type === 'audio'
                            ? 'call'
                            : 'chatbubbles'
                        }
                        size={20}
                        color={COLORS.primary}
                      />
                    </View>
                    <View style={styles.consultationInfo}>
                      <Text style={styles.consultationProvider}>
                        {consultation.providerName}
                      </Text>
                      <Text style={styles.consultationDate}>
                        {consultation.formattedDate} •{' '}
                        {consultation.durationText}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.consultationRight}>
                    <Text style={styles.consultationAmount}>
                      ₹{consultation.totalAmount || 0}
                    </Text>
                    <Text
                      style={[
                        styles.consultationStatus,
                        {
                          color:
                            consultation.status === 'completed'
                              ? COLORS.success
                              : consultation.status === 'ongoing'
                              ? COLORS.primary
                              : consultation.status === 'cancelled'
                              ? COLORS.error
                              : COLORS.textSecondary,
                        },
                      ]}
                    >
                      {consultation.status}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <VectorIcon
                name="chatbubbles"
                size={48}
                color={COLORS.textSecondary}
              />
              <Text style={styles.emptyStateTitle}>No consultations yet</Text>
              <Text style={styles.emptyStateText}>
                Start your first consultation with an expert
              </Text>
              <TouchableOpacity
                style={styles.emptyStateButton}
                onPress={() => navigation.navigate('Search')}
              >
                <Text style={styles.emptyStateButtonText}>Find Consultant</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5', // Light background instead of COLORS.background
  },

  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  loadingText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    marginTop: SPACING.md,
  },

  scrollView: {
    flex: 1,
  },

  header: {
    backgroundColor: COLORS.white,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  backButton: {
    marginRight: SPACING.sm,
    padding: SPACING.xs,
  },

  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },

  welcomeText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },

  userName: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: SPACING.xs,
  },

  refreshButton: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },

  guestBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.success + '20',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    alignSelf: 'flex-start',
  },

  onlineIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.success,
    marginRight: SPACING.sm,
  },

  guestBadgeText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.success,
    fontWeight: '600',
  },

  statsContainer: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
  },

  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },

  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },

  statCard: {
    width: (width - SPACING.lg * 2 - SPACING.md) / 2,
    backgroundColor: COLORS.white,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  statContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  statTitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },

  statValue: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: SPACING.xs,
  },

  statIconContainer: {
    width: 48,
    height: 48,
    borderRadius: BORDER_RADIUS.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },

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
    width: (width - SPACING.lg * 2 - SPACING.md) / 2,
    backgroundColor: COLORS.white,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  quickActionIcon: {
    width: 56,
    height: 56,
    borderRadius: BORDER_RADIUS.lg,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },

  quickActionTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: SPACING.xs,
  },

  quickActionDescription: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },

  transactionsContainer: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
  },

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },

  viewAllText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '600',
  },

  transactionsList: {
    backgroundColor: COLORS.white,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  transactionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  transactionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  transactionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.lg,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },

  transactionInfo: {
    flex: 1,
  },

  transactionDescription: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },

  transactionDate: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },

  transactionRight: {
    alignItems: 'flex-end',
  },

  transactionAmount: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
  },

  transactionStatus: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    textTransform: 'capitalize',
  },

  consultationsContainer: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
  },

  consultationsList: {
    backgroundColor: COLORS.white,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  consultationItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  consultationLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  consultationIconContainer: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.lg,
    backgroundColor: COLORS.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },

  consultationInfo: {
    flex: 1,
  },

  consultationProvider: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },

  consultationDate: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },

  consultationRight: {
    alignItems: 'flex-end',
  },

  consultationAmount: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },

  consultationStatus: {
    fontSize: FONT_SIZES.sm,
    marginTop: SPACING.xs,
    textTransform: 'capitalize',
  },

  emptyState: {
    backgroundColor: COLORS.white,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  emptyStateTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },

  emptyStateText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: SPACING.lg,
  },

  emptyStateButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
  },

  emptyStateButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.white,
  },
});

export default GuestDashboardScreen;
