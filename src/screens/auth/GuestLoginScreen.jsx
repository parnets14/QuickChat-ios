import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import { sendGuestOTP, loginGuest } from '../../store/actions/authActions';
import {
  selectAuthLoading,
  selectAuthError,
  clearError,
} from '../../store/slices/authSlice';
import AppStatusBar from '../../utils/statusBar';

// Import components
import Input from '../../components/common/Input';
import InlineAlert from '../../components/common/InlineAlert';
import Alert from '../../components/common/Alert';
import VectorIcon from '../../components/common/VectorIcon';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useTranslation } from 'react-i18next';

const GuestLoginScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const loading = useSelector(selectAuthLoading);
  const error = useSelector(selectAuthError);

  const [step, setStep] = useState(1); // 1: mobile, 2: OTP
  const [formData, setFormData] = useState({
    mobile: '',
    otp: '',
  });
  const [validationErrors, setValidationErrors] = useState({});
  const [otpTimer, setOtpTimer] = useState(0);
  const [devOtp, setDevOtp] = useState('');
  const [showAlert, setShowAlert] = useState(false);
  const [alertConfig, setAlertConfig] = useState({});

  // OTP Timer effect
  useEffect(() => {
    if (otpTimer > 0) {
      const timer = setTimeout(() => setOtpTimer(otpTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [otpTimer]);

  const handleAlertClose = () => {
    setShowAlert(false);
    setAlertConfig({});
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (validationErrors[field]) {
      setValidationErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  const handleSendOTP = async () => {
    // Validate mobile number
    if (!formData.mobile || formData.mobile.length !== 10) {
      setValidationErrors({
        mobile: 'Please enter a valid 10-digit mobile number',
      });
      return;
    }

    try {
      const result = await dispatch(
        sendGuestOTP({
          mobile: formData.mobile,
          purpose: 'login',
        }),
      ).unwrap();

      // Move to OTP step
      setStep(2);
      setOtpTimer(60);

      // Store OTP for development display
      if (result.dummyOtp) {
        setDevOtp(result.dummyOtp);
      }
    } catch (error) {
      // Show error alert
      let errorTitle = 'Failed to Send OTP';
      let errorMessage = error || 'Failed to send OTP. Please try again.';

      if (typeof error === 'string') {
        if (error.includes('Too many')) {
          errorTitle = 'Too Many Requests';
          errorMessage =
            'Too many OTP requests. Please wait a minute and try again.';
        } else if (error.includes('Network')) {
          errorTitle = 'Network Error';
          errorMessage = 'Please check your internet connection and try again.';
        }
      }

      setAlertConfig({
        type: 'error',
        title: errorTitle,
        message: errorMessage,
      });
      setShowAlert(true);
    }
  };

  const handleLogin = async () => {
    // Validate OTP
    if (!formData.otp || formData.otp.length !== 6) {
      setValidationErrors({
        otp: 'Please enter a valid 6-digit OTP',
      });
      return;
    }

    try {
      await dispatch(
        loginGuest({
          mobile: formData.mobile,
          otp: formData.otp,
        }),
      ).unwrap();

      // Navigate to guest main app
      navigation.reset({
        index: 0,
        routes: [{ name: 'GuestMain' }],
      });
    } catch (error) {
      // Show error alert
      let errorTitle = 'Login Failed';
      let errorMessage = error || 'Login failed. Please try again.';

      if (typeof error === 'string') {
        if (error.includes('Invalid OTP') || error.includes('incorrect')) {
          errorTitle = 'Invalid OTP';
          errorMessage =
            'The OTP you entered is incorrect. Please check and try again.';
        } else if (error.includes('expired')) {
          errorTitle = 'OTP Expired';
          errorMessage = 'Your OTP has expired. Please request a new one.';
        } else if (error.includes('Too many')) {
          errorTitle = 'Too Many Attempts';
          errorMessage = 'Too many failed attempts. Please wait and try again.';
        } else if (error.includes('Network')) {
          errorTitle = 'Network Error';
          errorMessage = 'Please check your internet connection and try again.';
        }
      }

      setAlertConfig({
        type: 'error',
        title: errorTitle,
        message: errorMessage,
      });
      setShowAlert(true);
    }
  };

  const handleResendOTP = () => {
    setFormData({ ...formData, otp: '' });
    setDevOtp('');
    setValidationErrors({});
    handleSendOTP();
  };

  const handleAutoFillOTP = () => {
    if (devOtp) {
      setFormData({ ...formData, otp: devOtp });
      setValidationErrors({});
    }
  };

  const handleDismissError = () => {
    dispatch(clearError());
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <AppStatusBar theme="primary" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <VectorIcon name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Guest Login</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Main Content */}
      <KeyboardAvoidingView
        style={styles.mainContent}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.formCard}>
            {/* Logo */}
            <View style={styles.logoSection}>
              <View style={styles.logoContainer}>
                <Image
                  source={require('../../assets/logo.jpeg')}
                  style={styles.logoImage}
                  resizeMode="cover"
                />
              </View>
              <Text style={styles.logoText}>Welcome Back!</Text>
              <Text style={styles.logoSubtext}>
                {step === 1
                  ? 'Enter your mobile number'
                  : 'Enter the OTP sent to your mobile'}
              </Text>
            </View>

            {error && (
              <InlineAlert
                type="error"
                message={error}
                onDismiss={handleDismissError}
                dismissible={true}
                style={styles.errorAlert}
              />
            )}

            {/* Step 1: Mobile Number */}
            {step === 1 && (
              <View style={styles.form}>
                <Input
                  label="Mobile Number"
                  placeholder="Enter 10-digit mobile number"
                  value={formData.mobile}
                  onChangeText={value =>
                    handleInputChange(
                      'mobile',
                      value.replace(/\D/g, '').slice(0, 10),
                    )
                  }
                  keyboardType="numeric"
                  maxLength={10}
                  error={validationErrors.mobile}
                  leftIcon={
                    <VectorIcon name="call" size={18} color="#6B7280" />
                  }
                />

                <TouchableOpacity
                  style={[
                    styles.primaryButton,
                    (loading ||
                      !formData.mobile ||
                      formData.mobile.length !== 10) &&
                      styles.primaryButtonDisabled,
                  ]}
                  onPress={handleSendOTP}
                  disabled={
                    loading || !formData.mobile || formData.mobile.length !== 10
                  }
                  activeOpacity={0.8}
                >
                  {loading ? (
                    <LoadingSpinner size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.primaryButtonText}>Send OTP</Text>
                      <VectorIcon
                        name="arrow-forward"
                        size={18}
                        color="#FFFFFF"
                      />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* Step 2: OTP Verification */}
            {step === 2 && (
              <View style={styles.form}>
                {/* Development OTP Display */}
                {devOtp && (
                  <View style={styles.devOtpContainer}>
                    <Text style={styles.devOtpLabel}>🔧 Development Mode</Text>
                    <View style={styles.devOtpDisplay}>
                      <Text style={styles.devOtpText}>Your OTP: </Text>
                      <Text style={styles.devOtpValue}>{devOtp}</Text>
                    </View>
                    <TouchableOpacity onPress={handleAutoFillOTP}>
                      <Text style={styles.devOtpButton}>
                        Click to auto-fill →
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                <Input
                  label="Enter OTP"
                  placeholder="Enter 6-digit OTP"
                  value={formData.otp}
                  onChangeText={value =>
                    handleInputChange(
                      'otp',
                      value.replace(/\D/g, '').slice(0, 6),
                    )
                  }
                  keyboardType="numeric"
                  maxLength={6}
                  error={validationErrors.otp}
                  leftIcon={
                    <VectorIcon name="shield" size={18} color="#6B7280" />
                  }
                  inputStyle={styles.otpInput}
                />

                <Text style={styles.otpSentText}>
                  OTP sent to +91 {formData.mobile}
                </Text>

                {/* Timer and Resend */}
                <View style={styles.timerContainer}>
                  {otpTimer > 0 ? (
                    <Text style={styles.timerText}>
                      Resend OTP in{' '}
                      <Text style={styles.timerValue}>{otpTimer}s</Text>
                    </Text>
                  ) : (
                    <TouchableOpacity
                      onPress={handleResendOTP}
                      disabled={loading}
                    >
                      <Text
                        style={[
                          styles.resendButton,
                          loading && styles.resendButtonDisabled,
                        ]}
                      >
                        {loading ? 'Sending...' : 'Resend OTP'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity
                  style={[
                    styles.primaryButton,
                    (loading || !formData.otp || formData.otp.length !== 6) &&
                      styles.primaryButtonDisabled,
                  ]}
                  onPress={handleLogin}
                  disabled={
                    loading || !formData.otp || formData.otp.length !== 6
                  }
                  activeOpacity={0.8}
                >
                  {loading ? (
                    <LoadingSpinner size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.primaryButtonText}>Login</Text>
                      <VectorIcon name="checkmark" size={18} color="#FFFFFF" />
                    </>
                  )}
                </TouchableOpacity>

                {/* Back button */}
                <TouchableOpacity
                  style={styles.backToStep1Button}
                  onPress={() => {
                    setStep(1);
                    setFormData({ mobile: formData.mobile, otp: '' });
                    setDevOtp('');
                    setValidationErrors({});
                  }}
                >
                  <VectorIcon name="arrow-back" size={16} color="#6B7280" />
                  <Text style={styles.backToStep1Text}>
                    Change Mobile Number
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Info Text */}
            <View style={styles.infoContainer}>
              <VectorIcon name="information-circle" size={16} color="#6B7280" />
              <Text style={styles.infoText}>
                New users will be automatically registered upon OTP verification
              </Text>
            </View>

            {/* Simple Benefits Section - Only for Step 1 */}
            {step === 1 && (
              <View style={styles.benefitsSection}>
                <View style={styles.benefitItem}>
                  <Text style={styles.benefitIcon}>⚡</Text>
                  <Text style={styles.benefitText}>Quick & Easy Access</Text>
                </View>
                
                <View style={styles.benefitItem}>
                  <Text style={styles.benefitIcon}>🛡️</Text>
                  <Text style={styles.benefitText}>Safe & Secure</Text>
                </View>
                
                <View style={styles.benefitItem}>
                  <Text style={styles.benefitIcon}>👥</Text>
                  <Text style={styles.benefitText}>Expert Advisors</Text>
                </View>

                <View style={styles.trustBadge}>
                  <Text style={styles.trustText}>
                    🌟 Trusted by thousands of users
                  </Text>
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Alert */}
      <Alert
        visible={showAlert}
        type={alertConfig.type}
        title={alertConfig.title}
        message={alertConfig.message}
        onClose={handleAlertClose}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.primary,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.primary,
  },

  backButton: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  headerTitle: {
    flex: 1,
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
  },

  headerSpacer: {
    width: 40,
  },

  // Main Content
  mainContent: {
    flex: 1,
  },

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
  },

  // Form Card
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.xl,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 10,
  },

  // Logo
  logoSection: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },

  logoContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },

  logoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 40,
  },

  logoText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
  },

  logoSubtext: {
    fontSize: FONT_SIZES.sm,
    color: '#6B7280',
    fontWeight: '500',
  },

  // Form
  form: {
    width: '100%',
  },

  // Primary Button
  primaryButton: {
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.md,
    paddingVertical: 14,
    marginTop: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },

  primaryButtonDisabled: {
    opacity: 0.7,
  },

  primaryButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Development OTP
  devOtpContainer: {
    backgroundColor: '#FEF3C7',
    borderWidth: 2,
    borderColor: '#F59E0B',
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    alignItems: 'center',
  },

  devOtpLabel: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: SPACING.sm,
  },

  devOtpDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },

  devOtpText: {
    fontSize: FONT_SIZES.sm,
    color: '#92400E',
  },

  devOtpValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#92400E',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.sm,
    borderWidth: 1,
    borderColor: '#F59E0B',
    letterSpacing: 2,
  },

  devOtpButton: {
    fontSize: FONT_SIZES.xs,
    color: '#92400E',
    fontWeight: '700',
  },

  // OTP Input
  otpInput: {
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 2,
  },

  otpSentText: {
    fontSize: FONT_SIZES.sm,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: SPACING.sm,
  },

  // Timer
  timerContainer: {
    alignItems: 'center',
    marginVertical: SPACING.md,
  },

  timerText: {
    fontSize: FONT_SIZES.sm,
    color: '#6B7280',
  },

  timerValue: {
    fontWeight: '700',
    color: COLORS.primary,
  },

  resendButton: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '700',
  },

  resendButtonDisabled: {
    opacity: 0.5,
  },

  // Back to Step 1
  backToStep1Button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.md,
    gap: SPACING.sm,
  },

  backToStep1Text: {
    fontSize: FONT_SIZES.sm,
    color: '#6B7280',
    fontWeight: '600',
  },

  // Info Container
  infoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EBF4FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    marginTop: SPACING.lg,
    gap: SPACING.sm,
  },

  infoText: {
    flex: 1,
    fontSize: FONT_SIZES.xs,
    color: COLORS.primary,
    lineHeight: 16,
  },

  // Error Alert
  errorAlert: {
    marginBottom: SPACING.md,
  },

  // Simple Benefits Section
  benefitsSection: {
    marginTop: SPACING.lg,
    paddingTop: SPACING.md,
  },

  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },

  benefitIcon: {
    fontSize: 16,
    marginRight: SPACING.sm,
  },

  benefitText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },

  trustBadge: {
    backgroundColor: `${COLORS.primary}08`,
    borderRadius: BORDER_RADIUS.lg,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    marginTop: SPACING.md,
    alignItems: 'center',
  },

  trustText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '600',
  },
});

export default GuestLoginScreen;
