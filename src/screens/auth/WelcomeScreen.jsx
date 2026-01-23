import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { SPACING, FONT_SIZES, BORDER_RADIUS } from '../../config/constants';
import { loginWithPassword } from '../../store/actions/authActions';
import {
  selectAuthLoading,
  selectAuthError,
  clearError,
} from '../../store/slices/authSlice';
import { validateEmail, validateMobile } from '../../utils/validation';

// Import components
import Input from '../../components/common/Input';
import InlineAlert from '../../components/common/InlineAlert';
import VectorIcon from '../../components/common/VectorIcon';
import NetworkTest from '../../components/debug/NetworkTest';
import { useTranslation } from 'react-i18next';

const WelcomeScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const loading = useSelector(selectAuthLoading);
  const error = useSelector(selectAuthError);

  const [formData, setFormData] = useState({
    emailOrMobile: '',
    password: '',
  });
  const [validationErrors, setValidationErrors] = useState({});

  useEffect(() => {
    setValidationErrors({});
  }, []);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (validationErrors[field]) {
      setValidationErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.emailOrMobile.trim()) {
      errors.emailOrMobile = 'Email or Mobile number is required';
    } else {
      const isEmail = formData.emailOrMobile.includes('@');
      if (isEmail) {
        const emailError = validateEmail(formData.emailOrMobile);
        if (emailError) {
          errors.emailOrMobile = emailError;
        }
      } else {
        const mobileError = validateMobile(formData.emailOrMobile);
        if (mobileError) {
          errors.emailOrMobile = mobileError;
        }
      }
    }
    if (!formData.password.trim()) {
      errors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      errors.password = 'Password must be at least 6 characters';
    }
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleLogin = async () => {
    if (!validateForm()) return;
    try {
      const isEmail = formData.emailOrMobile.includes('@');
      const loginData = {
        password: formData.password,
        ...(isEmail
          ? { email: formData.emailOrMobile }
          : { mobile: formData.emailOrMobile }),
      };
      await dispatch(loginWithPassword(loginData)).unwrap();
    } catch (err) {
      console.error('Login error:', err);
    }
  };

  const handleRegister = () => navigation.navigate('Register');
  const handleGuestLogin = () => navigation.navigate('GuestLogin');
  const handleGuestRegister = () => navigation.navigate('GuestRegister');
  const handleForgotPassword = () => {
    // TODO: Implement forgot password
    console.log('Forgot password not implemented yet');
  };

  const handleErrorDismiss = () => {
    dispatch(clearError());
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor="#1E40AF" />

      {/* Main Content */}
      <KeyboardAvoidingView
        style={styles.mainContent}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Debug Panel - Remove in production */}
        {/* {__DEV__ && <NetworkTest />} */}

        <View style={styles.loginCard}>
          {/* Logo */}
          <View style={styles.logoSection}>
            <View style={styles.logoContainer}>
              <VectorIcon
                name="chatbubble"
                size={26}
                color="#FFFFFF"
                filled={true}
              />
            </View>
            <Text style={styles.logoText}>Quick Chat</Text>
            <Text style={styles.logoSubtext}>Talk & Earn</Text>
          </View>

          {error && (
            <InlineAlert
              type="error"
              message={error}
              style={styles.errorAlert}
              onDismiss={handleErrorDismiss}
            />
          )}

          {/* Form */}
          <View style={styles.form}>
            <Input
              label="Mobile No. or Email"
              placeholder="Enter your email or mobile"
              value={formData.emailOrMobile}
              onChangeText={value => handleInputChange('emailOrMobile', value)}
              keyboardType="email-address"
              autoCapitalize="none"
              error={validationErrors.emailOrMobile}
              leftIcon={<VectorIcon name="person" size={18} color="#6B7280" />}
            />

            <Input
              label="Password"
              placeholder="Enter your password"
              value={formData.password}
              onChangeText={value => handleInputChange('password', value)}
              secureTextEntry={true}
              error={validationErrors.password}
              leftIcon={
                <VectorIcon name="lock-closed" size={18} color="#6B7280" />
              }
              rightIcon={<VectorIcon name="eye" size={18} color="#6B7280" />}
            />

            {/* Login Button */}
            <TouchableOpacity
              style={[
                styles.loginButton,
                loading && styles.loginButtonDisabled,
              ]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.8}
            >
              <Text style={styles.loginButtonText}>
                {loading ? 'Signing In...' : 'Login'}
              </Text>
              {!loading && (
                <VectorIcon name="arrow-forward" size={18} color="#FFFFFF" />
              )}
            </TouchableOpacity>

            {/* Forgot Password */}
            <TouchableOpacity
              style={styles.forgotPasswordButton}
              onPress={handleForgotPassword}
            >
              <Text style={styles.forgotPasswordText}>
                Forgotten Password? →
              </Text>
            </TouchableOpacity>

            {/* Guest Login */}
            <TouchableOpacity
              style={styles.guestButton}
              onPress={handleGuestLogin}
              activeOpacity={0.8}
            >
              <VectorIcon name="person" size={16} color="#6B7280" />
              <Text style={styles.guestButtonText}>Login as Guest</Text>
            </TouchableOpacity>

            {/* Guest Register */}
            <TouchableOpacity
              style={styles.guestRegisterButton}
              onPress={handleGuestRegister}
              activeOpacity={0.8}
            >
              <VectorIcon name="person" size={16} color="#1E40AF" />
              <Text style={styles.guestRegisterButtonText}>
                Create Guest Account
              </Text>
            </TouchableOpacity>

            {/* Register Link */}
            <View style={styles.registerLinkContainer}>
              <Text style={styles.registerLinkText}>
                Don't have an account?{' '}
              </Text>
              <TouchableOpacity onPress={handleRegister}>
                <Text style={styles.registerLinkButton}>Register Now</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1E40AF',
  },

  // Main Content
  mainContent: {
    flex: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    justifyContent: 'center',
  },

  // Login Card
  loginCard: {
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

  // Login Button
  loginButton: {
    backgroundColor: '#1E40AF',
    borderRadius: BORDER_RADIUS.md,
    paddingVertical: 14,
    marginTop: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  loginButtonDisabled: {
    opacity: 0.7,
  },

  loginButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: '#FFFFFF',
    marginRight: SPACING.sm,
  },

  // Forgot Password
  forgotPasswordButton: {
    alignSelf: 'center',
    marginVertical: SPACING.md,
  },

  forgotPasswordText: {
    fontSize: FONT_SIZES.sm,
    color: '#1E40AF',
    fontWeight: '600',
  },

  // Guest Button
  guestButton: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.md,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },

  guestButtonText: {
    color: '#475569',
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
  },

  // Guest Register Button
  guestRegisterButton: {
    backgroundColor: '#EBF4FF',
    borderColor: '#1E40AF',
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.md,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },

  guestRegisterButtonText: {
    color: '#1E40AF',
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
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

export default WelcomeScreen;
