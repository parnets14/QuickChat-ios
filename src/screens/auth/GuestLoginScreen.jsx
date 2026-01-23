import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { SPACING, FONT_SIZES, BORDER_RADIUS } from '../../config/constants';
import { sendGuestOTP, loginGuest } from '../../store/actions/authActions';
import {
  selectAuthLoading,
  selectAuthError,
  clearError,
} from '../../store/slices/authSlice';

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

  const [step, setStep] = useState(1); // 1: mobile, 2: OTP, 3: not found
  const [formData, setFormData] = useState({
    mobile: '',
    otp: '',
  });
  const [validationErrors, setValidationErrors] = useState({});
  const [otpTimer, setOtpTimer] = useState(0);
  const [devOtp, setDevOtp] = useState('');
  const [showAlert, setShowAlert] = useState(false);
  const [alertConfig, setAlertConfig] = useState({});

  // Debug logging for component lifecycle
  useEffect(() => {
    console.log('🔍 DEBUG: GuestLoginScreen mounted');
    console.log('🔍 DEBUG: Initial step on mount:', step);
    return () => {
      console.log('🔍 DEBUG: GuestLoginScreen unmounting');
      console.log('🔍 DEBUG: Step at unmount:', step);
    };
  }, []);

  // Debug logging for step changes
  useEffect(() => {
    console.log('🔍 DEBUG: Step changed to:', step);
  }, [step]);

  // Debug logging for loading state changes
  useEffect(() => {
    console.log('🔍 DEBUG: Loading state changed to:', loading);
  }, [loading]);

  // Debug logging for error state changes
  useEffect(() => {
    console.log('🔍 DEBUG: Error state changed to:', error);
  }, [error]);

  // OTP Timer effect
  useEffect(() => {
    if (otpTimer > 0) {
      const timer = setTimeout(() => setOtpTimer(otpTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [otpTimer]);

  const handleAlertClose = () => {
    console.log('🔍 DEBUG: Alert close handler called');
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
    console.log('🔍 DEBUG: handleSendOTP function called - START');

    if (!formData.mobile || formData.mobile.length !== 10) {
      console.log('🔍 DEBUG: Validation failed - mobile number invalid');
      setValidationErrors({
        mobile: 'Please enter a valid 10-digit mobile number',
      });
      return;
    }

    console.log('🔍 DEBUG: Before sendGuestOTP dispatch');
    console.log('🔍 DEBUG: Current step:', step);
    console.log('🔍 DEBUG: Mobile number:', formData.mobile);

    try {
      const result = await dispatch(
        sendGuestOTP({
          mobile: formData.mobile,
          purpose: 'login',
        }),
      ).unwrap();

      console.log('✅ DEBUG: Guest Login - OTP API Success:', result);
      console.log('🔍 DEBUG: About to set step to 2');

      setStep(2);
      setOtpTimer(60);

      console.log('✅ DEBUG: Step set to 2, timer set to 60');

      // Store OTP for development display
      if (result.dummyOtp) {
        console.log('🔍 DEBUG: Guest Login - OTP received:', result.dummyOtp);
        setDevOtp(result.dummyOtp);
        console.log('✅ DEBUG: DevOtp set to:', result.dummyOtp);

        // TEMPORARILY DISABLE auto-fill to test if it causes unmounting
        console.log(
          '🧪 DEBUG: TESTING - Auto-fill disabled to prevent unmounting',
        );
        // setTimeout(() => {
        //   console.log('🔍 DEBUG: Auto-filling OTP after 1 second');
        //   setFormData(prev => ({ ...prev, otp: result.dummyOtp }));
        // }, 1000);
      } else {
        console.log('⚠️ DEBUG: Guest Login - No OTP in result:', result);
      }

      console.log('✅ DEBUG: handleSendOTP completed successfully');
    } catch (error) {
      console.error('❌ DEBUG: Guest Login - OTP Error:', error);
      console.log('🔍 DEBUG: Error type:', typeof error);
      console.log('🔍 DEBUG: Error details:', JSON.stringify(error));

      // Enhanced error handling to match web version
      let errorTitle = 'Failed to Send OTP';
      let errorMessage = error || 'Failed to send OTP. Please try again.';

      if (typeof error === 'string') {
        if (
          error.includes('not found') ||
          error.includes('not registered') ||
          error.includes('does not exist')
        ) {
          console.log('👤 DEBUG: User not found - showing step 3');
          setStep(3);
          return; // Don't show alert, just go to step 3
        } else if (
          error.includes('already registered') ||
          error.includes('already exists')
        ) {
          errorTitle = 'Account Already Exists';
          errorMessage =
            'This mobile number is already registered. Please use the correct OTP or try a different number.';
        } else if (error.includes('Too many')) {
          errorTitle = 'Too Many Requests';
          errorMessage =
            'Too many OTP requests. Please wait a minute and try again.';
        } else if (error.includes('Network')) {
          errorTitle = 'Network Error';
          errorMessage = 'Please check your internet connection and try again.';
        }
      }

      // Show specific error message instead of generic validation error
      setAlertConfig({
        type: 'error',
        title: errorTitle,
        message: errorMessage,
      });
      setShowAlert(true);
    }
  };

  const handleLogin = async () => {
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

      // Navigate to guest main app (GuestMain instead of Main)
      navigation.reset({
        index: 0,
        routes: [{ name: 'GuestMain' }],
      });
    } catch (error) {
      console.log('❌ DEBUG: Guest login failed:', error);

      // Enhanced error handling to match web version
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
      <StatusBar barStyle="light-content" backgroundColor="#1E40AF" />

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
                <VectorIcon
                  name="person"
                  size={26}
                  color="#FFFFFF"
                  filled={true}
                />
              </View>
              <Text style={styles.logoText}>Welcome Back!</Text>
              <Text style={styles.logoSubtext}>
                {step === 1
                  ? 'Enter your mobile number'
                  : step === 2
                  ? 'Enter the OTP sent to your mobile'
                  : 'Account not found'}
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

            {/* Step 3: User Not Found */}
            {step === 3 && (
              <View style={styles.form}>
                {/* Not Found Icon */}
                <View style={styles.notFoundIconContainer}>
                  <VectorIcon name="warning" size={48} color="#F59E0B" />
                </View>

                {/* Message */}
                <View style={styles.notFoundMessage}>
                  <Text style={styles.notFoundTitle}>No Account Found</Text>
                  <View style={styles.notFoundDetails}>
                    <Text style={styles.notFoundText}>
                      Mobile number{' '}
                      <Text style={styles.notFoundMobile}>
                        +91 {formData.mobile}
                      </Text>{' '}
                      is not registered
                    </Text>
                    <Text style={styles.notFoundSubtext}>
                      You need to create a guest account first to continue
                    </Text>
                  </View>
                </View>

                {/* Action Buttons */}
                <View style={styles.notFoundActions}>
                  {/* Create Account Button */}
                  <TouchableOpacity
                    style={styles.createAccountButton}
                    onPress={() => navigation.navigate('GuestRegister')}
                    activeOpacity={0.8}
                  >
                    <VectorIcon name="person" size={20} color="#FFFFFF" />
                    <Text style={styles.createAccountButtonText}>
                      Create Guest Account
                    </Text>
                  </TouchableOpacity>

                  {/* Try Different Number */}
                  <TouchableOpacity
                    style={styles.tryDifferentButton}
                    onPress={() => {
                      setStep(1);
                      setFormData({ mobile: '', otp: '' });
                      setValidationErrors({});
                    }}
                    activeOpacity={0.8}
                  >
                    <VectorIcon name="call" size={18} color="#6B7280" />
                    <Text style={styles.tryDifferentButtonText}>
                      Try Different Number
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Help Text */}
                <View style={styles.helpTextContainer}>
                  <Text style={styles.helpText}>
                    <Text style={styles.helpTextBold}>New to Quick Chat?</Text>{' '}
                    Creating a guest account is quick and easy - just provide
                    your name and mobile number!
                  </Text>
                </View>
              </View>
            )}

            {/* Register Link */}
            {step !== 3 && (
              <View style={styles.registerLinkContainer}>
                <Text style={styles.registerLinkText}>
                  Don't have a guest account?{' '}
                </Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate('GuestRegister')}
                >
                  <Text style={styles.registerLinkButton}>
                    Register as Guest
                  </Text>
                </TouchableOpacity>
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
    backgroundColor: '#1E40AF',
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    backgroundColor: '#1E40AF',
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
    width: 56,
    height: 56,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: '#1E40AF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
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
    backgroundColor: '#1E40AF',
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
    color: '#1E40AF',
  },

  resendButton: {
    fontSize: FONT_SIZES.sm,
    color: '#1E40AF',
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

  // Not Found Styles
  notFoundIconContainer: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },

  notFoundMessage: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },

  notFoundTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: SPACING.md,
  },

  notFoundDetails: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    alignItems: 'center',
  },

  notFoundText: {
    fontSize: FONT_SIZES.sm,
    color: '#92400E',
    fontWeight: '600',
    textAlign: 'center',
  },

  notFoundMobile: {
    fontWeight: '700',
    color: '#92400E',
  },

  notFoundSubtext: {
    fontSize: FONT_SIZES.xs,
    color: '#92400E',
    textAlign: 'center',
    marginTop: SPACING.sm,
  },

  // Not Found Actions
  notFoundActions: {
    gap: SPACING.sm,
    marginBottom: SPACING.lg,
  },

  createAccountButton: {
    backgroundColor: '#F59E0B',
    borderRadius: BORDER_RADIUS.md,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },

  createAccountButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  tryDifferentButton: {
    backgroundColor: '#F3F4F6',
    borderRadius: BORDER_RADIUS.md,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },

  tryDifferentButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: '#6B7280',
  },

  // Help Text
  helpTextContainer: {
    backgroundColor: '#EBF4FF',
    borderWidth: 1,
    borderColor: '#1E40AF',
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
  },

  helpText: {
    fontSize: FONT_SIZES.xs,
    color: '#1E40AF',
    textAlign: 'center',
    lineHeight: 16,
  },

  helpTextBold: {
    fontWeight: '700',
  },

  // Register Link
  registerLinkContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.lg,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },

  registerLinkText: {
    fontSize: FONT_SIZES.sm,
    color: '#6B7280',
  },

  registerLinkButton: {
    fontSize: FONT_SIZES.sm,
    color: '#1E40AF',
    fontWeight: '700',
  },

  // Error Alert
  errorAlert: {
    marginBottom: SPACING.md,
  },
});

export default GuestLoginScreen;
