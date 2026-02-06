import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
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

const GuestWalletScreen = ({ navigation, route }) => {
  const { t } = useTranslation();
  const [walletBalance, setWalletBalance] = useState(0);
  const [activeTab, setActiveTab] = useState(route.params?.tab || 'overview');
  const [refreshing, setRefreshing] = useState(false);
  const [transactions, setTransactions] = useState([]);
  const [withdrawalHistory, setWithdrawalHistory] = useState([]);

  // Add Money State
  const [addAmount, setAddAmount] = useState('');
  const [addMoneyLoading, setAddMoneyLoading] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(null);

  // Withdrawal State
  const [withdrawalAmount, setWithdrawalAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('bank_transfer');
  const [bankDetails, setBankDetails] = useState({
    accountNumber: '',
    ifscCode: '',
    accountHolderName: '',
    bankName: '',
    upiId: '',
  });
  const [withdrawalLoading, setWithdrawalLoading] = useState(false);

  useEffect(() => {
    console.log('🎯 GuestWalletScreen mounted');
    console.log('🎯 Initial tab:', route.params?.tab || 'overview');
    fetchWalletData();
  }, []);

  // Log tab changes
  useEffect(() => {
    console.log('📑 Active tab changed to:', activeTab);
  }, [activeTab]);

  const fetchWalletData = async () => {
    try {
      console.log('🔄 Fetching wallet data...');
      
      // Fetch wallet balance
      const balanceResponse = await api.get('/guest-wallet/balance');
      console.log('💰 Balance response:', balanceResponse.data);
      
      if (balanceResponse.data.success) {
        const balance = balanceResponse.data.data.balance || 0;
        setWalletBalance(balance);
        console.log('✅ Wallet balance set to:', balance);
      }

      // Fetch transactions
      const transactionsResponse = await api.get('/guest-wallet/transactions');
      console.log('📜 Transactions response:', transactionsResponse.data);
      
      if (transactionsResponse.data.success) {
        const txns = transactionsResponse.data.data.transactions || [];
        setTransactions(txns);
        console.log('✅ Transactions set, count:', txns.length);
      }

      // Fetch withdrawal history
      const withdrawalResponse = await api.get('/guest/withdrawal/history');
      console.log('📤 Withdrawal response:', withdrawalResponse.data);
      
      if (withdrawalResponse.data.success) {
        const withdrawals = withdrawalResponse.data.data || [];
        setWithdrawalHistory(withdrawals);
        console.log('✅ Withdrawal history set, count:', withdrawals.length);
      }
    } catch (error) {
      console.error('❌ Error fetching wallet data:', error);
      console.error('❌ Error response:', error.response?.data);
      console.error('❌ Error status:', error.response?.status);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchWalletData();
    setRefreshing(false);
  };

  const handleAddMoney = async () => {
    console.log('💰 ========== ADD MONEY BUTTON PRESSED ==========');
    console.log('💰 Amount to add:', addAmount);
    console.log('💰 Amount type:', typeof addAmount);
    console.log('💰 Is loading:', addMoneyLoading);
    
    if (!addAmount || parseFloat(addAmount) <= 0) {
      console.log('❌ Invalid amount - showing alert');
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }

    const amountValue = parseFloat(addAmount);
    console.log('💰 Parsed amount:', amountValue);
    
    if (amountValue < 10) {
      console.log('❌ Amount too low - showing alert');
      Alert.alert('Error', 'Minimum amount to add is ₹10');
      return;
    }

    if (amountValue > 50000) {
      console.log('❌ Amount too high - showing alert');
      Alert.alert('Error', 'Maximum amount to add is ₹50,000');
      return;
    }

    console.log('✅ Validation passed - adding money directly');
    // Add money directly without payment modal
    await processDirectPayment(amountValue, 'demo');
  };

  const handlePaymentMethodSelect = async (method) => {
    console.log('💳 Payment method selected:', method);
    setSelectedPaymentMethod(method);
    setShowPaymentModal(false);

    const amountValue = parseFloat(addAmount);

    try {
      setAddMoneyLoading(true);
      console.log('💰 Processing payment...');
      console.log('💰 Request data:', { amount: amountValue, paymentMethod: method });
      
      if (method === 'phonepe') {
        // PhonePe integration
        Alert.alert(
          'PhonePe Payment',
          'PhonePe integration coming soon. For now, money will be added directly.',
          [
            {
              text: 'OK',
              onPress: () => processDirectPayment(amountValue, 'phonepe'),
            },
          ],
        );
      } else if (method === 'upi') {
        // UPI integration
        Alert.alert(
          'UPI Payment',
          'UPI integration coming soon. For now, money will be added directly.',
          [
            {
              text: 'OK',
              onPress: () => processDirectPayment(amountValue, 'upi'),
            },
          ],
        );
      } else {
        // Direct/Demo payment
        await processDirectPayment(amountValue, method);
      }
    } catch (error) {
      console.error('❌ Error processing payment:', error);
      setAddMoneyLoading(false);
    }
  };

  const processDirectPayment = async (amountValue, paymentMethod) => {
    try {
      const response = await api.post('/guest-wallet/add-money', {
        amount: amountValue,
        paymentMethod: paymentMethod || 'demo',
      });

      console.log('💰 Add money response:', response.data);

      if (response.data.success) {
        Alert.alert(
          'Success',
          `₹${addAmount} added to your wallet successfully!`,
          [
            {
              text: 'OK',
              onPress: () => {
                setAddAmount('');
                fetchWalletData();
              },
            },
          ],
        );
      } else {
        throw new Error(response.data.message || 'Failed to add money');
      }
    } catch (error) {
      console.error('❌ Error adding money:', error);
      console.error('❌ Error response:', error.response?.data);
      console.error('❌ Error status:', error.response?.status);
      
      const errorMessage = 
        error.response?.data?.message || 
        error.message || 
        'Failed to add money to wallet. Please try again.';
      
      Alert.alert('Error', errorMessage);
    } finally {
      setAddMoneyLoading(false);
    }
  };

  const handleWithdrawal = async () => {
    if (!withdrawalAmount || parseFloat(withdrawalAmount) < 100) {
      Alert.alert('Error', 'Minimum withdrawal amount is ₹100');
      return;
    }

    if (parseFloat(withdrawalAmount) > walletBalance) {
      Alert.alert('Error', 'Insufficient balance');
      return;
    }

    // Validate required fields
    if (paymentMethod === 'bank_transfer') {
      if (
        !bankDetails.accountNumber ||
        !bankDetails.ifscCode ||
        !bankDetails.accountHolderName
      ) {
        Alert.alert('Error', 'Please fill all required bank details');
        return;
      }
    } else if (paymentMethod === 'upi') {
      if (!bankDetails.upiId || !bankDetails.accountHolderName) {
        Alert.alert('Error', 'Please fill all required UPI details');
        return;
      }
    }

    try {
      setWithdrawalLoading(true);

      let cleanBankDetails;
      if (paymentMethod === 'upi') {
        cleanBankDetails = {
          accountHolderName: bankDetails.accountHolderName,
          upiId: bankDetails.upiId,
        };
      } else {
        cleanBankDetails = {
          accountHolderName: bankDetails.accountHolderName,
          accountNumber: bankDetails.accountNumber,
          ifscCode: bankDetails.ifscCode,
          bankName: bankDetails.bankName,
        };
      }

      const response = await api.post('/guest/withdrawal/request', {
        amount: parseFloat(withdrawalAmount),
        bankDetails: cleanBankDetails,
        paymentMethod,
      });

      if (response.data.success) {
        Alert.alert('Success', 'Withdrawal request submitted successfully!');
        setWithdrawalAmount('');
        setBankDetails({
          accountNumber: '',
          ifscCode: '',
          accountHolderName: '',
          bankName: '',
          upiId: '',
        });
        await fetchWalletData();
        setActiveTab('history');
      }
    } catch (error) {
      console.error('Error requesting withdrawal:', error);
      Alert.alert(
        'Error',
        error.response?.data?.message || 'Failed to request withdrawal',
      );
    } finally {
      setWithdrawalLoading(false);
    }
  };

  const handleCancelWithdrawal = async withdrawalId => {
    Alert.alert(
      'Cancel Withdrawal',
      'Are you sure you want to cancel this withdrawal? The amount will be refunded to your wallet.',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes',
          onPress: async () => {
            try {
              const response = await api.put(
                `/guest/withdrawal/cancel/${withdrawalId}`,
              );
              if (response.data.success) {
                Alert.alert('Success', 'Withdrawal cancelled successfully!');
                await fetchWalletData();
              }
            } catch (error) {
              Alert.alert(
                'Error',
                error.response?.data?.message || 'Failed to cancel withdrawal',
              );
            }
          },
        },
      ],
    );
  };

  const getStatusColor = status => {
    switch (status) {
      case 'pending':
        return COLORS.warning;
      case 'approved':
        return COLORS.success;
      case 'rejected':
        return COLORS.error;
      case 'cancelled':
        return COLORS.gray;
      default:
        return COLORS.primary;
    }
  };

  const getStatusIcon = status => {
    switch (status) {
      case 'pending':
        return 'time';
      case 'approved':
        return 'checkmark-circle';
      case 'rejected':
        return 'close-circle';
      case 'cancelled':
        return 'close-circle';
      default:
        return 'information-circle';
    }
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: 'wallet' },
    { id: 'add-money', label: 'Add Money', icon: 'add' },
    { id: 'withdraw', label: 'Withdraw', icon: 'arrow-down' },
    { id: 'history', label: 'History', icon: 'time' },
  ];

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <VectorIcon name="arrow-back" size={24} color="#6B7280" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Guest Wallet</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Wallet Balance Card */}
      <LinearGradient
        colors={['#1BB4AD', '#7C3AED']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.balanceCard}
      >
        <View style={styles.balanceContent}>
          <Text style={styles.balanceLabel}>Current Balance</Text>
          <View style={styles.balanceRow}>
            <VectorIcon name="wallet" size={32} color="#FFFFFF" />
            <Text style={styles.balanceAmount}>
              ₹{walletBalance.toFixed(2)}
            </Text>
          </View>
          <Text style={styles.balanceSubtext}>
            Available for withdrawal: ₹{walletBalance.toFixed(2)}
          </Text>
        </View>
        <View style={styles.balanceIconContainer}>
          <VectorIcon name="wallet" size={64} color="rgba(255,255,255,0.3)" />
        </View>
      </LinearGradient>

      {/* Tab Navigation - Fixed at top */}
      <View style={styles.tabNavigationContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabScrollContent}
        >
          {tabs.map(tab => (
            <TouchableOpacity
              key={tab.id}
              style={[styles.tab, activeTab === tab.id && styles.activeTab]}
              onPress={() => setActiveTab(tab.id)}
            >
              <VectorIcon
                name={tab.icon}
                size={14}
                color={activeTab === tab.id ? '#FFFFFF' : '#6B7280'}
              />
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
      </View>

      {/* Tab Content - Scrollable with Keyboard Handling */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          keyboardShouldPersistTaps="handled"
        >
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Recent Transactions</Text>
            {transactions.length > 0 ? (
              <View style={styles.transactionsList}>
                {transactions.slice(0, 10).map((transaction, index) => (
                  <View key={index} style={styles.transactionItem}>
                    <View style={styles.transactionLeft}>
                      <View
                        style={[
                          styles.transactionIcon,
                          {
                            backgroundColor: [
                              'wallet_credit',
                              'credit',
                              'refund',
                            ].includes(transaction.type)
                              ? COLORS.success + '20'
                              : COLORS.error + '20',
                          },
                        ]}
                      >
                        <VectorIcon
                          name={
                            ['wallet_credit', 'credit', 'refund'].includes(
                              transaction.type,
                            )
                              ? 'arrow-down'
                              : 'arrow-up'
                          }
                          size={16}
                          color={
                            ['wallet_credit', 'credit', 'refund'].includes(
                              transaction.type,
                            )
                              ? COLORS.success
                              : COLORS.error
                          }
                        />
                      </View>
                      <View>
                        <Text style={styles.transactionTitle}>
                          {transaction.type === 'wallet_credit'
                            ? 'Money Added'
                            : transaction.type === 'consultation_payment'
                            ? 'Consultation Payment'
                            : transaction.type === 'withdrawal'
                            ? 'Withdrawal'
                            : transaction.type === 'refund'
                            ? 'Withdrawal Refund'
                            : transaction.description || transaction.type}
                        </Text>
                        <Text style={styles.transactionDate}>
                          {new Date(transaction.createdAt).toLocaleDateString()}{' '}
                          {new Date(transaction.createdAt).toLocaleTimeString(
                            [],
                            {
                              hour: '2-digit',
                              minute: '2-digit',
                            },
                          )}
                        </Text>
                      </View>
                    </View>
                    <Text
                      style={[
                        styles.transactionAmount,
                        {
                          color: ['wallet_credit', 'credit', 'refund'].includes(
                            transaction.type,
                          )
                            ? COLORS.success
                            : COLORS.error,
                        },
                      ]}
                    >
                      {['wallet_credit', 'credit', 'refund'].includes(
                        transaction.type,
                      )
                        ? '+'
                        : '-'}
                      ₹{transaction.amount}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.emptyState}>
                <VectorIcon name="receipt" size={48} color="#9CA3AF" />
                <Text style={styles.emptyStateText}>No transactions yet</Text>
              </View>
            )}
          </View>
        )}

        {/* Add Money Tab */}
        {activeTab === 'add-money' && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Add Money to Wallet</Text>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Amount (₹)</Text>
              <TextInput
                style={styles.textInput}
                value={addAmount}
                onChangeText={setAddAmount}
                placeholder="Enter amount"
                keyboardType="numeric"
              />
            </View>

            {/* Quick Amount Buttons */}
            <View style={styles.quickAmounts}>
              {[100, 500, 1000, 2000].map(amount => (
                <TouchableOpacity
                  key={amount}
                  style={[
                    styles.quickAmountButton,
                    addAmount === amount.toString() && styles.quickAmountButtonActive,
                  ]}
                  onPress={() => {
                    console.log('💰 Quick amount selected:', amount);
                    setAddAmount(amount.toString());
                  }}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.quickAmountText,
                      addAmount === amount.toString() && styles.quickAmountTextActive,
                    ]}
                  >
                    ₹{amount}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={[
                styles.primaryButton,
                (!addAmount || addMoneyLoading) && styles.disabledButton,
              ]}
              onPress={handleAddMoney}
              disabled={!addAmount || addMoneyLoading}
              activeOpacity={0.8}
            >
              {addMoneyLoading ? (
                <LoadingSpinner size="small" color="#FFFFFF" />
              ) : (
                <>
                  <VectorIcon name="add-circle" size={24} color="#FFFFFF" />
                  <Text style={styles.primaryButtonText}>Add Money</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Withdraw Tab */}
        {activeTab === 'withdraw' && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Withdraw Money</Text>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Withdrawal Amount (₹)</Text>
              <TextInput
                style={styles.textInput}
                value={withdrawalAmount}
                onChangeText={setWithdrawalAmount}
                placeholder="Minimum ₹100"
                keyboardType="numeric"
              />
              <Text style={styles.inputHelper}>
                Available: ₹{walletBalance.toFixed(2)} | Minimum: ₹100
              </Text>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Payment Method</Text>
              <View style={styles.paymentMethods}>
                <TouchableOpacity
                  style={[
                    styles.paymentMethod,
                    paymentMethod === 'bank_transfer' &&
                      styles.activePaymentMethod,
                  ]}
                  onPress={() => setPaymentMethod('bank_transfer')}
                >
                  <Text
                    style={[
                      styles.paymentMethodText,
                      paymentMethod === 'bank_transfer' &&
                        styles.activePaymentMethodText,
                    ]}
                  >
                    Bank Transfer
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.paymentMethod,
                    paymentMethod === 'upi' && styles.activePaymentMethod,
                  ]}
                  onPress={() => setPaymentMethod('upi')}
                >
                  <Text
                    style={[
                      styles.paymentMethodText,
                      paymentMethod === 'upi' && styles.activePaymentMethodText,
                    ]}
                  >
                    UPI
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Bank Details */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Account Holder Name *</Text>
              <TextInput
                style={styles.textInput}
                value={bankDetails.accountHolderName}
                onChangeText={value =>
                  setBankDetails({ ...bankDetails, accountHolderName: value })
                }
                placeholder="Full name as per bank"
              />
            </View>

            {paymentMethod === 'bank_transfer' ? (
              <>
                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Account Number *</Text>
                  <TextInput
                    style={styles.textInput}
                    value={bankDetails.accountNumber}
                    onChangeText={value =>
                      setBankDetails({ ...bankDetails, accountNumber: value })
                    }
                    placeholder="Bank account number"
                    keyboardType="numeric"
                  />
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>IFSC Code *</Text>
                  <TextInput
                    style={styles.textInput}
                    value={bankDetails.ifscCode}
                    onChangeText={value =>
                      setBankDetails({
                        ...bankDetails,
                        ifscCode: value.toUpperCase(),
                      })
                    }
                    placeholder="IFSC Code"
                    autoCapitalize="characters"
                  />
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Bank Name</Text>
                  <TextInput
                    style={styles.textInput}
                    value={bankDetails.bankName}
                    onChangeText={value =>
                      setBankDetails({ ...bankDetails, bankName: value })
                    }
                    placeholder="Bank name"
                  />
                </View>
              </>
            ) : (
              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>UPI ID *</Text>
                <TextInput
                  style={styles.textInput}
                  value={bankDetails.upiId}
                  onChangeText={value =>
                    setBankDetails({ ...bankDetails, upiId: value })
                  }
                  placeholder="your-upi@bank"
                />
              </View>
            )}

            {/* Important Notice */}
            <View style={styles.noticeCard}>
              <VectorIcon
                name="information-circle"
                size={20}
                color={COLORS.warning}
              />
              <View style={styles.noticeContent}>
                <Text style={styles.noticeTitle}>Important:</Text>
                <Text style={styles.noticeText}>
                  • Money will be deducted immediately{'\n'}• Admin approval
                  required{'\n'}• Processing takes 1-3 business days
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={[
                styles.primaryButton,
                styles.withdrawButton,
                (!withdrawalAmount || withdrawalLoading) &&
                  styles.disabledButton,
              ]}
              onPress={handleWithdrawal}
              disabled={!withdrawalAmount || withdrawalLoading}
            >
              {withdrawalLoading ? (
                <LoadingSpinner size="small" color={COLORS.white} />
              ) : (
                <>
                  <VectorIcon
                    name="arrow-down"
                    size={20}
                    color={COLORS.white}
                  />
                  <Text style={styles.primaryButtonText}>
                    Request Withdrawal
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* History Tab */}
        {activeTab === 'history' && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Withdrawal History</Text>

            {withdrawalHistory.length > 0 ? (
              <View style={styles.withdrawalsList}>
                {withdrawalHistory.map(withdrawal => (
                  <View key={withdrawal.id} style={styles.withdrawalItem}>
                    <View style={styles.withdrawalHeader}>
                      <View style={styles.withdrawalLeft}>
                        <View
                          style={[
                            styles.statusIcon,
                            {
                              backgroundColor:
                                getStatusColor(withdrawal.status) + '20',
                            },
                          ]}
                        >
                          <VectorIcon
                            name={getStatusIcon(withdrawal.status)}
                            size={16}
                            color={getStatusColor(withdrawal.status)}
                          />
                        </View>
                        <View>
                          <Text style={styles.withdrawalAmount}>
                            ₹{withdrawal.amount}
                          </Text>
                          <Text style={styles.withdrawalDate}>
                            {new Date(
                              withdrawal.requestedAt,
                            ).toLocaleDateString()}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.withdrawalRight}>
                        <View
                          style={[
                            styles.statusBadge,
                            {
                              backgroundColor:
                                getStatusColor(withdrawal.status) + '20',
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusText,
                              { color: getStatusColor(withdrawal.status) },
                            ]}
                          >
                            {withdrawal.status.charAt(0).toUpperCase() +
                              withdrawal.status.slice(1)}
                          </Text>
                        </View>
                        {withdrawal.status === 'pending' && (
                          <TouchableOpacity
                            style={styles.cancelButton}
                            onPress={() =>
                              handleCancelWithdrawal(withdrawal.id)
                            }
                          >
                            <Text style={styles.cancelButtonText}>Cancel</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>

                    <View style={styles.withdrawalDetails}>
                      <Text style={styles.detailText}>
                        <Text style={styles.detailLabel}>Account:</Text>{' '}
                        {withdrawal.bankDetails.accountHolderName}
                      </Text>
                      <Text style={styles.detailText}>
                        <Text style={styles.detailLabel}>Payment Method:</Text>{' '}
                        {withdrawal.paymentMethod === 'upi'
                          ? 'UPI'
                          : 'Bank Transfer'}
                      </Text>
                      {withdrawal.paymentMethod === 'upi' ? (
                        <Text style={styles.detailText}>
                          <Text style={styles.detailLabel}>UPI ID:</Text>{' '}
                          {withdrawal.bankDetails.upiId}
                        </Text>
                      ) : (
                        <>
                          <Text style={styles.detailText}>
                            <Text style={styles.detailLabel}>Bank:</Text>{' '}
                            {withdrawal.bankDetails.bankName || 'Not specified'}
                          </Text>
                          <Text style={styles.detailText}>
                            <Text style={styles.detailLabel}>
                              Account Number:
                            </Text>{' '}
                            {withdrawal.bankDetails.accountNumber}
                          </Text>
                          <Text style={styles.detailText}>
                            <Text style={styles.detailLabel}>IFSC Code:</Text>{' '}
                            {withdrawal.bankDetails.ifscCode}
                          </Text>
                        </>
                      )}
                      {withdrawal.adminNotes && (
                        <Text style={styles.detailText}>
                          <Text style={styles.detailLabel}>Admin Notes:</Text>{' '}
                          {withdrawal.adminNotes}
                        </Text>
                      )}
                      {withdrawal.rejectionReason && (
                        <Text style={[styles.detailText, { color: '#DC2626' }]}>
                          <Text style={styles.detailLabel}>
                            Rejection Reason:
                          </Text>{' '}
                          {withdrawal.rejectionReason}
                        </Text>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.emptyState}>
                <VectorIcon name="time" size={48} color="#9CA3AF" />
                <Text style={styles.emptyStateText}>
                  No withdrawal requests yet
                </Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>
      </KeyboardAvoidingView>

      {/* Payment Method Modal */}
      <Modal
        visible={showPaymentModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowPaymentModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Payment Method</Text>
              <TouchableOpacity
                onPress={() => setShowPaymentModal(false)}
                style={styles.modalCloseButton}
              >
                <VectorIcon name="close" size={24} color="#6B7280" />
              </TouchableOpacity>
            </View>

            <View style={styles.paymentMethodsList}>
              {/* PhonePe */}
              <TouchableOpacity
                style={styles.paymentMethodItem}
                onPress={() => handlePaymentMethodSelect('phonepe')}
              >
                <View style={styles.paymentMethodIcon}>
                  <VectorIcon name="card" size={24} color="#5F259F" />
                </View>
                <View style={styles.paymentMethodInfo}>
                  <Text style={styles.paymentMethodName}>PhonePe</Text>
                  <Text style={styles.paymentMethodDesc}>
                    Pay using PhonePe UPI
                  </Text>
                </View>
                <VectorIcon name="chevron-forward" size={20} color="#9CA3AF" />
              </TouchableOpacity>

              {/* UPI */}
              <TouchableOpacity
                style={styles.paymentMethodItem}
                onPress={() => handlePaymentMethodSelect('upi')}
              >
                <View style={styles.paymentMethodIcon}>
                  <VectorIcon name="qr-code" size={24} color="#FF6B00" />
                </View>
                <View style={styles.paymentMethodInfo}>
                  <Text style={styles.paymentMethodName}>UPI</Text>
                  <Text style={styles.paymentMethodDesc}>
                    Pay using any UPI app
                  </Text>
                </View>
                <VectorIcon name="chevron-forward" size={20} color="#9CA3AF" />
              </TouchableOpacity>

              {/* Demo Payment */}
              <TouchableOpacity
                style={styles.paymentMethodItem}
                onPress={() => handlePaymentMethodSelect('demo')}
              >
                <View style={styles.paymentMethodIcon}>
                  <VectorIcon name="cash" size={24} color="#10B981" />
                </View>
                <View style={styles.paymentMethodInfo}>
                  <Text style={styles.paymentMethodName}>Demo Payment</Text>
                  <Text style={styles.paymentMethodDesc}>
                    Add money instantly (for testing)
                  </Text>
                </View>
                <VectorIcon name="chevron-forward" size={20} color="#9CA3AF" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalFooter}>
              <Text style={styles.modalFooterText}>
                Amount to add: ₹{addAmount}
              </Text>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },

  backButton: {
    width: 44,
    height: 44,
    borderRadius: BORDER_RADIUS.lg,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },

  headerTitle: {
    flex: 1,
    fontSize: FONT_SIZES.xl,
    fontWeight: '800',
    color: '#1F2937',
    textAlign: 'center',
  },

  headerSpacer: {
    width: 44,
  },

  balanceCard: {
    marginHorizontal: SPACING.md,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm, // Small bottom margin for minimal separation
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  balanceContent: {
    flex: 1,
  },

  balanceLabel: {
    fontSize: FONT_SIZES.sm,
    color: 'rgba(255,255,255,0.8)',
    marginBottom: SPACING.xs,
    fontWeight: '500',
  },

  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },

  balanceAmount: {
    fontSize: 40,
    fontWeight: '900',
    color: '#FFFFFF',
  },

  balanceSubtext: {
    fontSize: FONT_SIZES.sm,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '500',
  },

  balanceIconContainer: {
    opacity: 0.3,
  },

  // Tab Navigation Container - Fixed
  tabNavigationContainer: {
    backgroundColor: '#FFFFFF',
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },

  tabScrollContent: {
    paddingHorizontal: SPACING.md,
    gap: SPACING.xs,
  },

  tabContainer: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 0, // No vertical padding
    marginBottom: 0, // No margin
  },

  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginRight: SPACING.xs,
    borderRadius: BORDER_RADIUS.lg,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: SPACING.xs,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    minWidth: 90,
    height: 40,
    justifyContent: 'center',
  },

  activeTab: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
    elevation: 3,
    shadowOpacity: 0.15,
  },

  tabText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: '#6B7280',
  },

  activeTabText: {
    color: '#FFFFFF',
  },

  scrollView: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },

  scrollContent: {
    paddingBottom: SPACING.xl,
  },

  tabContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.md,
  },

  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: SPACING.md,
    marginTop: 0,
  },

  inputContainer: {
    marginBottom: SPACING.md, // Reduced from lg
  },

  inputLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: '#374151',
    marginBottom: SPACING.sm,
  },

  textInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderRadius: BORDER_RADIUS.lg,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    fontSize: FONT_SIZES.md,
    color: '#1F2937',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },

  inputHelper: {
    fontSize: FONT_SIZES.sm,
    color: '#6B7280',
    marginTop: SPACING.sm,
  },

  quickAmounts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.lg,
  },

  quickAmountButton: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderRadius: BORDER_RADIUS.lg,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },

  quickAmountButtonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
    elevation: 4,
    shadowOpacity: 0.2,
  },

  quickAmountText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: '#374151',
  },

  quickAmountTextActive: {
    color: '#FFFFFF',
  },

  paymentMethods: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },

  paymentMethod: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderRadius: BORDER_RADIUS.lg,
    paddingVertical: SPACING.md,
    alignItems: 'center',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },

  activePaymentMethod: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
    elevation: 4,
    shadowOpacity: 0.15,
  },

  paymentMethodText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: '#374151',
  },

  activePaymentMethodText: {
    color: '#FFFFFF',
  },

  noticeCard: {
    flexDirection: 'row',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md, // Reduced from lg
    marginBottom: SPACING.md, // Reduced from xl
    gap: SPACING.sm,
  },

  noticeContent: {
    flex: 1,
  },

  noticeTitle: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: SPACING.xs,
  },

  noticeText: {
    fontSize: FONT_SIZES.sm,
    color: '#92400E',
    lineHeight: 20,
  },

  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.xl,
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.xl,
    gap: SPACING.sm,
    elevation: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    marginTop: SPACING.md,
    minHeight: 56,
  },

  withdrawButton: {
    backgroundColor: COLORS.error,
    shadowColor: COLORS.error,
  },

  disabledButton: {
    backgroundColor: '#9CA3AF',
    opacity: 0.6,
    elevation: 2,
    shadowOpacity: 0.1,
  },

  primaryButtonText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },

  transactionsList: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.xl,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    overflow: 'hidden',
  },

  transactionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },

  transactionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: SPACING.md,
  },

  transactionIcon: {
    width: 32,
    height: 32,
    borderRadius: BORDER_RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },

  transactionTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: SPACING.xs,
  },

  transactionDate: {
    fontSize: FONT_SIZES.sm,
    color: '#6B7280',
  },

  transactionAmount: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '800',
  },

  withdrawalsList: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.xl,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    overflow: 'hidden',
  },

  withdrawalItem: {
    padding: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },

  withdrawalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },

  withdrawalLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },

  statusIcon: {
    width: 32,
    height: 32,
    borderRadius: BORDER_RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },

  withdrawalAmount: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '800',
    color: '#1F2937',
    marginBottom: SPACING.xs,
  },

  withdrawalDate: {
    fontSize: FONT_SIZES.sm,
    color: '#6B7280',
  },

  withdrawalRight: {
    alignItems: 'flex-end',
  },

  statusBadge: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    marginBottom: SPACING.sm,
  },

  statusText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
  },

  cancelButton: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
  },

  cancelButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: '#DC2626',
  },

  withdrawalDetails: {
    backgroundColor: '#F9FAFB',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
  },

  detailText: {
    fontSize: FONT_SIZES.sm,
    color: '#6B7280',
    marginBottom: SPACING.sm,
    lineHeight: 20,
  },

  detailLabel: {
    fontWeight: '600',
    color: '#374151',
  },

  emptyState: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.xl * 2,
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },

  emptyStateText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: SPACING.lg,
  },

  // Payment Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },

  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: BORDER_RADIUS.xl,
    borderTopRightRadius: BORDER_RADIUS.xl,
    paddingBottom: SPACING.xl,
    maxHeight: '70%',
  },

  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },

  modalTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '700',
    color: '#1F2937',
  },

  modalCloseButton: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.lg,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },

  paymentMethodsList: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },

  paymentMethodItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },

  paymentMethodIcon: {
    width: 48,
    height: 48,
    borderRadius: BORDER_RADIUS.lg,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },

  paymentMethodInfo: {
    flex: 1,
  },

  paymentMethodName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: SPACING.xs,
  },

  paymentMethodDesc: {
    fontSize: FONT_SIZES.sm,
    color: '#6B7280',
  },

  modalFooter: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },

  modalFooterText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: '#1F2937',
    textAlign: 'center',
  },
});

export default GuestWalletScreen;
