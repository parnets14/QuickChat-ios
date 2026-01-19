import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Modal,
} from 'react-native';
import VectorIcon from '../common/VectorIcon';
import Button from '../common/Button';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';

const BillingInfo = ({
  isVisible = false,
  walletBalance = 0,
  currentCost = 0,
  perMinuteRate = 0,
  callDuration = 0,
  maxCallTime = 0,
  isProvider = false,
  onAddFunds,
  onEndCall,
  showInsufficientFunds = false,
  onDismissInsufficientFunds,
}) => {
  const [slideAnim] = useState(new Animated.Value(-100));
  const [pulseAnim] = useState(new Animated.Value(1));

  // Ensure all numeric values are valid numbers
  const safeWalletBalance = typeof walletBalance === 'number' ? walletBalance : 0;
  const safeCurrentCost = typeof currentCost === 'number' ? currentCost : 0;
  const safePerMinuteRate = typeof perMinuteRate === 'number' ? perMinuteRate : 0;
  const safeCallDuration = typeof callDuration === 'number' ? callDuration : 0;
  const safeMaxCallTime = typeof maxCallTime === 'number' ? maxCallTime : 0;

  // Debug logging for billing values
  useEffect(() => {
    console.log('💰 BillingInfo props:', {
      walletBalance,
      currentCost,
      perMinuteRate,
      callDuration,
      maxCallTime,
      isProvider,
      safeWalletBalance,
      safeCurrentCost,
      safePerMinuteRate,
    });
  }, [walletBalance, currentCost, perMinuteRate, callDuration, maxCallTime, isProvider]);

  useEffect(() => {
    if (isVisible) {
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 100,
        friction: 8,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: -100,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }
  }, [isVisible, slideAnim]);

  // Pulse animation for low balance warning
  useEffect(() => {
    if (safeWalletBalance < safePerMinuteRate * 2) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.1,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ]),
      );
      pulse.start();
      return () => pulse.stop();
    }
  }, [safeWalletBalance, safePerMinuteRate, pulseAnim]);

  const formatCurrency = amount => {
    // Handle undefined, null, or non-numeric values
    const numericAmount = typeof amount === 'number' ? amount : 0;
    return `₹${numericAmount.toFixed(2)}`;
  };

  const formatDuration = seconds => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getRemainingTime = () => {
    if (safeMaxCallTime <= 0) return 'Unlimited';
    const remaining = Math.max(0, safeMaxCallTime - safeCallDuration);
    return formatDuration(remaining);
  };

  const getBalanceColor = () => {
    if (safeWalletBalance < safePerMinuteRate) return COLORS.error;
    if (safeWalletBalance < safePerMinuteRate * 2) return COLORS.warning;
    return COLORS.success;
  };

  const isLowBalance = safeWalletBalance < safePerMinuteRate * 2;
  const isVeryLowBalance = safeWalletBalance < safePerMinuteRate;

  if (isProvider) {
    // Provider view - show earnings
    return (
      <Animated.View
        style={[
          styles.container,
          styles.providerContainer,
          { transform: [{ translateY: slideAnim }] },
        ]}
      >
        <View style={styles.header}>
          <VectorIcon name="trending-up" size={20} color={COLORS.success} />
          <Text style={styles.headerText}>Earnings</Text>
        </View>

        <View style={styles.content}>
          <View style={styles.earningsRow}>
            <Text style={styles.label}>Current Call</Text>
            <Text style={[styles.value, styles.earningsValue]}>
              {formatCurrency(safeCurrentCost)}
            </Text>
          </View>

          <View style={styles.earningsRow}>
            <Text style={styles.label}>Rate</Text>
            <Text style={styles.value}>
              {formatCurrency(safePerMinuteRate)}/min
            </Text>
          </View>

          <View style={styles.earningsRow}>
            <Text style={styles.label}>Duration</Text>
            <Text style={styles.value}>{formatDuration(safeCallDuration)}</Text>
          </View>
        </View>
      </Animated.View>
    );
  }

  // Client view - show billing and wallet
  return (
    <>
      <Animated.View
        style={[
          styles.container,
          isLowBalance && styles.warningContainer,
          { transform: [{ translateY: slideAnim }] },
        ]}
      >
        <Animated.View
          style={{ transform: [{ scale: isLowBalance ? pulseAnim : 1 }] }}
        >
          <View style={styles.header}>
            <VectorIcon name="wallet" size={20} color={getBalanceColor()} />
            <Text style={styles.headerText}>Wallet Balance</Text>
            {isVeryLowBalance && (
              <VectorIcon name="warning" size={16} color={COLORS.error} />
            )}
          </View>
        </Animated.View>

        <View style={styles.content}>
          <View style={styles.balanceRow}>
            <Text style={[styles.balanceText, { color: getBalanceColor() }]}>
              {formatCurrency(safeWalletBalance)}
            </Text>
            <TouchableOpacity
              style={styles.addFundsButton}
              onPress={onAddFunds}
            >
              <VectorIcon name="add" size={16} color={COLORS.primary} />
              <Text style={styles.addFundsText}>Add</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.billingRow}>
            <View style={styles.billingItem}>
              <Text style={styles.label}>Current Cost</Text>
              <Text style={styles.value}>{formatCurrency(safeCurrentCost)}</Text>
            </View>

            <View style={styles.billingItem}>
              <Text style={styles.label}>Rate</Text>
              <Text style={styles.value}>
                {formatCurrency(safePerMinuteRate)}/min
              </Text>
            </View>

            <View style={styles.billingItem}>
              <Text style={styles.label}>Time Left</Text>
              <Text
                style={[
                  styles.value,
                  safeMaxCallTime - safeCallDuration < 60 && styles.urgentText,
                ]}
              >
                {getRemainingTime()}
              </Text>
            </View>
          </View>

          {isLowBalance && (
            <View style={styles.warningBanner}>
              <VectorIcon name="warning" size={16} color={COLORS.warning} />
              <Text style={styles.warningText}>
                {isVeryLowBalance
                  ? 'Insufficient funds! Call will end soon.'
                  : 'Low balance. Consider adding funds.'}
              </Text>
            </View>
          )}
        </View>
      </Animated.View>

      {/* Insufficient Funds Modal */}
      <Modal
        visible={showInsufficientFunds}
        transparent
        animationType="fade"
        onRequestClose={onDismissInsufficientFunds}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <VectorIcon name="warning" size={48} color={COLORS.error} />

            <Text style={styles.modalTitle}>Insufficient Funds</Text>
            <Text style={styles.modalMessage}>
              Your wallet balance is too low to continue this call. Please add
              funds to continue or the call will end automatically.
            </Text>

            <View style={styles.modalActions}>
              <Button
                title="Add Funds"
                onPress={onAddFunds}
                variant="primary"
                style={styles.modalButton}
              />
              <Button
                title="End Call"
                onPress={onEndCall}
                variant="outline"
                style={styles.modalButton}
              />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.white,
    marginHorizontal: SPACING.md,
    marginVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    elevation: 4,
    shadowColor: COLORS.dark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  providerContainer: {
    backgroundColor: COLORS.success + '10',
    borderColor: COLORS.success + '30',
  },
  warningContainer: {
    backgroundColor: COLORS.warning + '10',
    borderColor: COLORS.warning,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  headerText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: SPACING.xs,
    flex: 1,
  },
  content: {
    gap: SPACING.sm,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  balanceText: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '700',
  },
  addFundsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary + '20',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.sm,
  },
  addFundsText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.primary,
    marginLeft: SPACING.xs,
  },
  billingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  billingItem: {
    flex: 1,
    alignItems: 'center',
  },
  earningsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.xs,
  },
  label: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  value: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  earningsValue: {
    color: COLORS.success,
    fontSize: FONT_SIZES.lg,
  },
  urgentText: {
    color: COLORS.error,
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.warning + '20',
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.sm,
    marginTop: SPACING.xs,
  },
  warningText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.warning,
    fontWeight: '500',
    marginLeft: SPACING.xs,
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  modalContainer: {
    backgroundColor: COLORS.white,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.xl,
    alignItems: 'center',
    maxWidth: 320,
    width: '100%',
  },
  modalTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  modalMessage: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: SPACING.xl,
  },
  modalActions: {
    flexDirection: 'row',
    gap: SPACING.md,
    width: '100%',
  },
  modalButton: {
    flex: 1,
  },
});

export default BillingInfo;
