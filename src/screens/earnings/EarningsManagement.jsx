import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  ScrollView,
  Alert,
  RefreshControl,
  Modal,
  TextInput,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { WebView } from 'react-native-webview';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import { selectUser, selectTokens } from '../../store/slices/authSlice';
import VectorIcon from '../../components/common/VectorIcon';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Button from '../../components/common/Button';
import api from '../../services/api';
import { API_BASE_URL } from '../../config/api';
import { useTranslation } from 'react-i18next';

const EarningsManagement = ({ navigation }) => {
  const { t } = useTranslation();
  const user = useSelector(selectUser);
  const tokens = useSelector(selectTokens);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [earningsData, setEarningsData] = useState({
    totalEarnings: 0,
    thisMonth: 0,
    walletBalance: 0,
    withdrawn: 0,
    totalSpent: 0,
    monthlySpent: 0,
    netEarnings: 0,
    netMonthly: 0,
    pending: 0,
  });
  const [transactions, setTransactions] = useState([]);
  const [bankDetails, setBankDetails] = useState({
    accountNumber: '',
    ifscCode: '',
    accountHolderName: '',
    bankName: '',
  });
  const [showBankDetailsModal, setShowBankDetailsModal] = useState(false);
  
  // WebView state for PhonePe payment
  const [isWebViewVisible, setWebViewVisible] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState('');
  const [merchantTransactionId, setMerchantTransactionId] = useState('');

  // Get the access token
  const getAccessToken = () => {
    return tokens?.accessToken || null;
  };

  useEffect(() => {
    loadEarningsData();
  }, []);

  const loadEarningsData = async () => {
    try {
      setLoading(true);

      // Check if user is authenticated
      const accessToken = getAccessToken();
      if (!accessToken) {
        Alert.alert(
          t('earnings.authRequired'),
          t('earnings.pleaseLogin'),
        );
        navigation.goBack();
        return;
      }

      await Promise.all([
        fetchEarningsOverview(),
        fetchTransactionHistory(),
        fetchBankDetails(),
      ]);
    } catch (error) {
      console.error('Error loading earnings data:', error);
      Alert.alert(t('common.error'), t('earnings.failedToLoad'));
    } finally {
      setLoading(false);
    }
  };

  const fetchEarningsOverview = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/earnings/overview`, {
        headers: {
          Authorization: `Bearer ${getAccessToken()}`,
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();
      if (result.success) {
        setEarningsData(result.data);
      } else {
        throw new Error(result.message || 'Failed to fetch earnings overview');
      }
    } catch (error) {
      console.error('Error fetching earnings overview:', error);
      // Set default data if API fails
      setEarningsData({
        totalEarnings: 0,
        thisMonth: 0,
        walletBalance: 0,
        withdrawn: 0,
        totalSpent: 0,
        monthlySpent: 0,
        netEarnings: 0,
        netMonthly: 0,
        pending: 0,
      });
    }
  };

  const fetchTransactionHistory = async () => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/earnings/transactions?limit=10`,
        {
          headers: {
            Authorization: `Bearer ${getAccessToken()}`,
            'Content-Type': 'application/json',
          },
        },
      );

      const result = await response.json();
      if (result.success && Array.isArray(result.data)) {
        setTransactions(result.data);
      } else {
        // Ensure transactions is always an array
        setTransactions([]);
      }
    } catch (error) {
      console.error('Error fetching transaction history:', error);
      // Ensure transactions is always an array on error
      setTransactions([]);
    }
  };

  const fetchBankDetails = async () => {
    try {
      // Note: GET /users/bank-details endpoint doesn't exist yet
      // For now, we'll keep the default empty bank details
      // TODO: Add GET endpoint to backend or fetch from user profile
      console.log(
        'Bank details endpoint not available, using default empty state',
      );
    } catch (error) {
      console.error('Error fetching bank details:', error);
      // Keep default empty bank details
    }
  };

  const handleSaveBankDetails = async () => {
    try {
      if (
        !bankDetails.accountNumber ||
        !bankDetails.ifscCode ||
        !bankDetails.accountHolderName
      ) {
        Alert.alert(t('common.error'), t('earnings.fillAllFields'));
        return;
      }

      const response = await api.put('/users/bank-details', bankDetails);
      if (response.data.success) {
        Alert.alert(t('common.success'), t('earnings.bankDetailsSaved'));
        setShowBankDetailsModal(false);
      } else {
        Alert.alert(
          t('common.error'),
          response.data.message || t('earnings.failedToSaveBankDetails'),
        );
      }
    } catch (error) {
      console.error('Error saving bank details:', error);
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        t('earnings.failedToSaveBankDetails');
      Alert.alert(t('common.error'), errorMessage);
    }
  };

  const handleAddMoney = () => {
    Alert.prompt(
      t('earnings.addMoney'),
      t('earnings.enterAmount') || 'Enter amount to add:',
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.continue'),
          onPress: async amount => {
            const rechargeAmount = parseFloat(amount);

            if (isNaN(rechargeAmount) || rechargeAmount < 1) {
              Alert.alert(
                t('earnings.invalidAmount') || 'Invalid Amount',
                t('earnings.enterValidAmount') || 'Please enter a valid amount',
              );
              return;
            }

            if (rechargeAmount > 100000) {
              Alert.alert(
                t('earnings.amountTooHigh') || 'Amount Too High',
                t('earnings.maxAmount100k') || 'Maximum amount is ₹1,00,000',
              );
              return;
            }

            try {
              setLoading(true);

              console.log('💳 Initiating PhonePe payment...', {
                userId: user._id || user.id,
                amount: rechargeAmount,
                mobile: user.mobile || user.phone,
              });

              // Call backend to initiate PhonePe payment
              const response = await fetch(
                `${API_BASE_URL}/phonepe/addpaymentphonepay`,
                {
                  method: 'POST',
                  headers: {
                    Authorization: `Bearer ${getAccessToken()}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    userId: user._id || user.id,
                    username: user.fullName || user.name,
                    Mobile: user.mobile || user.phone || '9999999999',
                    orderId: `WALLET_${Date.now()}`,
                    amount: rechargeAmount,
                    config: JSON.stringify({
                      method: 'post',
                      url: `${API_BASE_URL}/earnings/add-money`,
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${getAccessToken()}`,
                      },
                      data: {
                        userId: user._id || user.id,
                        amount: rechargeAmount,
                        description: 'Wallet Recharge via PhonePe',
                      },
                    }),
                  }),
                },
              );

              const result = await response.json();

              console.log('📡 Response:', result);

              if (result.url && result.url.url) {
                const paymentUrl = result.url.url;
                const transactionId = result.id;

                console.log('✅ Opening PhonePe payment URL');

                setLoading(false);

                // Open PhonePe payment page
                await openPhonePePayment(paymentUrl, transactionId);
              } else {
                throw new Error(
                  result.error ||
                    t('earnings.paymentInitiationFailed') ||
                    'Failed to initiate payment',
                );
              }
            } catch (error) {
              console.error('❌ Error initiating payment:', error);
              Alert.alert(
                t('common.error'),
                error.message ||
                  t('earnings.paymentInitiationFailed') ||
                  'Failed to initiate payment',
              );
              setLoading(false);
            }
          },
        },
      ],
      'plain-text',
      '',
      'numeric',
    );
  };

  const openPhonePePayment = async (paymentUrl, transactionId) => {
    try {
      console.log('🌐 Opening payment URL in browser:', paymentUrl);
      
      // Store transaction ID for status check
      setMerchantTransactionId(transactionId);
      
      // Open in external browser (Chrome/default browser)
      // PhonePe will redirect back to app via deep link after payment
      await Linking.openURL(paymentUrl);
      
      // Show info that payment opened in browser
      Alert.alert(
        t('earnings.paymentInProgress') || 'Payment Opened',
        t('earnings.completePaymentInBrowser') || 'Complete the payment in your browser. The app will automatically detect when payment is done.',
        [{ text: t('common.ok') }]
      );
    } catch (error) {
      console.error('❌ Error opening payment URL:', error);
      Alert.alert(
        t('common.error'),
        t('earnings.failedToOpenPaymentPage') ||
          'Failed to open payment page',
      );
    }
  };

  // Handle WebView navigation to detect payment success/failure
  const handleWebViewNavigation = (navState) => {
    const { url } = navState;
    console.log('🌐 WebView URL:', url);

    // Check if redirected to success or failure page
    if (url.includes('/payment-success') || url.includes('payment-success')) {
      console.log('✅ Payment success detected, closing WebView');
      setWebViewVisible(false);
      setCheckoutUrl('');
      
      // Check payment status
      if (merchantTransactionId) {
        checkPaymentStatus(merchantTransactionId);
      }
    } else if (url.includes('/payment-failed') || url.includes('payment-failed')) {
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
      setLoading(true);

      console.log('🔍 Checking payment status for:', transactionId);

      let attempts = 0;
      const maxAttempts = 10; // Poll for 30 seconds (10 * 3s)

      const pollStatus = async () => {
        try {
          console.log(`📊 Polling attempt ${attempts + 1}/${maxAttempts}`);

          const response = await fetch(
            `${API_BASE_URL}/phonepe/checkPayment/${transactionId}/${
              user._id || user.id
            }`,
            {
              headers: {
                Authorization: `Bearer ${getAccessToken()}`,
                'Content-Type': 'application/json',
              },
            },
          );

          const result = await response.json();

          console.log('📊 Payment status response:', result);

          if (result.success) {
            const status = result.success.status;

            if (status === 'COMPLETED') {
              console.log('✅ Payment completed successfully!');
              setLoading(false);
              Alert.alert(
                t('common.success'),
                t('earnings.paymentSuccessful') ||
                  'Payment completed successfully! Your wallet has been credited.',
                [
                  {
                    text: t('common.ok'),
                    onPress: () => loadEarningsData(), // Refresh data
                  },
                ],
              );
              return true; // Stop polling
            } else if (status === 'FAILED') {
              console.log('❌ Payment failed');
              setLoading(false);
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
                setLoading(false);
                Alert.alert(
                  t('earnings.paymentPending') || 'Payment Pending',
                  t('earnings.paymentTakingLonger') ||
                    'Payment is taking longer than expected. Please check your transaction history.',
                  [
                    {
                      text: t('common.ok'),
                      onPress: () => loadEarningsData(),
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
            setLoading(false);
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
      setLoading(false);
      Alert.alert(
        t('common.error'),
        t('earnings.failedToCheckPaymentStatus') ||
          'Failed to check payment status',
      );
    }
  };

  const handleWithdraw = async () => {
    if (earningsData.walletBalance <= 0) {
      Alert.alert(
        t('earnings.insufficientBalance'),
        t('earnings.needMoneyToWithdraw'),
      );
      return;
    }

    // Check if bank details are available
    if (
      !bankDetails.accountNumber ||
      !bankDetails.ifscCode ||
      !bankDetails.accountHolderName
    ) {
      Alert.alert(
        t('earnings.bankDetailsRequired'),
        t('earnings.addBankDetailsFirst'),
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('earnings.addBankDetails'),
            onPress: () => setShowBankDetailsModal(true),
          },
        ],
      );
      return;
    }

    Alert.prompt(
      t('earnings.withdrawMoney'),
      `${t('earnings.availableBalance')}: ₹${earningsData.walletBalance.toLocaleString()}\n\n${t('earnings.enterAmountToWithdraw')}:`,
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('earnings.withdraw'),
          onPress: async amount => {
            const withdrawAmount = parseFloat(amount);
            if (isNaN(withdrawAmount) || withdrawAmount <= 0) {
              Alert.alert(t('earnings.invalidAmount'), t('earnings.enterValidAmount'));
              return;
            }

            if (withdrawAmount > earningsData.walletBalance) {
              Alert.alert(
                t('earnings.insufficientBalance'),
                t('earnings.withdrawalExceedsBalance'),
              );
              return;
            }

            try {
              setLoading(true);
              const accessToken = getAccessToken();
              if (!accessToken) {
                throw new Error('No access token available');
              }

              const response = await fetch(
                `${API_BASE_URL}/earnings/withdraw`,
                {
                  method: 'POST',
                  headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({ amount: withdrawAmount }),
                },
              );

              const result = await response.json();
              if (result.success) {
                Alert.alert(
                  t('common.success'),
                  t('earnings.withdrawalRequestSubmitted'),
                );
                await loadEarningsData(); // Refresh data
              } else {
                throw new Error(result.message || t('earnings.withdrawalFailed'));
              }
            } catch (error) {
              console.error('Error requesting withdrawal:', error);
              Alert.alert(
                t('common.error'),
                error.message || t('earnings.failedToProcessWithdrawal'),
              );
            } finally {
              setLoading(false);
            }
          },
        },
      ],
      'plain-text',
      '',
      'numeric',
    );
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadEarningsData();
    setRefreshing(false);
  };

  const formatCurrency = amount => {
    return `₹${(amount || 0).toLocaleString()}`;
  };

  const formatDate = dateString => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getTransactionIcon = type => {
    switch (type) {
      case 'earning':
        return 'trending-up';
      case 'withdrawal':
        return 'download';
      case 'deposit':
        return 'add';
      case 'consultation_payment':
        return 'call';
      default:
        return 'swap-horizontal';
    }
  };

  const getTransactionColor = type => {
    switch (type) {
      case 'earning':
        return COLORS.success;
      case 'withdrawal':
        return COLORS.error;
      case 'deposit':
        return COLORS.primary;
      case 'consultation_payment':
        return COLORS.warning;
      default:
        return COLORS.textSecondary;
    }
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.goBack()}
      >
        <VectorIcon name="arrow-back" size={24} color={COLORS.textPrimary} />
      </TouchableOpacity>
      <View style={styles.headerContent}>
        <Text style={styles.headerTitle}>{t('earnings.title')}</Text>
        <Text style={styles.headerSubtitle}>
          {t('earnings.subtitle')}
        </Text>
      </View>
    </View>
  );

  const renderEarningsOverview = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('earnings.overview')}</Text>

      <View style={styles.overviewGrid}>
        <View style={[styles.overviewCard, styles.primaryCard]}>
          <VectorIcon name="wallet" size={24} color="#FFFFFF" />
          <Text style={styles.overviewAmount}>
            {formatCurrency(earningsData.walletBalance)}
          </Text>
          <Text style={styles.overviewLabel}>{t('earnings.walletBalance')}</Text>
        </View>

        <View style={styles.overviewCard}>
          <VectorIcon name="trending-up" size={20} color={COLORS.success} />
          <Text style={styles.overviewAmountSecondary}>
            {formatCurrency(earningsData.totalEarnings)}
          </Text>
          <Text style={styles.overviewLabelSecondary}>{t('earnings.totalEarnings')}</Text>
        </View>

        <View style={styles.overviewCard}>
          <VectorIcon name="calendar" size={20} color={COLORS.primary} />
          <Text style={styles.overviewAmountSecondary}>
            {formatCurrency(earningsData.thisMonth)}
          </Text>
          <Text style={styles.overviewLabelSecondary}>{t('earnings.thisMonth')}</Text>
        </View>

        <View style={styles.overviewCard}>
          <VectorIcon name="download" size={20} color={COLORS.error} />
          <Text style={styles.overviewAmountSecondary}>
            {formatCurrency(earningsData.withdrawn)}
          </Text>
          <Text style={styles.overviewLabelSecondary}>{t('earnings.withdrawn')}</Text>
        </View>
      </View>

      {/* Net Earnings Summary */}
      <View style={styles.netEarningsCard}>
        <View style={styles.netEarningsHeader}>
          <Text style={styles.netEarningsTitle}>{t('earnings.netBusinessSummary')}</Text>
          <VectorIcon name="analytics" size={20} color={COLORS.primary} />
        </View>
        <View style={styles.netEarningsContent}>
          <View style={styles.netEarningsItem}>
            <Text style={styles.netEarningsLabel}>{t('earnings.netEarningsAllTime')}</Text>
            <Text
              style={[
                styles.netEarningsValue,
                {
                  color:
                    earningsData.netEarnings >= 0
                      ? COLORS.success
                      : COLORS.error,
                },
              ]}
            >
              {formatCurrency(earningsData.netEarnings)}
            </Text>
          </View>
          <View style={styles.netEarningsItem}>
            <Text style={styles.netEarningsLabel}>{t('earnings.netThisMonth')}</Text>
            <Text
              style={[
                styles.netEarningsValue,
                {
                  color:
                    earningsData.netMonthly >= 0
                      ? COLORS.success
                      : COLORS.error,
                },
              ]}
            >
              {formatCurrency(earningsData.netMonthly)}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );

  const renderQuickActions = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('earnings.quickActions')}</Text>

      <View style={styles.actionGrid}>
        <TouchableOpacity style={styles.actionButton} onPress={handleAddMoney}>
          <VectorIcon name="add" size={20} color="#FFFFFF" />
          <Text style={styles.actionButtonText}>{t('earnings.addMoney')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.withdrawButton]}
          onPress={handleWithdraw}
          disabled={earningsData.walletBalance <= 0}
        >
          <VectorIcon name="download" size={20} color="#FFFFFF" />
          <Text style={styles.actionButtonText}>{t('earnings.withdraw')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderBankDetails = () => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('earnings.bankDetails')}</Text>
        <TouchableOpacity onPress={() => setShowBankDetailsModal(true)}>
          <Text style={styles.viewAllText}>
            {bankDetails.accountNumber ? t('common.edit') : t('common.add')}
          </Text>
        </TouchableOpacity>
      </View>

      {bankDetails.accountNumber ? (
        <View style={styles.bankDetailsCard}>
          <View style={styles.bankDetailItem}>
            <Text style={styles.bankDetailLabel}>{t('earnings.accountHolder')}</Text>
            <Text style={styles.bankDetailValue}>
              {bankDetails.accountHolderName}
            </Text>
          </View>
          <View style={styles.bankDetailItem}>
            <Text style={styles.bankDetailLabel}>{t('earnings.accountNumber')}</Text>
            <Text style={styles.bankDetailValue}>
              ****{bankDetails.accountNumber.slice(-4)}
            </Text>
          </View>
          <View style={styles.bankDetailItem}>
            <Text style={styles.bankDetailLabel}>{t('earnings.ifscCode')}</Text>
            <Text style={styles.bankDetailValue}>{bankDetails.ifscCode}</Text>
          </View>
          {bankDetails.bankName && (
            <View style={styles.bankDetailItem}>
              <Text style={styles.bankDetailLabel}>{t('earnings.bankName')}</Text>
              <Text style={styles.bankDetailValue}>{bankDetails.bankName}</Text>
            </View>
          )}
        </View>
      ) : (
        <View style={styles.emptyState}>
          <VectorIcon name="card" size={48} color={COLORS.textSecondary} />
          <Text style={styles.emptyStateTitle}>{t('earnings.noBankDetails')}</Text>
          <Text style={styles.emptyStateText}>
            {t('earnings.addBankDetailsDescription')}
          </Text>
          <Button
            title={t('earnings.addBankDetails')}
            onPress={() => setShowBankDetailsModal(true)}
            style={styles.addBankButton}
          />
        </View>
      )}
    </View>
  );

  const renderBankDetailsModal = () => (
    <Modal
      visible={showBankDetailsModal}
      animationType="slide"
      transparent={true}
      onRequestClose={() => setShowBankDetailsModal(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{t('earnings.bankDetails')}</Text>
            <TouchableOpacity
              onPress={() => setShowBankDetailsModal(false)}
              style={styles.closeButton}
            >
              <VectorIcon name="x" size={24} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalBody}>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>{t('earnings.accountHolderName')} *</Text>
              <TextInput
                style={styles.textInput}
                value={bankDetails.accountHolderName}
                onChangeText={text =>
                  setBankDetails({ ...bankDetails, accountHolderName: text })
                }
                placeholder={t('earnings.enterAccountHolderName')}
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>{t('earnings.accountNumber')} *</Text>
              <TextInput
                style={styles.textInput}
                value={bankDetails.accountNumber}
                onChangeText={text =>
                  setBankDetails({ ...bankDetails, accountNumber: text })
                }
                placeholder={t('earnings.enterAccountNumber')}
                placeholderTextColor={COLORS.textSecondary}
                keyboardType="numeric"
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>{t('earnings.ifscCode')} *</Text>
              <TextInput
                style={styles.textInput}
                value={bankDetails.ifscCode}
                onChangeText={text =>
                  setBankDetails({
                    ...bankDetails,
                    ifscCode: text.toUpperCase(),
                  })
                }
                placeholder={t('earnings.enterIfscCode')}
                placeholderTextColor={COLORS.textSecondary}
                autoCapitalize="characters"
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>{t('earnings.bankNameOptional')}</Text>
              <TextInput
                style={styles.textInput}
                value={bankDetails.bankName}
                onChangeText={text =>
                  setBankDetails({ ...bankDetails, bankName: text })
                }
                placeholder={t('earnings.enterBankName')}
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>
          </ScrollView>

          <View style={styles.modalFooter}>
            <Button
              title={t('common.cancel')}
              onPress={() => setShowBankDetailsModal(false)}
              variant="outline"
              style={styles.modalButton}
            />
            <Button
              title={t('common.save')}
              onPress={handleSaveBankDetails}
              style={styles.modalButton}
            />
          </View>
        </View>
      </View>
    </Modal>
  );

  const renderRecentTransactions = () => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('earnings.recentTransactions')}</Text>
        <TouchableOpacity
          onPress={() => {
            // TODO: Navigate to full transaction history
            Alert.alert(
              t('common.comingSoon'),
              t('earnings.fullTransactionHistoryComingSoon'),
            );
          }}
        >
          <Text style={styles.viewAllText}>{t('common.viewAll')}</Text>
        </TouchableOpacity>
      </View>

      {!transactions || transactions.length === 0 ? (
        <View style={styles.emptyState}>
          <VectorIcon name="receipt" size={48} color={COLORS.textSecondary} />
          <Text style={styles.emptyStateTitle}>{t('earnings.noTransactions')}</Text>
          <Text style={styles.emptyStateText}>
            {t('earnings.transactionHistoryWillAppear')}
          </Text>
        </View>
      ) : (
        <View style={styles.transactionsList}>
          {(transactions || []).slice(0, 5).map((transaction, index) => (
            <View key={transaction._id || index} style={styles.transactionItem}>
              <View
                style={[
                  styles.transactionIcon,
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
                <Text style={styles.transactionTitle}>
                  {transaction.description || transaction.type || t('earnings.transaction')}
                </Text>
                <Text style={styles.transactionDate}>
                  {transaction.createdAt
                    ? formatDate(transaction.createdAt)
                    : t('earnings.unknownDate')}
                </Text>
              </View>

              <Text
                style={[
                  styles.transactionAmount,
                  {
                    color:
                      transaction.type === 'earning' ||
                      transaction.type === 'deposit'
                        ? COLORS.success
                        : COLORS.error,
                  },
                ]}
              >
                {transaction.type === 'earning' ||
                transaction.type === 'deposit'
                  ? '+'
                  : '-'}
                {formatCurrency(transaction.amount || 0)}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={styles.container}>
        <LoadingSpinner text={t('earnings.loadingEarningsData')} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {renderHeader()}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {renderEarningsOverview()}
        {renderQuickActions()}
        {renderBankDetails()}
        {renderRecentTransactions()}
      </ScrollView>

      {renderBankDetailsModal()}
      {loading && <LoadingSpinner overlay text={t('common.processing')} />}
      
      {/* PhonePe WebView Modal */}
      <Modal
        visible={isWebViewVisible}
        onRequestClose={() => {
          setWebViewVisible(false);
          setCheckoutUrl('');
          Alert.alert(t('common.cancelled'), t('earnings.paymentCancelled') || 'Payment cancelled');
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
                Alert.alert(t('common.cancelled'), t('earnings.paymentCancelled') || 'Payment cancelled');
              }}
              style={styles.closeWebViewButton}
            >
              <VectorIcon name="x" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          
          {checkoutUrl ? (
            <WebView
              source={{ uri: checkoutUrl }}
              style={styles.webView}
              onNavigationStateChange={handleWebViewNavigation}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              thirdPartyCookiesEnabled={true}
              sharedCookiesEnabled={true}
              startInLoadingState={true}
              scalesPageToFit={true}
              mixedContentMode="always"
              allowsInlineMediaPlayback={true}
              mediaPlaybackRequiresUserAction={false}
              userAgent="Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.120 Mobile Safari/537.36"
              onError={(syntheticEvent) => {
                const { nativeEvent } = syntheticEvent;
                console.warn('WebView error: ', nativeEvent);
                setWebViewVisible(false);
                setCheckoutUrl('');
                Alert.alert(t('common.error'), 'Payment page failed to load');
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
  header: {
    backgroundColor: '#FFFFFF',
    padding: SPACING.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    padding: SPACING.sm,
    marginRight: SPACING.md,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  headerSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  scrollContent: {
    paddingBottom: SPACING.xl,
  },
  section: {
    backgroundColor: '#FFFFFF',
    marginTop: SPACING.md,
    padding: SPACING.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  viewAllText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '600',
  },

  // Overview Cards
  overviewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  overviewCard: {
    width: '48%',
    backgroundColor: '#F8F9FA',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    alignItems: 'center',
  },
  primaryCard: {
    width: '100%',
    backgroundColor: COLORS.primary,
    marginBottom: SPACING.lg,
  },
  overviewAmount: {
    fontSize: FONT_SIZES.xxxl,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  overviewLabel: {
    fontSize: FONT_SIZES.sm,
    color: '#FFFFFF',
    opacity: 0.9,
  },
  overviewAmountSecondary: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginTop: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  overviewLabelSecondary: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },

  // Net Earnings Card
  netEarningsCard: {
    backgroundColor: '#F8F9FA',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    marginTop: SPACING.md,
  },
  netEarningsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  netEarningsTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  netEarningsContent: {
    gap: SPACING.sm,
  },
  netEarningsItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  netEarningsLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  netEarningsValue: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
  },

  // Quick Actions
  actionGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  actionButton: {
    flex: 1,
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: SPACING.xs,
  },
  withdrawButton: {
    backgroundColor: COLORS.error,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    marginLeft: SPACING.sm,
  },

  // Transactions List
  transactionsList: {
    gap: SPACING.sm,
  },
  transactionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
  },
  transactionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  transactionInfo: {
    flex: 1,
  },
  transactionTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  transactionDate: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  transactionAmount: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    padding: SPACING.xl,
  },
  emptyStateTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  emptyStateText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  addBankButton: {
    marginTop: SPACING.md,
    minWidth: 150,
  },

  // Bank Details
  bankDetailsCard: {
    backgroundColor: '#F8F9FA',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
  },
  bankDetailItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  bankDetailLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  bankDetailValue: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.xl,
    width: '100%',
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  closeButton: {
    padding: SPACING.sm,
  },
  modalBody: {
    padding: SPACING.lg,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  modalButton: {
    flex: 1,
    marginHorizontal: SPACING.xs,
  },

  // Input Fields
  inputContainer: {
    marginBottom: SPACING.md,
  },
  inputLabel: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    backgroundColor: '#FFFFFF',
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

export default EarningsManagement;
