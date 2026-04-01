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
  Linking,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { WebView } from 'react-native-webview';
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
import { useTranslation } from 'react-i18next';

const WalletScreen = ({ navigation, route }) => {
  const { t } = useTranslation();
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
  
  // WebView state for PhonePe payment
  const [isWebViewVisible, setWebViewVisible] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState('');
  const [merchantTransactionId, setMerchantTransactionId] = useState('');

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

    // Check if we need to check payment status (from deep link)
    if (route.params?.checkPaymentStatus && route.params?.transactionId) {
      console.log('💳 Deep link payment status check:', route.params.transactionId);
      setTimeout(() => {
        checkPaymentStatus(route.params.transactionId);
      }, 1000);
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
    if (!addMoneyAmount || parseFloat(addMoneyAmount) < 1) {
      Alert.alert(t('wallet.invalidAmount'), t('earnings.enterValidAmount') || 'Please enter a valid amount (minimum ₹1)');
      return;
    }

    if (parseFloat(addMoneyAmount) > 100000) {
      Alert.alert(t('earnings.amountTooHigh') || 'Amount Too High', t('earnings.maxAmount100k') || 'Maximum amount is ₹1,00,000');
      return;
    }

    setSubmitting(true);
    try {
      console.log('💳 Initiating PhonePe payment...', {
        amount: addMoneyAmount,
        userId: user?._id,
      });

      const result = await paymentService.addMoneyToWallet(
        parseFloat(addMoneyAmount),
        user?._id || guest?._id,
        user?.fullName || user?.name || 'Mobile User',
        user?.mobile || user?.phone || '9999999999'
      );

      if (result.success && result.paymentUrl) {
        console.log('✅ Payment URL received, opening in WebView');
        
        // Store transaction ID for status check
        setMerchantTransactionId(result.transactionId);
        
        // Open payment URL in WebView
        setCheckoutUrl(result.paymentUrl);
        setWebViewVisible(true);
        setSubmitting(false);
      }
    } catch (error) {
      console.error('❌ Payment error:', error);
      Alert.alert(
        t('wallet.paymentFailed'),
        error.message || t('wallet.failedToAddMoney'),
      );
      setSubmitting(false);
    }
  };

  // Handle WebView navigation to detect payment success/failure and UPI redirects
  const handleWebViewNavigation = (navState) => {
    const { url, navigationType } = navState;
    console.log('🌐 WebView navigation:', { url, navigationType });

    // Handle UPI app redirections (open in external UPI apps)
    if (url.startsWith('upi://') || 
        url.startsWith('phonepe://') || 
        url.startsWith('paytmmp://') || 
        url.startsWith('gpay://') ||
        url.startsWith('tez://') ||
        url.includes('intent://')) {
      console.log('📱 UPI/Intent redirect detected:', url);
      
      // Extract actual URL from intent if needed
      let targetUrl = url;
      if (url.includes('intent://')) {
        // Parse Android intent URL
        const intentMatch = url.match(/intent:\/\/([^#]+)#Intent;/);
        if (intentMatch) {
          targetUrl = intentMatch[0];
        }
      }
      
      // Open UPI URL in external app
      Linking.canOpenURL(targetUrl)
        .then(supported => {
          if (supported) {
            console.log('✅ Opening UPI app:', targetUrl);
            Linking.openURL(targetUrl);
          } else {
            console.warn('⚠️ Cannot open UPI URL:', targetUrl);
            Alert.alert(
              t('common.error'),
              'UPI app not found. Please install a UPI app to continue.',
            );
          }
        })
        .catch(err => {
          console.error('❌ Error opening UPI URL:', err);
          Alert.alert(
            t('common.error'),
            'Failed to open UPI app. Please try again.',
          );
        });
      
      // Don't close WebView, user will return after UPI payment
      return false;
    }

    // Check if redirected to success or failure page
    if (url.includes('/payment-success') || url.includes('payment-success') || url.includes('success=true')) {
      console.log('✅ Payment success detected, closing WebView');
      setWebViewVisible(false);
      setCheckoutUrl('');
      
      // Check payment status
      if (merchantTransactionId) {
        checkPaymentStatus(merchantTransactionId);
      }
    } else if (url.includes('/payment-failed') || url.includes('payment-failed') || url.includes('success=false')) {
      console.log('❌ Payment failed detected');
      setWebViewVisible(false);
      setCheckoutUrl('');
      Alert.alert(
        t('common.error'),
        t('earnings.paymentFailed') || 'Payment failed. Please try again.',
      );
    }
  };

  const checkPaymentStatus = async transactionId => {
    try {
      setSubmitting(true);

      console.log('🔍 Checking payment status for:', transactionId);

      let attempts = 0;
      const maxAttempts = 10; // Poll for 30 seconds (10 * 3s)

      const pollStatus = async () => {
        try {
          console.log(`📊 Polling attempt ${attempts + 1}/${maxAttempts}`);

          const result = await paymentService.checkPaymentStatus(
            transactionId,
            user?._id || guest?._id,
          );

          console.log('📊 Payment status:', result);

          if (result.success) {
            const status = result.status;

            if (status === 'COMPLETED') {
              console.log('✅ Payment completed successfully!');
              setSubmitting(false);
              Alert.alert(
                t('common.success'),
                t('earnings.paymentSuccessful')?.replace('{{amount}}', addMoneyAmount) ||
                  'Payment completed successfully! Your wallet has been credited.',
                [
                  {
                    text: t('common.ok'),
                    onPress: () => {
                      setAddMoneyAmount('');
                      loadWalletData();
                    },
                  },
                ],
              );
              return true; // Stop polling
            } else if (status === 'FAILED') {
              console.log('❌ Payment failed');
              setSubmitting(false);
              Alert.alert(
                t('common.error'),
                t('earnings.paymentFailed') || 'Payment failed. Please try again.',
              );
              return true; // Stop polling
            } else if (status === 'InProgress' || status === 'PENDING') {
              console.log('⏳ Payment still in progress...');
              attempts++;

              if (attempts >= maxAttempts) {
                console.log('⏱️ Polling timeout');
                setSubmitting(false);
                Alert.alert(
                  t('earnings.paymentPending') || 'Payment Pending',
                  t('earnings.paymentTakingLonger') ||
                    'Payment is taking longer than expected. Please check your transaction history.',
                  [
                    {
                      text: t('common.ok'),
                      onPress: () => {
                        setAddMoneyAmount('');
                        loadWalletData();
                      },
                    },
                  ],
                );
                return true; // Stop polling
              }

              // Continue polling after 3 seconds
              setTimeout(pollStatus, 3000);
              return false;
            }
          }
        } catch (error) {
          console.error('❌ Error checking payment status:', error);
          attempts++;

          if (attempts < maxAttempts) {
            setTimeout(pollStatus, 3000);
          } else {
            setSubmitting(false);
            Alert.alert(
              t('common.error'),
              t('earnings.failedToCheckPaymentStatus') ||
                'Failed to check payment status',
            );
          }
        }
      };

      // Start polling
      await pollStatus();
    } catch (error) {
      console.error('❌ Error in checkPaymentStatus:', error);
      setSubmitting(false);
      Alert.alert(
        t('common.error'),
        t('earnings.failedToCheckPaymentStatus') ||
          'Failed to check payment status',
      );
    }
  };

  const handleWithdrawal = async () => {
    if (!withdrawAmount || parseFloat(withdrawAmount) < 100) {
      Alert.alert(t('wallet.invalidAmount'), t('wallet.minimumWithdrawalAmount'));
      return;
    }

    if (parseFloat(withdrawAmount) > stats.walletBalance) {
      Alert.alert(
        t('wallet.insufficientBalance'),
        t('wallet.withdrawalExceedsBalance'),
      );
      return;
    }

    // Check if bank details are available
    if (!user?.bankDetails || !user.bankDetails.accountNumber) {
      Alert.alert(
        t('wallet.bankDetailsRequired'),
        t('wallet.addBankDetailsFirst'),
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('wallet.addBankDetails'),
            onPress: () => {
              // Navigate to bank details screen or show modal
              Alert.alert(
                t('wallet.featureComingSoon'),
                t('wallet.bankDetailsManagementSoon'),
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
          t('common.success'),
          `${result.message}\n\n${t('wallet.estimatedTime')}: ${result.estimatedTime}`,
        );
        setWithdrawAmount('');
        await loadWalletData();
        await fetchWithdrawalHistory();
      }
    } catch (error) {
      console.error('❌ Withdrawal error:', error);
      Alert.alert(
        t('wallet.withdrawalFailed'),
        error.message || t('wallet.failedToProcessWithdrawal'),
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
      return `${t('wallet.bankTransfer')} - ${
        transaction.description?.split(' - ')[1] || t('wallet.bankAccount')
      }`;
    }
    return transaction.description || t('wallet.transaction');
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
          <Text style={styles.cardTitle}>{t('wallet.quickStats')}</Text>
          <View style={styles.quickStatsGrid}>
            <View style={styles.quickStatItem}>
              <VectorIcon name="trending-up" size={16} color="#10B981" />
              <Text style={styles.quickStatLabel}>{t('wallet.totalEarnings')}</Text>
              <Text style={styles.quickStatValue}>
                ₹{stats.totalEarnings.toLocaleString()}
              </Text>
            </View>

            <View style={styles.quickStatItem}>
              <VectorIcon name="calendar" size={16} color={COLORS.primary} />
              <Text style={styles.quickStatLabel}>{t('wallet.thisMonth')}</Text>
              <Text style={styles.quickStatValue}>
                ₹{stats.thisMonth.toLocaleString()}
              </Text>
            </View>

            <View style={styles.quickStatItem}>
              <VectorIcon name="wallet" size={16} color="#6366F1" />
              <Text style={styles.quickStatLabel}>{t('wallet.availableBalance')}</Text>
              <Text style={styles.quickStatValue}>
                ₹{stats.walletBalance.toLocaleString()}
              </Text>
            </View>

            <View style={styles.quickStatItem}>
              <VectorIcon name="arrow-down" size={16} color="#EF4444" />
              <Text style={styles.quickStatLabel}>{t('wallet.totalSpent')}</Text>
              <Text style={styles.quickStatValue}>
                ₹{stats.totalSpent.toLocaleString()}
              </Text>
            </View>
          </View>
        </View>

        {/* Recent Transactions */}
        <View style={styles.recentTransactionsCard}>
          <Text style={styles.cardTitle}>{t('wallet.recentTransactions')}</Text>
          {(transactions?.length || 0) === 0 ? (
            <View style={styles.emptyState}>
              <VectorIcon
                name="wallet"
                size={32}
                color={COLORS.textSecondary}
              />
              <Text style={styles.emptyStateText}>{t('wallet.noTransactions')}</Text>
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
          <VectorIcon name="add" size={24} color={COLORS.primary} />
          <View style={styles.cardHeaderText}>
            <Text style={styles.cardTitle}>{t('wallet.addMoneyToWallet')}</Text>
            <Text style={styles.cardSubtitle}>
              {t('wallet.rechargeWalletForConsultations')}
            </Text>
          </View>
        </View>

        <View style={styles.balanceDisplay}>
          <Text style={styles.balanceLabel}>{t('wallet.currentBalance')}</Text>
          <Text style={styles.balanceAmount}>
            ₹{stats.walletBalance.toLocaleString()}
          </Text>
        </View>

        <View style={styles.inputSection}>
          <Text style={styles.inputLabel}>{t('wallet.amountToAdd')}</Text>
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
              placeholder={t('wallet.enterAmount')}
              keyboardType="numeric"
              placeholderTextColor={COLORS.textSecondary}
            />
          </View>
          <Text style={styles.inputHint}>Minimum: ₹1 | Maximum: ₹1,00,000</Text>
        </View>

        {/* Quick Amount Buttons */}
        <View style={styles.quickAmounts}>
          {[50, 100, 200, 500].map(amount => (
            <TouchableOpacity
              key={amount}
              onPress={() => setAddMoneyAmount(amount.toString())}
              style={styles.quickAmountButton}
            >
              <Text style={styles.quickAmountText}>₹{amount}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Button
          title={submitting ? t('wallet.processing') : t('wallet.addMoneyToWallet')}
          onPress={handleAddMoney}
          disabled={
            submitting || !addMoneyAmount || parseFloat(addMoneyAmount) < 1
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
            <Text style={styles.cardTitle}>{t('wallet.withdrawFunds')}</Text>
            <Text style={styles.cardSubtitle}>
              {t('wallet.transferToBankAccount')}
            </Text>
          </View>
        </View>

        <View style={styles.balanceDisplay}>
          <Text style={styles.balanceLabel}>{t('wallet.currentWalletBalance')}</Text>
          <Text style={styles.balanceAmount}>
            ₹{stats.walletBalance.toLocaleString()}
          </Text>
        </View>

        <View style={styles.inputSection}>
          <Text style={styles.inputLabel}>{t('wallet.amountToWithdraw')}</Text>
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
              placeholder={t('wallet.enterAmount')}
              keyboardType="numeric"
              placeholderTextColor={COLORS.textSecondary}
            />
          </View>
          <Text style={styles.inputHint}>{t('wallet.minimumWithdrawalHint')}</Text>
        </View>

        <View style={styles.inputSection}>
          <Text style={styles.inputLabel}>{t('wallet.bankAccount')}</Text>
          <View style={styles.bankDetailsContainer}>
            <VectorIcon name="card" size={20} color={COLORS.textSecondary} />
            {user?.bankDetails?.accountNumber ? (
              <Text style={styles.bankDetailsText}>
                {user.bankDetails.bankName} - ****
                {user.bankDetails.accountNumber.slice(-4)}
              </Text>
            ) : (
              <Text style={styles.noBankDetailsText}>
                {t('wallet.noBankAccountAdded')}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.infoBox}>
          <VectorIcon name="info" size={16} color={COLORS.primary} />
          <Text style={styles.infoText}>
            {t('wallet.withdrawalProcessInfo')}
          </Text>
        </View>

        <Button
          title={submitting ? t('wallet.processing') : t('wallet.requestWithdrawal')}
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
        <Text style={styles.cardTitle}>{t('wallet.withdrawalHistory')}</Text>

        {(withdrawalHistory?.length || 0) === 0 ? (
          <View style={styles.emptyState}>
            <VectorIcon
              name="download"
              size={32}
              color={COLORS.textSecondary}
            />
            <Text style={styles.emptyStateText}>{t('wallet.noWithdrawals')}</Text>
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
            {item.bankDetails?.bankName || t('wallet.unknownBank')} ****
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
              {item.status || t('wallet.pending')}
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
        return { backgroundColor: COLORS.primary + '20' };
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
        return { color: COLORS.primary };
      default:
        return { color: '#EF4444' };
    }
  };

  const renderGuestWallet = () => (
    <View style={styles.guestWallet}>
      <View style={styles.guestBalanceCard}>
        <Text style={styles.guestBalanceLabel}>{t('wallet.guestWalletBalance')}</Text>
        <Text style={styles.guestBalanceAmount}>
          ₹{(balance || 0).toLocaleString()}
        </Text>

        <View style={styles.guestActions}>
          <TouchableOpacity
            style={styles.guestAddFundsButton}
            onPress={() => {
              console.log('💰 Add Funds button pressed in WalletScreen');
              console.log('💰 Navigating to GuestWallet screen');
              navigation.navigate('GuestWallet');
            }}
            activeOpacity={0.8}
          >
            <VectorIcon name="add-circle" size={24} color="#FFFFFF" />
            <Text style={styles.guestAddFundsText}>{t('wallet.addFunds')}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {renderTransactions()}
    </View>
  );

  const renderTransactions = () => (
    <View style={styles.tabContent}>
      <View style={styles.transactionsCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.cardTitle}>{t('wallet.transactionHistory')}</Text>
          <TouchableOpacity>
            <Text style={styles.seeAllText}>{t('wallet.seeAll')}</Text>
          </TouchableOpacity>
        </View>

        {loading && (transactions?.length || 0) === 0 ? (
          <LoadingSpinner text={t('wallet.loadingTransactions')} />
        ) : (transactions?.length || 0) === 0 ? (
          <View style={styles.emptyState}>
            <VectorIcon name="wallet" size={32} color={COLORS.textSecondary} />
            <Text style={styles.emptyStateText}>{t('wallet.noTransactions')}</Text>
            <Text style={styles.emptyStateSubtext}>
              {t('wallet.transactionHistoryAppear')}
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
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.goBack()}
      >
        <VectorIcon name="arrow-back" size={24} color={COLORS.textPrimary} />
      </TouchableOpacity>
      <View>
        <Text style={styles.headerTitle}>
          {isGuest
            ? t('wallet.guestWallet')
            : isProvider
            ? t('wallet.earningsAndWallet')
            : t('wallet.wallet')}
        </Text>
        <Text style={styles.headerSubtitle}>
          {isProvider
            ? t('wallet.manageEarningsTransactions')
            : t('wallet.manageWalletTransactions')}
        </Text>
      </View>
    </View>
  );

  const renderStatsCards = () => {
    const statsData = isProvider
      ? [
          {
            icon: 'trending-up',
            label: t('wallet.totalEarnings'),
            value: stats.totalEarnings,
            color: 'green',
          },
          {
            icon: 'calendar',
            label: t('wallet.thisMonth'),
            value: stats.thisMonth,
            color: 'blue',
          },
          {
            icon: 'wallet',
            label: t('wallet.walletBalance'),
            value: stats.walletBalance,
            color: 'indigo',
          },
          {
            icon: 'arrow-down',
            label: t('wallet.totalSpent'),
            value: stats.totalSpent,
            color: 'red',
          },
          {
            icon: 'download',
            label: t('wallet.totalWithdrawn'),
            value: stats.withdrawn,
            color: 'purple',
          },
        ]
      : [
          {
            icon: 'wallet',
            label: t('wallet.walletBalance'),
            value: stats.walletBalance,
            color: 'indigo',
          },
          {
            icon: 'arrow-down',
            label: t('wallet.totalSpent'),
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
      blue: COLORS.primary,
      indigo: '#6366F1',
      red: '#EF4444',
      purple: '#8B5CF6',
    };
    return colors[color] || colors.indigo;
  };

  const renderTabs = () => {
    const tabs = isProvider
      ? [
          { id: 'overview', label: t('wallet.overview') },
          { id: 'addmoney', label: t('wallet.addMoney') },
          { id: 'withdraw', label: t('wallet.withdraw') },
          { id: 'transactions', label: t('wallet.transactions') },
          { id: 'withdrawals', label: t('wallet.withdrawals') },
        ]
      : isGuest
      ? []
      : [
          { id: 'overview', label: t('wallet.overview') },
          { id: 'addmoney', label: t('wallet.addMoney') },
          { id: 'transactions', label: t('wallet.transactions') },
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
      {loading && <LoadingSpinner overlay text={t('wallet.loadingWallet')} />}
      
      {/* PhonePe WebView Modal */}
      <Modal
        visible={isWebViewVisible}
        onRequestClose={() => {
          setWebViewVisible(false);
          setCheckoutUrl('');
          Alert.alert(t('common.cancelled'), t('earnings.paymentFailed') || 'Payment cancelled');
        }}
        animationType="slide"
        statusBarTranslucent={false}
      >
        <View style={styles.webViewContainer}>
          <View style={styles.webViewHeader}>
            <Text style={styles.webViewTitle}>PhonePe Payment</Text>
            <TouchableOpacity
              onPress={() => {
                setWebViewVisible(false);
                setCheckoutUrl('');
                Alert.alert(t('common.cancelled'), t('earnings.paymentFailed') || 'Payment cancelled');
              }}
              style={styles.closeWebViewButton}
            >
              <VectorIcon name="x" size={24} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>
          
          {checkoutUrl ? (
            <WebView
              source={{ uri: checkoutUrl }}
              style={styles.webView}
              onNavigationStateChange={handleWebViewNavigation}
              onShouldStartLoadWithRequest={(request) => {
                const { url } = request;
                console.log('🔍 Should start load:', url);
                
                // Handle UPI and payment app URLs
                if (url.startsWith('upi://') || 
                    url.startsWith('phonepe://') || 
                    url.startsWith('paytmmp://') || 
                    url.startsWith('gpay://') ||
                    url.startsWith('tez://') ||
                    url.includes('intent://')) {
                  console.log('📱 Intercepting UPI/Intent URL:', url);
                  
                  // Extract actual URL from intent if needed
                  let targetUrl = url;
                  if (url.includes('intent://')) {
                    const intentMatch = url.match(/intent:\/\/([^#]+)#Intent;/);
                    if (intentMatch) {
                      targetUrl = intentMatch[0];
                    }
                  }
                  
                  Linking.canOpenURL(targetUrl)
                    .then(supported => {
                      if (supported) {
                        console.log('✅ Opening external app:', targetUrl);
                        Linking.openURL(targetUrl);
                      } else {
                        console.warn('⚠️ App not found for URL:', targetUrl);
                        Alert.alert(
                          t('common.error'),
                          'Required app not found. Please install the app to continue.',
                        );
                      }
                    })
                    .catch(err => {
                      console.error('❌ Error opening URL:', err);
                    });
                  
                  return false; // Prevent WebView from loading the URL
                }
                
                // Allow all other URLs to load in WebView
                return true;
              }}
              onMessage={(event) => {
                // Handle messages from injected JavaScript
                const data = event.nativeEvent.data;
                console.log('📨 Message from WebView:', data);
                
                try {
                  const message = JSON.parse(data);
                  if (message.type === 'UPI_REDIRECT' && message.url) {
                    console.log('📱 UPI redirect from JS:', message.url);
                    Linking.openURL(message.url).catch(err => {
                      console.error('❌ Failed to open UPI app:', err);
                    });
                  }
                } catch (e) {
                  console.log('📨 Non-JSON message:', data);
                }
              }}
              injectedJavaScript={`
                (function() {
                  // Intercept window.location changes
                  const originalWindowLocation = window.location;
                  Object.defineProperty(window, 'location', {
                    get: function() {
                      return originalWindowLocation;
                    },
                    set: function(url) {
                      console.log('🔍 JS Location change:', url);
                      if (url.startsWith('upi://') || 
                          url.startsWith('phonepe://') || 
                          url.startsWith('paytmmp://') || 
                          url.startsWith('gpay://') ||
                          url.startsWith('tez://') ||
                          url.includes('intent://')) {
                        window.ReactNativeWebView.postMessage(JSON.stringify({
                          type: 'UPI_REDIRECT',
                          url: url
                        }));
                      } else {
                        originalWindowLocation.href = url;
                      }
                    }
                  });
                  
                  // Intercept anchor clicks
                  document.addEventListener('click', function(e) {
                    let target = e.target;
                    while (target && target.tagName !== 'A') {
                      target = target.parentElement;
                    }
                    
                    if (target && target.href) {
                      const href = target.href;
                      console.log('🔍 Link clicked:', href);
                      
                      if (href.startsWith('upi://') || 
                          href.startsWith('phonepe://') || 
                          href.startsWith('paytmmp://') || 
                          href.startsWith('gpay://') ||
                          href.startsWith('tez://') ||
                          href.includes('intent://')) {
                        e.preventDefault();
                        window.ReactNativeWebView.postMessage(JSON.stringify({
                          type: 'UPI_REDIRECT',
                          url: href
                        }));
                      }
                    }
                  }, true);
                  
                  // Log page load
                  console.log('✅ Payment page loaded:', window.location.href);
                  window.ReactNativeWebView.postMessage(JSON.stringify({
                    type: 'PAGE_LOADED',
                    url: window.location.href
                  }));
                })();
                true;
              `}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              thirdPartyCookiesEnabled={true}
              sharedCookiesEnabled={true}
              startInLoadingState={true}
              scalesPageToFit={true}
              mixedContentMode="always"
              allowsInlineMediaPlayback={true}
              mediaPlaybackRequiresUserAction={false}
              setSupportMultipleWindows={false}
              allowFileAccess={true}
              allowUniversalAccessFromFileURLs={true}
              originWhitelist={['*']}
              userAgent="Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.120 Mobile Safari/537.36"
              onError={(syntheticEvent) => {
                const { nativeEvent } = syntheticEvent;
                console.warn('⚠️ WebView error:', nativeEvent);
                
                // Check if error is due to UPI redirect (this is expected)
                if (nativeEvent.url && (
                  nativeEvent.url.startsWith('upi://') ||
                  nativeEvent.url.startsWith('phonepe://') ||
                  nativeEvent.url.startsWith('intent://')
                )) {
                  console.log('✅ UPI redirect error (expected), attempting to open app');
                  Linking.openURL(nativeEvent.url).catch(err => {
                    console.error('❌ Failed to open UPI app:', err);
                  });
                  return; // Don't show error for UPI redirects
                }
                
                // Show error for actual failures
                setWebViewVisible(false);
                setCheckoutUrl('');
                Alert.alert(t('common.error'), 'Payment page failed to load. Please try again.');
              }}
              onHttpError={(syntheticEvent) => {
                const { nativeEvent } = syntheticEvent;
                console.warn('⚠️ HTTP error:', nativeEvent.statusCode, nativeEvent.url);
              }}
              renderLoading={() => (
                <View style={styles.webViewLoading}>
                  <ActivityIndicator size="large" color={COLORS.primary} />
                  <Text style={styles.webViewLoadingText}>Loading payment page...</Text>
                </View>
              )}
            />
          ) : (
            <View style={styles.webViewLoading}>
              <ActivityIndicator size="large" color={COLORS.primary} />
              <Text style={styles.webViewLoadingText}>Preparing payment...</Text>
            </View>
          )}
        </View>
      </Modal>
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
  backButton: {
    marginRight: SPACING.sm,
    padding: SPACING.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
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
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.xl,
    alignItems: 'center',
    marginBottom: SPACING.lg,
    elevation: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  guestBalanceLabel: {
    fontSize: FONT_SIZES.md,
    color: COLORS.surface,
    opacity: 0.9,
    marginBottom: SPACING.sm,
    fontWeight: '600',
  },
  guestBalanceAmount: {
    fontSize: 48,
    fontWeight: '900',
    color: COLORS.surface,
    marginBottom: SPACING.xl,
    letterSpacing: 1,
  },
  guestActions: {
    width: '100%',
  },
  guestAddFundsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    borderRadius: BORDER_RADIUS.xl,
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.xl,
    gap: SPACING.sm,
    elevation: 6,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    minHeight: 56,
  },
  guestAddFundsText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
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
  
  // WebView Modal Styles
  webViewContainer: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  webViewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.md,
    backgroundColor: COLORS.primary,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  webViewTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  closeWebViewButton: {
    padding: SPACING.sm,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: BORDER_RADIUS.md,
  },
  webView: {
    flex: 1,
  },
  webViewLoading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.md,
  },
  webViewLoadingText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
  },
});

export default WalletScreen;
