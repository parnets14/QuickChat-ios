import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import { selectUser } from '../../store/slices/authSlice';
import { apiService } from '../../services/api';
import VectorIcon from '../../components/common/VectorIcon';
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useTranslation } from 'react-i18next';

const BankDetailsScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const user = useSelector(selectUser);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bankDetails, setBankDetails] = useState({
    accountHolderName: user?.fullName || '',
    accountNumber: '',
    confirmAccountNumber: '',
    ifscCode: '',
    bankName: '',
    branchName: '',
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    loadBankDetails();
  }, []);

  const loadBankDetails = async () => {
    try {
      setLoading(true);
      const response = await apiService.get('/wallet/bank-details');
      if (response.data.success && response.data.data) {
        setBankDetails(prev => ({
          ...prev,
          ...response.data.data,
          confirmAccountNumber: response.data.data.accountNumber,
        }));
      }
    } catch (error) {
      console.error('Error loading bank details:', error);
    } finally {
      setLoading(false);
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!bankDetails.accountHolderName.trim()) {
      newErrors.accountHolderName = 'Account holder name is required';
    }

    if (!bankDetails.accountNumber.trim()) {
      newErrors.accountNumber = 'Account number is required';
    } else if (bankDetails.accountNumber.length < 9) {
      newErrors.accountNumber = 'Account number must be at least 9 digits';
    }

    if (bankDetails.accountNumber !== bankDetails.confirmAccountNumber) {
      newErrors.confirmAccountNumber = 'Account numbers do not match';
    }

    if (!bankDetails.ifscCode.trim()) {
      newErrors.ifscCode = 'IFSC code is required';
    } else if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(bankDetails.ifscCode)) {
      newErrors.ifscCode = 'Invalid IFSC code format (e.g., SBIN0001234)';
    }

    if (!bankDetails.bankName.trim()) {
      newErrors.bankName = 'Bank name is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    try {
      setSaving(true);
      const response = await apiService.post('/wallet/bank-details', {
        accountHolderName: bankDetails.accountHolderName.trim(),
        accountNumber: bankDetails.accountNumber.trim(),
        ifscCode: bankDetails.ifscCode.trim().toUpperCase(),
        bankName: bankDetails.bankName.trim(),
        branchName: bankDetails.branchName.trim(),
      });

      if (response.data.success) {
        Alert.alert('Success', 'Bank details saved successfully!', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else {
        throw new Error(response.data.message || 'Failed to save bank details');
      }
    } catch (error) {
      console.error('Error saving bank details:', error);
      Alert.alert('Error', error.message || 'Failed to save bank details');
    } finally {
      setSaving(false);
    }
  };

  const handleInputChange = (field, value) => {
    setBankDetails(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <LoadingSpinner text="Loading bank details..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <VectorIcon name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Bank Details</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.infoCard}>
          <VectorIcon name="information-circle" size={24} color={COLORS.info} />
          <Text style={styles.infoText}>
            Add your bank details to receive withdrawal payments. Your
            information is secure and encrypted.
          </Text>
        </View>

        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Account Holder Name *</Text>
            <TextInput
              style={[
                styles.input,
                errors.accountHolderName && styles.inputError,
              ]}
              value={bankDetails.accountHolderName}
              onChangeText={value =>
                handleInputChange('accountHolderName', value)
              }
              placeholder="Enter account holder name"
              autoCapitalize="words"
            />
            {errors.accountHolderName && (
              <Text style={styles.errorText}>{errors.accountHolderName}</Text>
            )}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Account Number *</Text>
            <TextInput
              style={[styles.input, errors.accountNumber && styles.inputError]}
              value={bankDetails.accountNumber}
              onChangeText={value => handleInputChange('accountNumber', value)}
              placeholder="Enter account number"
              keyboardType="numeric"
              secureTextEntry
            />
            {errors.accountNumber && (
              <Text style={styles.errorText}>{errors.accountNumber}</Text>
            )}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Confirm Account Number *</Text>
            <TextInput
              style={[
                styles.input,
                errors.confirmAccountNumber && styles.inputError,
              ]}
              value={bankDetails.confirmAccountNumber}
              onChangeText={value =>
                handleInputChange('confirmAccountNumber', value)
              }
              placeholder="Re-enter account number"
              keyboardType="numeric"
            />
            {errors.confirmAccountNumber && (
              <Text style={styles.errorText}>
                {errors.confirmAccountNumber}
              </Text>
            )}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>IFSC Code *</Text>
            <TextInput
              style={[styles.input, errors.ifscCode && styles.inputError]}
              value={bankDetails.ifscCode}
              onChangeText={value =>
                handleInputChange('ifscCode', value.toUpperCase())
              }
              placeholder="Enter IFSC code (e.g., SBIN0001234)"
              autoCapitalize="characters"
              maxLength={11}
            />
            {errors.ifscCode && (
              <Text style={styles.errorText}>{errors.ifscCode}</Text>
            )}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Bank Name *</Text>
            <TextInput
              style={[styles.input, errors.bankName && styles.inputError]}
              value={bankDetails.bankName}
              onChangeText={value => handleInputChange('bankName', value)}
              placeholder="Enter bank name"
              autoCapitalize="words"
            />
            {errors.bankName && (
              <Text style={styles.errorText}>{errors.bankName}</Text>
            )}
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Branch Name</Text>
            <TextInput
              style={styles.input}
              value={bankDetails.branchName}
              onChangeText={value => handleInputChange('branchName', value)}
              placeholder="Enter branch name (optional)"
              autoCapitalize="words"
            />
          </View>
        </View>

        <View style={styles.securityNote}>
          <VectorIcon
            name="shield-checkmark"
            size={20}
            color={COLORS.success}
          />
          <Text style={styles.securityText}>
            Your bank details are encrypted and stored securely. We never store
            your complete account number.
          </Text>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="Save Bank Details"
          onPress={handleSave}
          loading={saving}
          disabled={saving}
          style={styles.saveButton}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: {
    padding: SPACING.sm,
  },
  headerTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  headerRight: {
    width: 40,
  },
  content: {
    flex: 1,
    padding: SPACING.lg,
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.infoLight,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    marginBottom: SPACING.lg,
  },
  infoText: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    color: COLORS.info,
    marginLeft: SPACING.sm,
    lineHeight: 20,
  },
  form: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  inputGroup: {
    marginBottom: SPACING.lg,
  },
  label: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.surface,
  },
  inputError: {
    borderColor: COLORS.error,
  },
  errorText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.error,
    marginTop: SPACING.xs,
  },
  securityNote: {
    flexDirection: 'row',
    backgroundColor: COLORS.successLight,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    marginBottom: SPACING.lg,
  },
  securityText: {
    flex: 1,
    fontSize: FONT_SIZES.xs,
    color: COLORS.success,
    marginLeft: SPACING.sm,
    lineHeight: 18,
  },
  footer: {
    padding: SPACING.lg,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  saveButton: {
    backgroundColor: COLORS.primary,
  },
});

export default BankDetailsScreen;
