import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import VectorIcon from './VectorIcon';

const VerificationStatus = ({
  status,
  notes,
  verifiedAt,
  verifiedBy,
  style,
  onContactSupport,
  onCheckStatus,
}) => {
  const getStatusConfig = status => {
    switch (status) {
      case 'verified':
        return {
          icon: 'checkmark-circle',
          color: COLORS.success,
          bgColor: '#F0FDF4',
          borderColor: '#BBF7D0',
          title: 'Account Verified ✅',
          message:
            'Your provider account has been verified! You can now access all features.',
          actionText: 'Start Consulting',
          showFeatures: true,
        };
      case 'rejected':
        return {
          icon: 'close-circle',
          color: COLORS.error,
          bgColor: '#FEF2F2',
          borderColor: '#FECACA',
          title: 'Verification Rejected ❌',
          message:
            'Your account verification was rejected. Please review the feedback and resubmit.',
          actionText: 'Contact Support',
          showFeatures: false,
        };
      case 'pending':
      default:
        return {
          icon: 'time',
          color: COLORS.warning,
          bgColor: '#FFFBEB',
          borderColor: '#FDE68A',
          title: 'Account Under Verification ⏳',
          message:
            'Your provider account is being reviewed by our admin team. This usually takes 24-48 hours.',
          actionText: 'Check Status',
          showFeatures: false,
        };
    }
  };

  const config = getStatusConfig(status);

  const handleActionPress = () => {
    if (status === 'rejected' && onContactSupport) {
      onContactSupport();
    } else if (onCheckStatus) {
      onCheckStatus();
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: config.bgColor,
          borderColor: config.borderColor,
        },
        style,
      ]}
    >
      <View style={styles.header}>
        <View
          style={[
            styles.iconContainer,
            { backgroundColor: config.color + '20' },
          ]}
        >
          <VectorIcon name={config.icon} size={24} color={config.color} />
        </View>

        <View style={styles.headerContent}>
          <Text style={[styles.title, { color: config.color }]}>
            {config.title}
          </Text>
          <Text style={styles.message}>{config.message}</Text>
        </View>
      </View>

      {/* Verification Details */}
      {verifiedAt && (
        <View style={styles.detailsContainer}>
          <Text style={styles.detailText}>
            <Text style={styles.detailLabel}>Verified on: </Text>
            {new Date(verifiedAt).toLocaleDateString()}
          </Text>
          {verifiedBy && (
            <Text style={styles.detailText}>
              <Text style={styles.detailLabel}>Verified by: </Text>
              {verifiedBy.fullName || verifiedBy.email}
            </Text>
          )}
        </View>
      )}

      {/* Admin Notes */}
      {notes && (
        <View style={styles.notesContainer}>
          <View style={styles.notesHeader}>
            <VectorIcon
              name="document-text"
              size={16}
              color={COLORS.textSecondary}
            />
            <Text style={styles.notesHeaderText}>Admin Notes:</Text>
          </View>
          <Text style={styles.notesText}>{notes}</Text>
        </View>
      )}

      {/* Status-specific content */}
      {status === 'pending' && (
        <View style={styles.statusContent}>
          <View style={styles.statusItem}>
            <VectorIcon
              name="shield-checkmark"
              size={16}
              color={COLORS.textSecondary}
            />
            <Text style={styles.statusItemText}>
              Documents submitted for review
            </Text>
          </View>
          <View style={styles.statusItem}>
            <VectorIcon name="mail" size={16} color={COLORS.textSecondary} />
            <Text style={styles.statusItemText}>
              You'll receive notification once reviewed
            </Text>
          </View>
        </View>
      )}

      {status === 'rejected' && (
        <View style={[styles.statusContent, { backgroundColor: '#FEE2E2' }]}>
          <View style={styles.statusHeader}>
            <VectorIcon name="warning" size={16} color={COLORS.error} />
            <Text style={[styles.statusHeaderText, { color: COLORS.error }]}>
              Next Steps:
            </Text>
          </View>
          <Text style={[styles.statusItemText, { color: '#B91C1C' }]}>
            • Review the admin feedback above{'\n'}• Update your documents if
            needed{'\n'}• Contact support for assistance{'\n'}• Resubmit for
            verification
          </Text>
        </View>
      )}

      {status === 'verified' && (
        <View style={[styles.statusContent, { backgroundColor: '#DCFCE7' }]}>
          <View style={styles.statusHeader}>
            <VectorIcon
              name="checkmark-circle"
              size={16}
              color={COLORS.success}
            />
            <Text style={[styles.statusHeaderText, { color: COLORS.success }]}>
              Available Features:
            </Text>
          </View>
          <Text style={[styles.statusItemText, { color: '#15803D' }]}>
            • Accept consultation requests{'\n'}• Manage your availability{'\n'}
            • Receive payments{'\n'}• Access provider dashboard
          </Text>
        </View>
      )}

      {/* Action Button */}
      {(onContactSupport || onCheckStatus) && (
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: config.color }]}
          onPress={handleActionPress}
        >
          <Text style={styles.actionButtonText}>{config.actionText}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 2,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    margin: SPACING.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  headerContent: {
    flex: 1,
  },
  title: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    marginBottom: SPACING.xs,
  },
  message: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    lineHeight: 20,
  },
  detailsContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  detailText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  detailLabel: {
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  notesContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  notesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  notesHeaderText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: SPACING.xs,
  },
  notesText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  statusContent: {
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  statusItemText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginLeft: SPACING.sm,
    flex: 1,
    lineHeight: 18,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  statusHeaderText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    marginLeft: SPACING.xs,
  },
  actionButton: {
    borderRadius: BORDER_RADIUS.md,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    marginTop: SPACING.sm,
  },
  actionButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
});

export default VerificationStatus;
