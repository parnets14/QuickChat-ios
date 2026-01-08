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
  TextInput,
  Modal,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  FONT_WEIGHTS,
  BORDER_RADIUS,
} from '../../config/constants';
import { apiService } from '../../services/api';
import paymentService from '../../services/paymentService';
import {
  getWalletBalance,
  getTransactions,
} from '../../store/actions/walletActions';
import {
  selectBalance,
  selectTransactions,
  selectEarnings,
  selectTotalSpent,
  selectWalletLoading,
  selectWalletError,
} from '../../store/slices/walletSlice';
import {
  selectIsGuest,
  selectUser,
  selectGuest,
} from '../../store/slices/authSlice';

// Import components
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import VectorIcon from '../../components/common/VectorIcon';

const WalletScreen = ({ navigation }) => {
  const dispatch = useDispatch();

  // Selectors
  const balance = useSelector(selectBalance);
  const transactions = useSelector(selectTransactions);
  const earnings = useSelector(selectEarnings);
  const totalSpent = useSelector(selectTotalSpent);
  const loading = useSelector(selectWalletLoading);
  const error = useSelector(selectWalletError);
  const isGuest = useSelector(selectIsGuest);
  const user = useSelector(selectUser);
  const guest = useSelector(selectGuest);

  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [addMoneyAmount, setAddMoneyAmount] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Provider earnings stats (matching web EarningsWallet)
  const [stats, setStats] = useState({
    totalEarnings: earnings || 0,
    thisMonth: 0,
    walletBalance: balance || 0,
    withdrawn: 0,
    totalSpent: totalSpent || 0,
  });
  const [withdrawalHistory, setWithdrawalHistory] = useState([]);

  const isProvider = user?.isServiceProvider;

  useEffect(() => {
    console.log('🎯 WalletScreen mounted', {
      isGuest,
      isProvider,
      user: user?.fullName,
      userType: user?.isServiceProvider ? 'provider' : 'regular',
      balance,
      earnings,
      totalSpent,
    });
    loadWalletData();
    if (isProvider) {
      fetchWithdrawalHistory();
    }
  }, []);

  useEffect(() => {
    // Update stats when Redux state changes
    console.log('📊 Updating wallet stats:', { earnings, balance, totalSpent });
    const newStats = {
      totalEarnings: earnings || 0,
      walletBalance: balance || 0,
      totalSpent: totalSpent || 0,
    };
    console.log('📊 New stats calculated:', newStats);
    setStats(prev => ({
      ...prev,
      ...newStats,
    }));
  }, [earnings, balance, totalSpent]);

  const loadWalletData = async () => {
    try {
      console.log('🔄 Loading wallet data...', {
        isGuest,
        isProvider,
        user: user?.fullName,
      });
      await Promise.all([
        dispatch(getWalletBalance()),
        dispatch(getTransactions({ page: 1, limit: 20 })),
      ]);
      console.log('✅ Wallet data loaded successfully');
    } catch (error) {
      console.error('❌ Error loading wallet data:', error);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadWalletData();
    if (isProvider) {
      await fetchWithdrawalHistory();
    }
    setRefreshing(false);
  };

  const handleAddMoney = async () => {
    if (!addMoneyAmount || parseFloat(addMoneyAmount) < 100) {
      Alert.alert('Invalid Amount', 'Minimum recharge amount is ₹100');
      return;
    }

    if (parseFloat(addMoneyAmount) > 50000) {
      Alert.alert('Invalid Amount', 'Maximum recharge amount is ₹50,000');
      return;
    }

    setSubmitting(true);
    try {
      console.log('💳 Processing wallet recharge...', {
        amount: addMoneyAmount,
      });

      const result = await paymentService.addMoneyToWallet(
        parseFloat(addMoneyAmount),
        user?._id || guest?._id,
      );

      if (result.success) {
        Alert.alert('Success', result.message);
        setAddMoneyAmount('');
        await loadWalletData();

        // Update stats
        setStats(prev => ({
          ...prev,
          walletBalance:
            result.newBalance ||
            prev.walletBalance + parseFloat(addMoneyAmount),
        }));
      }
    } catch (error) {
      console.error('❌ Payment error:', error);
      Alert.alert(
        'Payment Failed',
        error.message || 'Failed to add money to wallet',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdrawal = async () => {
    if (!withdrawAmount || parseFloat(withdrawAmount) < 100) {
      Alert.alert('Invalid Amount', 'Minimum withdrawal amount is ₹100');
      return;
    }

    if (parseFloat(withdrawAmount) > stats.walletBalance) {
      Alert.alert(
        'Insufficient Balance',
        'Withdrawal amount cannot exceed wallet balance',
      );
      return;
    }

    // Check if bank details are available
    if (!user?.bankDetails || !user.bankDetails.accountNumber) {
      Alert.alert(
        'Bank Details Required',
        'Please add your bank details first to request withdrawal.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Add Bank Details',
            onPress: () => {
              // Navigate to bank details screen or show modal
              Alert.alert(
                'Feature Coming Soon',
                'Bank details management will be available soon.',
              );
            },
          },
        ],
      );
      return;
    }

    setSubmitting(true);
    try {
      console.log('💸 Processing withdrawal request...', {
        amount: withdrawAmount,
      });

      const result = await paymentService.requestWithdrawal(
        parseFloat(withdrawAmount),
        user.bankDetails,
        user._id,
      );

      if (result.success) {
        Alert.alert(
          'Success',
          `${result.message}\n\nEstimated time: ${result.estimatedTime}`,
        );
        setWithdrawAmount('');
        await loadWalletData();
        await fetchWithdrawalHistory();
      }
    } catch (error) {
      console.error('❌ Withdrawal error:', error);
      Alert.alert(
        'Withdrawal Failed',
        error.message || 'Failed to process withdrawal request',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const fetchWithdrawalHistory = async () => {
    try {
      console.log('💸 Fetching withdrawal history...');
      const history = await paymentService.getWithdrawalHistory(1, 50);
      console.log('✅ Withdrawal history loaded:', history);

      const withdrawals = history.withdrawals || [];
      console.log('📋 Withdrawal details:', {
        withdrawalCount: withdrawals.length,
        firstWithdrawal: withdrawals[0],
      });

      setWithdrawalHistory(withdrawals);
    } catch (error) {
      console.error('❌ Error fetching withdrawal history:', error);
      setWithdrawalHistory([]);
    }
  };

  const handleTransactionPress = transaction => {
    // TODO: Show transaction details
    console.log('Transaction pressed:', transaction);
  };

  const formatDate = dateString => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatTransactionDescription = transaction => {
    if (transaction.type === 'withdrawal') {
      return `Bank Transfer - ${
        transaction.description?.split(' - ')[1] || 'Bank Account'
      }`;
    }
    return transaction.description || 'Transaction';
  };

  const renderTransactionItem = ({ item }) => {
    const getTransactionIcon = () => {
      if (
        [
          'earning',
          'deposit',
          'credit',
          'bonus',
          'refund',
          'wallet_credit',
        ].includes(item.type)
      ) {
        return 'arrow-up';
      }
      return 'arrow-down';
    };

    const getTransactionColor = () => {
      if (
        [
          'earning',
          'deposit',
          'credit',
          'bonus',
          'refund',
          'wallet_credit',
        ].includes(item.type)
      ) {
        return '#10B981';
      }
      return '#EF4444';
    };

    const formatAmount = () => {
      const prefix = [
        'earning',
        'deposit',
        'credit',
        'bonus',
        'refund',
        'wallet_credit',
      ].includes(item.type)
        ? '+'
        : '-';
      return `${prefix}₹${Math.abs(item.amount)}`;
    };

    return (
      <TouchableOpacity
        style={styles.transactionItem}
        onPress={() => handleTransactionPress(item)}
      >
        <View
          style={[
            styles.transactionIconContainer,
            { backgroundColor: getTransactionColor() + '20' },
          ]}
        >
          <VectorIcon
            name={getTransactionIcon()}
            size={16}
            color={getTransactionColor()}
          />
        </View>

        <View style={styles.transactionDetails}>
          <Text style={styles.transactionTitle} numberOfLines={1}>
            {formatTransactionDescription(item)}
          </Text>
          <Text style={styles.transactionDate}>
            {formatDate(item.createdAt)}
          </Text>
          <View style={styles.transactionStatusContainer}>
            <Text style={styles.transactionStatus}>{item.status}</Text>
          </View>
        </View>

        <View style={styles.transactionAmountContainer}>
          <Text
            style={[
              styles.transactionAmountText,
              { color: getTransactionColor() },
            ]}
          >
            {formatAmount()}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderTabContent = () => {
    if (isGuest) return null;

    switch (activeTab) {
      case 'overview':
        return renderOverview();
      case 'addmoney':
        return renderAddMoney();
      case 'withdraw':
        return isProvider ? renderWithdraw() : null;
      case 'transactions':
        return renderTransactions();
      case 'withdrawals':
        return isProvider ? renderWithdrawals() : null;
      default:
        return renderOverview();
    }
  };

  const renderOverview = () => (
    <View style={styles.tabContent}>
      <View style={styles.overviewGrid}>
        {/* Quick Stats */}
        <View style={styles.quickStatsCard}>
          <Text style={styles.cardTitle}>Quick Stats</Text>
          <View style={styles.quickStatsGrid}>
            <View style={styles.quickStatItem}>
              <VectorIcon name="trending-up" size={16} color="#10B981" />
              <Text style={styles.quickStatLabel}>Total Earnings</Text>
              <Text style={styles.quickStatValue}>
                ₹{stats.totalEarnings.toLocaleString()}
              </Text>
            </View>

            <View style={styles.quickStatItem}>
              <VectorIcon name="calendar" size={16} color="#3B82F6" />
              <Text style={styles.quickStatLabel}>This Month</Text>
              <Text style={styles.quickStatValue}>
                ₹{stats.thisMonth.toLocaleString()}
              </Text>
            </View>

            <View style={styles.quickStatItem}>
              <VectorIcon name="wallet" size={16} color="#6366F1" />
              <Text style={styles.quickStatLabel}>Available Balance</Text>
              <Text style={styles.quickStatValue}>
                ₹{stats.walletBalance.toLocaleString()}
              </Text>
            </View>

            <View style={styles.quickStatItem}>
              <VectorIcon name="arrow-down" size={16} color="#EF4444" />
              <Text style={styles.quickStatLabel}>Total Spent</Text>
              <Text style={styles.quickStatValue}>
                ₹{stats.totalSpent.toLocaleString()}
              </Text>
            </View>
          </View>
        </View>

        {/* Recent Transactions */}
        <View style={styles.recentTransactionsCard}>
          <Text style={styles.cardTitle}>Recent Transactions</Text>
          {(transactions?.length || 0) === 0 ? (
            <View style={styles.emptyState}>
              <VectorIcon
                name="wallet"
                size={32}
                color={COLORS.textSecondary}
              />
              <Text style={styles.emptyStateText}>No transactions yet</Text>
            </View>
          ) : (
            <FlatList
              data={(transactions || []).slice(0, 5)}
              renderItem={renderTransactionItem}
              keyExtractor={item => item._id}
              scrollEnabled={false}
            />
          )}
        </View>
      </View>
    </View>
  );

  const renderAddMoney = () => (
    <View style={styles.tabContent}>
      <View style={styles.addMoneyCard}>
        <View style={styles.cardHeader}>
          <VectorIcon name="add" size={24} color="#3B82F6" />
          <View style={styles.cardHeaderText}>
            <Text style={styles.cardTitle}>Add Money to Wallet</Text>
            <Text style={styles.cardSubtitle}>
              Recharge your wallet for consultations
            </Text>
          </View>
        </View>

        <View style={styles.balanceDisplay}>
          <Text style={styles.balanceLabel}>Current Balance</Text>
          <Text style={styles.balanceAmount}>
            ₹{stats.walletBalance.toLocaleString()}
          </Text>
        </View>

        <View style={styles.inputSection}>
          <Text style={styles.inputLabel}>Amount to Add</Text>
          <View style={styles.inputContainer}>
            <VectorIcon
              name="wallet"
              size={20}
              color={COLORS.textSecondary}
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.textInput}
              value={addMoneyAmount}
              onChangeText={setAddMoneyAmount}
              placeholder="Enter amount"
              keyboardType="numeric"
              placeholderTextColor={COLORS.textSecondary}
            />
          </View>
          <Text style={styles.inputHint}>Minimum: ₹100 | Maximum: ₹50,000</Text>
        </View>

        {/* Quick Amount Buttons */}
        <View style={styles.quickAmounts}>
          {[500, 1000, 2000, 5000].map(amount => (
            <TouchableOpacity
              key={amount}
              onPress={() => setAddMoneyAmount(amount.toString())}
              style={styles.quickAmountButton}
            >
              <Text style={styles.quickAmountText}>₹{amount}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.infoBox}>
          <VectorIcon name="info" size={16} color="#3B82F6" />
          <Text style={styles.infoText}>
            Currently using manual recharge. PhonePe integration will be added
            soon for seamless payments.
          </Text>
        </View>

        <Button
          title={submitting ? 'Processing...' : 'Add Money to Wallet'}
          onPress={handleAddMoney}
          disabled={
            submitting || !addMoneyAmount || parseFloat(addMoneyAmount) < 100
          }
          loading={submitting}
          style={styles.actionButton}
        />
      </View>
    </View>
  );

  const renderWithdraw = () => (
    <View style={styles.tabContent}>
      <View style={styles.withdrawCard}>
        <View style={styles.cardHeader}>
          <VectorIcon name="send" size={24} color="#10B981" />
          <View style={styles.cardHeaderText}>
            <Text style={styles.cardTitle}>Withdraw Funds</Text>
            <Text style={styles.cardSubtitle}>
              Transfer money to your bank account
            </Text>
          </View>
        </View>

        <View style={styles.balanceDisplay}>
          <Text style={styles.balanceLabel}>Current Wallet Balance</Text>
          <Text style={styles.balanceAmount}>
            ₹{stats.walletBalance.toLocaleString()}
          </Text>
        </View>

        <View style={styles.inputSection}>
          <Text style={styles.inputLabel}>Amount to Withdraw</Text>
          <View style={styles.inputContainer}>
            <VectorIcon
              name="wallet"
              size={20}
              color={COLORS.textSecondary}
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.textInput}
              value={withdrawAmount}
              onChangeText={setWithdrawAmount}
              placeholder="Enter amount"
              keyboardType="numeric"
              placeholderTextColor={COLORS.textSecondary}
            />
          </View>
          <Text style={styles.inputHint}>Minimum withdrawal: ₹100</Text>
        </View>

        <View style={styles.inputSection}>
          <Text style={styles.inputLabel}>Bank Account</Text>
          <View style={styles.bankDetailsContainer}>
            <VectorIcon name="card" size={20} color={COLORS.textSecondary} />
            {user?.bankDetails?.accountNumber ? (
              <Text style={styles.bankDetailsText}>
                {user.bankDetails.bankName} - ****
                {user.bankDetails.accountNumber.slice(-4)}
              </Text>
            ) : (
              <Text style={styles.noBankDetailsText}>
                No bank account added. Please add bank details in your profile.
              </Text>
            )}
          </View>
        </View>

        <View style={styles.infoBox}>
          <VectorIcon name="info" size={16} color="#3B82F6" />
          <Text style={styles.infoText}>
            All withdrawal requests require admin approval and are processed
            within 2-3 business days.
          </Text>
        </View>

        <Button
          title={submitting ? 'Processing...' : 'Request Withdrawal'}
          onPress={handleWithdrawal}
          disabled={
            submitting ||
            !withdrawAmount ||
            parseFloat(withdrawAmount) < 100 ||
            parseFloat(withdrawAmount) > stats.walletBalance
          }
          loading={submitting}
          style={styles.actionButton}
        />
      </View>
    </View>
  );

  const renderWithdrawals = () => (
    <View style={styles.tabContent}>
      <View style={styles.withdrawalsCard}>
        <Text style={styles.cardTitle}>Withdrawal History</Text>

        {(withdrawalHistory?.length || 0) === 0 ? (
          <View style={styles.emptyState}>
            <VectorIcon
              name="download"
              size={32}
              color={COLORS.textSecondary}
            />
            <Text style={styles.emptyStateText}>No withdrawals yet</Text>
          </View>
        ) : (
          <FlatList
            data={withdrawalHistory}
            renderItem={renderWithdrawalItem}
            keyExtractor={item => item._id}
            scrollEnabled={false}
          />
        )}
      </View>
    </View>
  );

  const renderWithdrawalItem = ({ item }) => (
    <View style={styles.withdrawalItem}>
      <View style={styles.withdrawalHeader}>
        <VectorIcon name="download" size={20} color="#6366F1" />
        <View style={styles.withdrawalDetails}>
          <Text style={styles.withdrawalBank}>
            {item.bankDetails?.bankName || 'Unknown Bank'} ****
            {item.bankDetails?.accountNumber?.slice(-4) || '0000'}
          </Text>
          <Text style={styles.withdrawalDate}>
            {formatDate(item.createdAt)}
          </Text>
        </View>
        <View style={styles.withdrawalAmountContainer}>
          <Text style={styles.withdrawalAmount}>
            ₹{(item.amount || 0).toLocaleString()}
          </Text>
          <View
            style={[
              styles.withdrawalStatus,
              getWithdrawalStatusStyle(item.status),
            ]}
          >
            <Text
              style={[
                styles.withdrawalStatusText,
                getWithdrawalStatusTextStyle(item.status),
              ]}
            >
              {item.status || 'pending'}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );

  const getWithdrawalStatusStyle = status => {
    switch (status) {
      case 'processed':
        return { backgroundColor: '#10B981' + '20' };
      case 'pending':
        return { backgroundColor: '#F59E0B' + '20' };
      case 'processing':
        return { backgroundColor: '#3B82F6' + '20' };
      default:
        return { backgroundColor: '#EF4444' + '20' };
    }
  };

  const getWithdrawalStatusTextStyle = status => {
    switch (status) {
      case 'processed':
        return { color: '#10B981' };
      case 'pending':
        return { color: '#F59E0B' };
      case 'processing':
        return { color: '#3B82F6' };
      default:
        return { color: '#EF4444' };
    }
  };

  const renderGuestWallet = () => (
    <View style={styles.guestWallet}>
      <View style={styles.guestBalanceCard}>
        <Text style={styles.guestBalanceLabel}>Guest Wallet Balance</Text>
        <Text style={styles.guestBalanceAmount}>
          ₹{(balance || 0).toLocaleString()}
        </Text>

        <View style={styles.guestActions}>
          <Button
            title="Add Funds"
            onPress={() => setActiveTab('addmoney')}
            style={styles.guestActionButton}
          />
        </View>
      </View>

      {renderTransactions()}
    </View>
  );

  const renderTransactions = () => (
    <View style={styles.tabContent}>
      <View style={styles.transactionsCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.cardTitle}>Transaction History</Text>
          <TouchableOpacity>
            <Text style={styles.seeAllText}>See All</Text>
          </TouchableOpacity>
        </View>

        {loading && (transactions?.length || 0) === 0 ? (
          <LoadingSpinner text="Loading transactions..." />
        ) : (transactions?.length || 0) === 0 ? (
          <View style={styles.emptyState}>
            <VectorIcon name="wallet" size={32} color={COLORS.textSecondary} />
            <Text style={styles.emptyStateText}>No transactions yet</Text>
            <Text style={styles.emptyStateSubtext}>
              Your transaction history will appear here
            </Text>
          </View>
        ) : (
          <FlatList
            data={transactions || []}
            renderItem={renderTransactionItem}
            keyExtractor={item => item._id}
            showsVerticalScrollIndicator={false}
            scrollEnabled={false}
          />
        )}
      </View>
    </View>
  );

  const renderHeader = () => (
    <View style={styles.header}>
      <View>
        <Text style={styles.headerTitle}>
          {isGuest
            ? 'Guest Wallet'
            : isProvider
            ? 'Earnings & Wallet'
            : 'Wallet'}
        </Text>
        <Text style={styles.headerSubtitle}>
          {isProvider
            ? 'Manage your earnings and transactions'
            : 'Manage your wallet and transactions'}
        </Text>
      </View>
    </View>
  );

  const renderStatsCards = () => {
    const statsData = isProvider
      ? [
          {
            icon: 'trending-up',
            label: 'Total Earnings',
            value: stats.totalEarnings,
            color: 'green',
          },
          {
            icon: 'calendar',
            label: 'This Month',
            value: stats.thisMonth,
            color: 'blue',
          },
          {
            icon: 'wallet',
            label: 'Wallet Balance',
            value: stats.walletBalance,
            color: 'indigo',
          },
          {
            icon: 'arrow-down',
            label: 'Total Spent',
            value: stats.totalSpent,
            color: 'red',
          },
          {
            icon: 'download',
            label: 'Total Withdrawn',
            value: stats.withdrawn,
            color: 'purple',
          },
        ]
      : [
          {
            icon: 'wallet',
            label: 'Wallet Balance',
            value: stats.walletBalance,
            color: 'indigo',
          },
          {
            icon: 'arrow-down',
            label: 'Total Spent',
            value: stats.totalSpent,
            color: 'red',
          },
        ];

    console.log('💳 Rendering stats cards:', {
      isProvider,
      statsData: statsData.map(s => ({ label: s.label, value: s.value })),
      currentStats: stats,
    });

    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.statsContainer}
        contentContainerStyle={styles.statsContent}
      >
        {statsData.map((stat, index) => (
          <View key={index} style={styles.statCard}>
            <View
              style={[
                styles.statIcon,
                { backgroundColor: getStatColor(stat.color) },
              ]}
            >
              <VectorIcon name={stat.icon} size={20} color="#FFFFFF" />
            </View>
            <Text style={styles.statLabel}>{stat.label}</Text>
            <Text style={styles.statValue}>₹{stat.value.toLocaleString()}</Text>
          </View>
        ))}
      </ScrollView>
    );
  };

  const getStatColor = color => {
    const colors = {
      green: '#10B981',
      blue: '#3B82F6',
      indigo: '#6366F1',
      red: '#EF4444',
      purple: '#8B5CF6',
    };
    return colors[color] || colors.indigo;
  };

  const renderTabs = () => {
    const tabs = isProvider
      ? [
          { id: 'overview', label: 'Overview' },
          { id: 'addmoney', label: 'Add Money' },
          { id: 'withdraw', label: 'Withdraw' },
          { id: 'transactions', label: 'Transactions' },
          { id: 'withdrawals', label: 'Withdrawals' },
        ]
      : isGuest
      ? []
      : [
          { id: 'overview', label: 'Overview' },
          { id: 'addmoney', label: 'Add Money' },
          { id: 'transactions', label: 'Transactions' },
        ];

    if (tabs.length === 0) return null;

    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsContainer}
        contentContainerStyle={styles.tabsContent}
      >
        {tabs.map(tab => (
          <TouchableOpacity
            key={tab.id}
            onPress={() => setActiveTab(tab.id)}
            style={[styles.tab, activeTab === tab.id && styles.activeTab]}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === tab.id && styles.activeTabText,
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {renderHeader()}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Stats Cards for Provider */}
        {isProvider && renderStatsCards()}

        {/* Tabs */}
        {renderTabs()}

        {/* Tab Content */}
        {renderTabContent()}

        {/* Guest Simple Wallet */}
        {isGuest && renderGuestWallet()}
      </ScrollView>

      {/* Loading Overlay */}
      {loading && <LoadingSpinner overlay text="Loading wallet..." />}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: SPACING.xl,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.surface,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  headerTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  headerSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },

  // Stats Cards
  statsContainer: {
    marginVertical: SPACING.lg,
  },
  statsContent: {
    paddingHorizontal: SPACING.lg,
  },
  statCard: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    marginRight: SPACING.md,
    minWidth: 120,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  statLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.xs,
  },
  statValue: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },

  // Tabs
  tabsContainer: {
    marginVertical: SPACING.md,
  },
  tabsContent: {
    paddingHorizontal: SPACING.lg,
  },
  tab: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    marginRight: SPACING.sm,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  activeTab: {
    backgroundColor: COLORS.primary,
  },
  tabText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  activeTabText: {
    color: COLORS.surface,
  },

  // Tab Content
  tabContent: {
    paddingHorizontal: SPACING.lg,
    marginBottom: SPACING.lg,
  },

  // Overview
  overviewGrid: {
    gap: SPACING.lg,
  },
  quickStatsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  cardSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  quickStatsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  quickStatItem: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#F8FAFC',
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    alignItems: 'center',
  },
  quickStatLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginVertical: SPACING.xs,
  },
  quickStatValue: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },

  // Cards
  recentTransactionsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  addMoneyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  withdrawCard: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  withdrawalsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  transactionsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },

  // Card Header
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  cardHeaderText: {
    marginLeft: SPACING.md,
  },

  // Balance Display
  balanceDisplay: {
    backgroundColor: '#F0F9FF',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  balanceLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  balanceAmount: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    color: COLORS.primary,
  },

  // Input Section
  inputSection: {
    marginBottom: SPACING.lg,
  },
  inputLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: BORDER_RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  inputIcon: {
    marginRight: SPACING.sm,
  },
  textInput: {
    flex: 1,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
  },
  inputHint: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },

  // Quick Amounts
  quickAmounts: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
  },
  quickAmountButton: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
    flex: 1,
    marginHorizontal: SPACING.xs,
    alignItems: 'center',
  },
  quickAmountText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },

  // Info Box
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#EBF8FF',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
  },
  infoText: {
    fontSize: FONT_SIZES.sm,
    color: '#1E40AF',
    marginLeft: SPACING.sm,
    flex: 1,
    lineHeight: 18,
  },

  // Bank Details
  bankDetailsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  bankDetailsText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    marginLeft: SPACING.sm,
    fontWeight: '500',
  },
  noBankDetailsText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.error,
    marginLeft: SPACING.sm,
  },

  // Action Button
  actionButton: {
    marginTop: SPACING.md,
  },

  // Transactions
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  seeAllText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '600',
  },
  transactionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    marginBottom: SPACING.sm,
  },
  transactionIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  transactionDetails: {
    flex: 1,
  },
  transactionTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '500',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  transactionDate: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  transactionStatusContainer: {
    alignSelf: 'flex-start',
  },
  transactionStatus: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    backgroundColor: '#E5E7EB',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: BORDER_RADIUS.sm,
  },
  transactionAmountContainer: {
    alignItems: 'flex-end',
  },
  transactionAmountText: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
  },

  // Withdrawals
  withdrawalItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
  },
  withdrawalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  withdrawalDetails: {
    flex: 1,
    marginLeft: SPACING.md,
  },
  withdrawalBank: {
    fontSize: FONT_SIZES.md,
    fontWeight: '500',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  withdrawalDate: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  withdrawalAmountContainer: {
    alignItems: 'flex-end',
  },
  withdrawalAmount: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  withdrawalStatus: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: BORDER_RADIUS.sm,
  },
  withdrawalStatusText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
  },

  // Guest Wallet
  guestWallet: {
    paddingHorizontal: SPACING.lg,
  },
  guestBalanceCard: {
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  guestBalanceLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.surface,
    opacity: 0.9,
    marginBottom: SPACING.xs,
  },
  guestBalanceAmount: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    color: COLORS.surface,
    marginBottom: SPACING.lg,
  },
  guestActions: {
    width: '100%',
  },
  guestActionButton: {
    backgroundColor: COLORS.surface,
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    paddingVertical: SPACING.xl,
  },
  emptyStateText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: SPACING.md,
    textAlign: 'center',
  },
  emptyStateSubtext: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    textAlign: 'center',
  },
});

export default WalletScreen;
