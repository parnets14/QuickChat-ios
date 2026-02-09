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
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import { validateMobile } from '../../utils/validation';
import AppStatusBar from '../../utils/statusBar';
import { API_BASE_URL } from '../../config/api';

// Import components
import Input from '../../components/common/Input';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import InlineAlert from '../../components/common/InlineAlert';
import VectorIcon from '../../components/common/VectorIcon';
import { useTranslation } from 'react-i18next';

const ForgotPasswordScreen = ({ navigation }) => {
  const { t } = useTranslation();

  // Step management: 'mobile' -> 'otp' -> 'password'
  const [step, setStep] = useState('mobile');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Form data
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Validation errors
  const [validationErrors, setValidationErrors] = useState({});

  // OTP timer
  const [otpTimer, setOtpTimer] = useState(0);
  const [canResend, setCanResend] = useState(false);

  useEffect(() => {
    let interval;
    if (otpTimer > 0) {
      interval = setInterval(() => {
        setOtpTimer(prev => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [otpTimer]);

  const clearMessages = () => {
    setError('');
    setSuccess('');
  };

  const handleSendOTP = async () => {
    clearMessages();
    setValidationErrors({});

    // Validate mobile
    const mobileError = validateMobile(mobile);
    if (mobileError) {
      setValidationErrors({ mobile: mobileError });
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/send-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          mobile: mobile.trim(),
          type: 'mobile',
          purpose: 'password-reset',
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to send OTP');
      }

      setSuccess(data.message || 'OTP sent successfully');
      setStep('otp');
      setOtpTimer(60); // 60 seconds timer
      setCanResend(false);

      // Show development OTP if available
      if (data.dummyOtp) {
        console.log('Development OTP:', data.dummyOtp);
      }
    } catch (err) {
      setError(err.message || 'Failed to send OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    setCanResend(false);
    await handleSendOTP();
  };

  const handleVerifyOTP = async () => {
    clearMessages();
    setValidationErrors({});

    if (!otp || otp.length !== 6) {
      setValidationErrors({ otp: 'Please enter a valid 6-digit OTP' });
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/verify-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          mobile: mobile.trim(),
          otp: otp.trim(),
          purpose: 'password-reset',
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Invalid OTP');
      }

      setSuccess('OTP verified successfully');
      setStep('password');
    } catch (err) {
      setError(err.message || 'Invalid OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    clearMessages();
    setValidationErrors({});

    // Validate passwords
    const errors = {};
    if (!newPassword) {
      errors.newPassword = 'Password is required';
    } else if (newPassword.length < 6) {
      errors.newPassword = 'Password must be at least 6 characters';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your password';
    } else if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }

    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/reset-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          mobile: mobile.trim(),
          newPassword: newPassword.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to reset password');
      }

      setSuccess('Password reset successfully! Redirecting to login...');
      
      // Navigate to login after 2 seconds
      setTimeout(() => {
             navigation.goBack();
      }, 2000);
    } catch (err) {
      setError(err.message || 'Failed to reset password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleBackToLogin = () => {
         navigation.goBack();
  };

  const handleBack = () => {
    if (step === 'otp') {
      setStep('mobile');
      setOtp('');
    } else if (step === 'password') {
      setStep('otp');
      setNewPassword('');
      setConfirmPassword('');
    } else {
      navigation.goBack();
    }
  };

  const renderMobileStep = () => (
    <>
      {/* Logo Section */}
      <View style={styles.logoSection}>
        <View style={styles.logoContainer}>
          <Image
            source={require('../../assets/logo.jpeg')}
            style={styles.logoImage}
            resizeMode="cover"
          />
        </View>
        <Text style={styles.logoText}>Quick Chat</Text>
        <Text style={styles.logoSubtext}>Password Recovery</Text>
      </View>

      <Text style={styles.formTitle}>Forgot Password?</Text>
      <Text style={styles.formSubtitle}>
        Enter your mobile number to receive an OTP
      </Text>

      {error && (
        <InlineAlert
          type="error"
          message={error}
          onDismiss={clearMessages}
          dismissible={true}
          style={styles.alert}
        />
      )}

      {success && (
        <InlineAlert
          type="success"
          message={success}
          onDismiss={clearMessages}
          dismissible={true}
          style={styles.alert}
        />
      )}

      <View style={styles.inputContainer}>
        <Input
          label="Mobile Number"
          placeholder="Enter your mobile number"
          value={mobile}
          onChangeText={setMobile}
          keyboardType="phone-pad"
          maxLength={10}
          error={validationErrors.mobile}
          leftIcon={<VectorIcon name="call" size={18} color="#6B7280" />}
        />
      </View>

      <TouchableOpacity
        style={[styles.primaryButton, loading && styles.buttonDisabled]}
        onPress={handleSendOTP}
        disabled={loading}
        activeOpacity={0.8}
      >
        <Text style={styles.primaryButtonText}>
          {loading ? 'Sending OTP...' : 'Send OTP'}
        </Text>
        {!loading && (
          <VectorIcon name="arrow-forward" size={18} color="#FFFFFF" />
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.backToLoginButton}
        onPress={handleBackToLogin}
      >
        <VectorIcon name="arrow-back" size={16} color={COLORS.primary} />
        <Text style={styles.backToLoginText}>Back to Login</Text>
      </TouchableOpacity>
    </>
  );

  const renderOTPStep = () => (
    <>
      {/* Logo Section */}
      <View style={styles.logoSection}>
        <View style={styles.logoContainer}>
          <Image
            source={require('../../assets/logo.jpeg')}
            style={styles.logoImage}
            resizeMode="cover"
          />
        </View>
        <Text style={styles.logoText}>Quick Chat</Text>
        <Text style={styles.logoSubtext}>Verify OTP</Text>
      </View>

      <Text style={styles.formTitle}>Verify OTP</Text>
      <Text style={styles.formSubtitle}>
        Enter the 6-digit OTP sent to {mobile}
      </Text>

      {error && (
        <InlineAlert
          type="error"
          message={error}
          onDismiss={clearMessages}
          dismissible={true}
          style={styles.alert}
        />
      )}

      {success && (
        <InlineAlert
          type="success"
          message={success}
          onDismiss={clearMessages}
          dismissible={true}
          style={styles.alert}
        />
      )}

      <View style={styles.inputContainer}>
        <Input
          label="OTP"
          placeholder="Enter 6-digit OTP"
          value={otp}
          onChangeText={setOtp}
          keyboardType="number-pad"
          maxLength={6}
          error={validationErrors.otp}
          leftIcon={<VectorIcon name="shield-checkmark" size={18} color="#6B7280" />}
        />
      </View>

      {otpTimer > 0 ? (
        <View style={styles.timerContainer}>
          <VectorIcon name="time" size={16} color="#6B7280" />
          <Text style={styles.timerText}>
            Resend OTP in {otpTimer} seconds
          </Text>
        </View>
      ) : (
        <TouchableOpacity
          style={styles.resendButton}
          onPress={handleResendOTP}
          disabled={!canResend || loading}
        >
          <VectorIcon name="refresh" size={16} color={COLORS.primary} />
          <Text style={styles.resendText}>Resend OTP</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity
        style={[styles.primaryButton, loading && styles.buttonDisabled]}
        onPress={handleVerifyOTP}
        disabled={loading}
        activeOpacity={0.8}
      >
        <Text style={styles.primaryButtonText}>
          {loading ? 'Verifying...' : 'Verify OTP'}
        </Text>
        {!loading && (
          <VectorIcon name="arrow-forward" size={18} color="#FFFFFF" />
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.backButton}
        onPress={handleBack}
      >
        <VectorIcon name="arrow-back" size={16} color="#6B7280" />
        <Text style={styles.backText}>Change Mobile Number</Text>
      </TouchableOpacity>
    </>
  );

  const renderPasswordStep = () => (
    <>
      {/* Logo Section */}
      <View style={styles.logoSection}>
        <View style={styles.logoContainer}>
          <Image
            source={require('../../assets/logo.jpeg')}
            style={styles.logoImage}
            resizeMode="cover"
          />
        </View>
        <Text style={styles.logoText}>Quick Chat</Text>
        <Text style={styles.logoSubtext}>Reset Password</Text>
      </View>

      <Text style={styles.formTitle}>Reset Password</Text>
      <Text style={styles.formSubtitle}>
        Enter your new password
      </Text>

      {error && (
        <InlineAlert
          type="error"
          message={error}
          onDismiss={clearMessages}
          dismissible={true}
          style={styles.alert}
        />
      )}

      {success && (
        <InlineAlert
          type="success"
          message={success}
          dismissible={false}
          style={styles.alert}
        />
      )}

      <View style={styles.inputContainer}>
        <Input
          label="New Password"
          placeholder="Enter new password"
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry={!showPassword}
          error={validationErrors.newPassword}
          leftIcon={<VectorIcon name="lock-closed" size={18} color="#6B7280" />}
          rightIcon={
            <TouchableOpacity
              onPress={() => setShowPassword(!showPassword)}
              style={styles.passwordToggle}
            >
              <VectorIcon
                name={showPassword ? 'eye-off' : 'eye'}
                size={18}
                color="#6B7280"
              />
            </TouchableOpacity>
          }
        />
      </View>

      <View style={styles.inputContainer}>
        <Input
          label="Confirm Password"
          placeholder="Confirm new password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry={!showConfirmPassword}
          error={validationErrors.confirmPassword}
          leftIcon={<VectorIcon name="lock-closed" size={18} color="#6B7280" />}
          rightIcon={
            <TouchableOpacity
              onPress={() => setShowConfirmPassword(!showConfirmPassword)}
              style={styles.passwordToggle}
            >
              <VectorIcon
                name={showConfirmPassword ? 'eye-off' : 'eye'}
                size={18}
                color="#6B7280"
              />
            </TouchableOpacity>
          }
        />
      </View>

      <TouchableOpacity
        style={[styles.primaryButton, loading && styles.buttonDisabled]}
        onPress={handleResetPassword}
        disabled={loading}
        activeOpacity={0.8}
      >
        <Text style={styles.primaryButtonText}>
          {loading ? 'Resetting...' : 'Reset Password'}
        </Text>
        {!loading && (
          <VectorIcon name="checkmark-circle" size={18} color="#FFFFFF" />
        )}
      </TouchableOpacity>
    </>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <AppStatusBar theme="primary" />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Back Button */}
          {step !== 'mobile' && (
            <TouchableOpacity
              style={styles.headerBackButton}
              onPress={handleBack}
            >
              <VectorIcon
                name="arrow-back"
                size={24}
                color="#FFFFFF"
              />
            </TouchableOpacity>
          )}

          {/* Form Card */}
          <View style={styles.formCard}>
            {step === 'mobile' && renderMobileStep()}
            {step === 'otp' && renderOTPStep()}
            {step === 'password' && renderPasswordStep()}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {loading && (
        <View style={styles.loadingOverlay}>
          <LoadingSpinner text="Processing..." />
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.primary,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
  },

  // Header
  headerBackButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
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
  formTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '700',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: SPACING.xs,
  },
  formSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },
  alert: {
    marginBottom: SPACING.md,
  },

  // Inputs
  inputContainer: {
    marginBottom: SPACING.md,
  },
  passwordToggle: {
    padding: SPACING.xs,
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
  buttonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Back to Login
  backToLoginButton: {
    flexDirection: 'row',
    alignSelf: 'center',
    alignItems: 'center',
    marginTop: SPACING.lg,
    gap: SPACING.xs,
  },
  backToLoginText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '600',
  },

  // Back Button
  backButton: {
    flexDirection: 'row',
    alignSelf: 'center',
    alignItems: 'center',
    marginTop: SPACING.lg,
    gap: SPACING.xs,
  },
  backText: {
    fontSize: FONT_SIZES.sm,
    color: '#6B7280',
    fontWeight: '500',
  },

  // OTP specific
  timerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
    gap: SPACING.xs,
  },
  timerText: {
    fontSize: FONT_SIZES.sm,
    color: '#6B7280',
  },
  resendButton: {
    flexDirection: 'row',
    alignSelf: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
    gap: SPACING.xs,
  },
  resendText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '600',
  },

  // Loading overlay
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default ForgotPasswordScreen;
