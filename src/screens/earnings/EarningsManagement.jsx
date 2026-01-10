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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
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

const EarningsManagement = ({ navigation }) => {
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
          'Authentication Required',
          'Please log in to view earnings data',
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
      Alert.alert('Error', 'Failed to load earnings data');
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
        Alert.alert('Error', 'Please fill all required fields');
        return;
      }

      const response = await api.put('/users/bank-details', bankDetails);
      if (response.data.success) {
        Alert.alert('Success', 'Bank details saved successfully!');
        setShowBankDetailsModal(false);
      } else {
        Alert.alert(
          'Error',
          response.data.message || 'Failed to save bank details',
        );
      }
    } catch (error) {
      console.error('Error saving bank details:', error);
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        'Failed to save bank details';
      Alert.alert('Error', errorMessage);
    }
  };

  const handleAddMoney = () => {
    Alert.alert(
      'Add Money',
      'This feature will redirect you to payment gateway to add money to your wallet.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          onPress: () => {
            // TODO: Implement payment gateway integration
            Alert.alert(
              'Coming Soon',
              'Payment gateway integration will be available soon!',
            );
          },
        },
      ],
    );
  };

  const handleWithdraw = async () => {
    if (earningsData.walletBalance <= 0) {
      Alert.alert(
        'Insufficient Balance',
        'You need to have money in your wallet to withdraw.',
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
        'Bank Details Required',
        'Please add your bank details first to process withdrawals.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Add Bank Details',
            onPress: () => setShowBankDetailsModal(true),
          },
        ],
      );
      return;
    }

    Alert.prompt(
      'Withdraw Money',
      `Available balance: ₹${earningsData.walletBalance.toLocaleString()}\n\nEnter amount to withdraw:`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Withdraw',
          onPress: async amount => {
            const withdrawAmount = parseFloat(amount);
            if (isNaN(withdrawAmount) || withdrawAmount <= 0) {
              Alert.alert('Invalid Amount', 'Please enter a valid amount');
              return;
            }

            if (withdrawAmount > earningsData.walletBalance) {
              Alert.alert(
                'Insufficient Balance',
                'Withdrawal amount cannot exceed wallet balance',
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
                  'Success',
                  'Withdrawal request submitted successfully!',
                );
                await loadEarningsData(); // Refresh data
              } else {
                throw new Error(result.message || 'Withdrawal failed');
              }
            } catch (error) {
              console.error('Error requesting withdrawal:', error);
              Alert.alert(
                'Error',
                error.message || 'Failed to process withdrawal request',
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
        <Text style={styles.headerTitle}>Earnings & Wallet</Text>
        <Text style={styles.headerSubtitle}>
          Track your income and manage wallet
        </Text>
      </View>
    </View>
  );

  const renderEarningsOverview = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Earnings Overview</Text>

      <View style={styles.overviewGrid}>
        <View style={[styles.overviewCard, styles.primaryCard]}>
          <VectorIcon name="wallet" size={24} color="#FFFFFF" />
          <Text style={styles.overviewAmount}>
            {formatCurrency(earningsData.walletBalance)}
          </Text>
          <Text style={styles.overviewLabel}>Wallet Balance</Text>
        </View>

        <View style={styles.overviewCard}>
          <VectorIcon name="trending-up" size={20} color={COLORS.success} />
          <Text style={styles.overviewAmountSecondary}>
            {formatCurrency(earningsData.totalEarnings)}
          </Text>
          <Text style={styles.overviewLabelSecondary}>Total Earnings</Text>
        </View>

        <View style={styles.overviewCard}>
          <VectorIcon name="calendar" size={20} color={COLORS.primary} />
          <Text style={styles.overviewAmountSecondary}>
            {formatCurrency(earningsData.thisMonth)}
          </Text>
          <Text style={styles.overviewLabelSecondary}>This Month</Text>
        </View>

        <View style={styles.overviewCard}>
          <VectorIcon name="download" size={20} color={COLORS.error} />
          <Text style={styles.overviewAmountSecondary}>
            {formatCurrency(earningsData.withdrawn)}
          </Text>
          <Text style={styles.overviewLabelSecondary}>Withdrawn</Text>
        </View>
      </View>

      {/* Net Earnings Summary */}
      <View style={styles.netEarningsCard}>
        <View style={styles.netEarningsHeader}>
          <Text style={styles.netEarningsTitle}>Net Business Summary</Text>
          <VectorIcon name="analytics" size={20} color={COLORS.primary} />
        </View>
        <View style={styles.netEarningsContent}>
          <View style={styles.netEarningsItem}>
            <Text style={styles.netEarningsLabel}>Net Earnings (All Time)</Text>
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
            <Text style={styles.netEarningsLabel}>Net This Month</Text>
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
      <Text style={styles.sectionTitle}>Quick Actions</Text>

      <View style={styles.actionGrid}>
        <TouchableOpacity style={styles.actionButton} onPress={handleAddMoney}>
          <VectorIcon name="add" size={20} color="#FFFFFF" />
          <Text style={styles.actionButtonText}>Add Money</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.withdrawButton]}
          onPress={handleWithdraw}
          disabled={earningsData.walletBalance <= 0}
        >
          <VectorIcon name="download" size={20} color="#FFFFFF" />
          <Text style={styles.actionButtonText}>Withdraw</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderBankDetails = () => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Bank Details</Text>
        <TouchableOpacity onPress={() => setShowBankDetailsModal(true)}>
          <Text style={styles.viewAllText}>
            {bankDetails.accountNumber ? 'Edit' : 'Add'}
          </Text>
        </TouchableOpacity>
      </View>

      {bankDetails.accountNumber ? (
        <View style={styles.bankDetailsCard}>
          <View style={styles.bankDetailItem}>
            <Text style={styles.bankDetailLabel}>Account Holder</Text>
            <Text style={styles.bankDetailValue}>
              {bankDetails.accountHolderName}
            </Text>
          </View>
          <View style={styles.bankDetailItem}>
            <Text style={styles.bankDetailLabel}>Account Number</Text>
            <Text style={styles.bankDetailValue}>
              ****{bankDetails.accountNumber.slice(-4)}
            </Text>
          </View>
          <View style={styles.bankDetailItem}>
            <Text style={styles.bankDetailLabel}>IFSC Code</Text>
            <Text style={styles.bankDetailValue}>{bankDetails.ifscCode}</Text>
          </View>
          {bankDetails.bankName && (
            <View style={styles.bankDetailItem}>
              <Text style={styles.bankDetailLabel}>Bank Name</Text>
              <Text style={styles.bankDetailValue}>{bankDetails.bankName}</Text>
            </View>
          )}
        </View>
      ) : (
        <View style={styles.emptyState}>
          <VectorIcon name="card" size={48} color={COLORS.textSecondary} />
          <Text style={styles.emptyStateTitle}>No bank details added</Text>
          <Text style={styles.emptyStateText}>
            Add your bank details to process withdrawals
          </Text>
          <Button
            title="Add Bank Details"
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
            <Text style={styles.modalTitle}>Bank Details</Text>
            <TouchableOpacity
              onPress={() => setShowBankDetailsModal(false)}
              style={styles.closeButton}
            >
              <VectorIcon name="x" size={24} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalBody}>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Account Holder Name *</Text>
              <TextInput
                style={styles.textInput}
                value={bankDetails.accountHolderName}
                onChangeText={text =>
                  setBankDetails({ ...bankDetails, accountHolderName: text })
                }
                placeholder="Enter account holder name"
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Account Number *</Text>
              <TextInput
                style={styles.textInput}
                value={bankDetails.accountNumber}
                onChangeText={text =>
                  setBankDetails({ ...bankDetails, accountNumber: text })
                }
                placeholder="Enter account number"
                placeholderTextColor={COLORS.textSecondary}
                keyboardType="numeric"
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>IFSC Code *</Text>
              <TextInput
                style={styles.textInput}
                value={bankDetails.ifscCode}
                onChangeText={text =>
                  setBankDetails({
                    ...bankDetails,
                    ifscCode: text.toUpperCase(),
                  })
                }
                placeholder="Enter IFSC code"
                placeholderTextColor={COLORS.textSecondary}
                autoCapitalize="characters"
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Bank Name (Optional)</Text>
              <TextInput
                style={styles.textInput}
                value={bankDetails.bankName}
                onChangeText={text =>
                  setBankDetails({ ...bankDetails, bankName: text })
                }
                placeholder="Enter bank name"
                placeholderTextColor={COLORS.textSecondary}
              />
            </View>
          </ScrollView>

          <View style={styles.modalFooter}>
            <Button
              title="Cancel"
              onPress={() => setShowBankDetailsModal(false)}
              variant="outline"
              style={styles.modalButton}
            />
            <Button
              title="Save"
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
        <Text style={styles.sectionTitle}>Recent Transactions</Text>
        <TouchableOpacity
          onPress={() => {
            // TODO: Navigate to full transaction history
            Alert.alert(
              'Coming Soon',
              'Full transaction history will be available soon!',
            );
          }}
        >
          <Text style={styles.viewAllText}>View All</Text>
        </TouchableOpacity>
      </View>

      {!transactions || transactions.length === 0 ? (
        <View style={styles.emptyState}>
          <VectorIcon name="receipt" size={48} color={COLORS.textSecondary} />
          <Text style={styles.emptyStateTitle}>No transactions yet</Text>
          <Text style={styles.emptyStateText}>
            Your transaction history will appear here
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
                  {transaction.description || transaction.type || 'Transaction'}
                </Text>
                <Text style={styles.transactionDate}>
                  {transaction.createdAt
                    ? formatDate(transaction.createdAt)
                    : 'Unknown date'}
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
        <LoadingSpinner text="Loading earnings data..." />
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
      {loading && <LoadingSpinner overlay text="Processing..." />}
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
});

export default EarningsManagement;
