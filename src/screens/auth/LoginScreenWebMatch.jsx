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
import { loginWithPassword } from '../../store/actions/authActions';
import {
  selectAuthLoading,
  selectAuthError,
  clearError,
} from '../../store/slices/authSlice';
import { validateEmail, validateMobile } from '../../utils/validation';
import AppStatusBar from '../../utils/statusBar';

// Import components
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import InlineAlert from '../../components/common/InlineAlert';
import VectorIcon from '../../components/common/VectorIcon';
import { useTranslation } from 'react-i18next';

const LoginScreenWebMatch = ({ navigation }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const loading = useSelector(selectAuthLoading);
  const error = useSelector(selectAuthError);

  const [formData, setFormData] = useState({
    emailOrMobile: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const [loginError, setLoginError] = useState(null);

  useEffect(() => {
    // Clear errors when component mounts
    setValidationErrors({});
  }, []);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));

    // Clear validation error for this field
    if (validationErrors[field]) {
      setValidationErrors(prev => ({
        ...prev,
        [field]: null,
      }));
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
    if (!validateForm()) {
      return;
    }

    try {
      const isEmail = formData.emailOrMobile.includes('@');
      const loginData = {
        password: formData.password,
        ...(isEmail
          ? { email: formData.emailOrMobile }
          : { mobile: formData.emailOrMobile }),
      };

      setLoginError(null);
      await dispatch(loginWithPassword(loginData)).unwrap();
      // Navigation will be handled by AppNavigator based on auth state
    } catch (err) {
      console.error('Login error:', err);
      const msg = typeof err === 'string' ? err : (err?.message || '');
      if (msg.toLowerCase().includes('email not registered')) {
        setLoginError('This email is not registered. Please check or register.');
      } else if (msg.toLowerCase().includes('mobile number not registered')) {
        setLoginError('This mobile number is not registered. Please check or register.');
      } else if (msg.toLowerCase().includes('incorrect password')) {
        setLoginError('Incorrect password. Please try again.');
      } else if (msg.toLowerCase().includes('suspended')) {
        setLoginError('Your account has been suspended. Contact support.');
      } else {
        setLoginError(msg || 'Login failed. Please check your credentials.');
      }
    }
  };

  const handleForgotPassword = () => {
    // Navigate to forgot password screen
    navigation.navigate('ForgotPassword');
  };

  const handleRegister = () => {
    navigation.navigate('Register');
  };

  const handleGuestLogin = () => {
    navigation.navigate('GuestLogin');
  };

  const handleDismissError = () => {
    dispatch(clearError());
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppStatusBar theme="dark" />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <VectorIcon name="arrow-back" size={24} color={COLORS.textLight} />
            </TouchableOpacity>
            <View style={styles.logoContainer}>
              <View style={styles.logo}>
                <Image
                  source={require('../../assets/logo.jpeg')}
                  style={styles.logoImage}
                  resizeMode="cover"
                />
              </View>
              <Text style={styles.logoText}>Quick Chat</Text>
            </View>
            <View style={styles.flagContainer}>
              <Text style={styles.flagIcon}>🇮🇳</Text>
              <Text style={styles.flagText}>Connecting India</Text>
            </View>
          </View>

          {/* Login Form */}
          <View style={styles.formContainer}>
            <View style={styles.formCard}>
              <Text style={styles.formTitle}>Welcome Back</Text>
              <Text style={styles.formSubtitle}>Sign in to your account</Text>

              {(loginError || error) && (
                <InlineAlert
                  type="error"
                  message={loginError || error}
                  onDismiss={() => { setLoginError(null); handleDismissError(); }}
                  dismissible={true}
                  style={styles.errorAlert}
                />
              )}

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Email or Mobile No.</Text>
                <Input
                  placeholder="Enter email or mobile number"
                  value={formData.emailOrMobile}
                  onChangeText={value =>
                    handleInputChange('emailOrMobile', value)
                  }
                  keyboardType="email-address"
                  autoCapitalize="none"
                  error={validationErrors.emailOrMobile}
                  style={styles.input}
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Password</Text>
                <Input
                  placeholder="Enter your password"
                  value={formData.password}
                  onChangeText={value => handleInputChange('password', value)}
                  secureTextEntry={!showPassword}
                  error={validationErrors.password}
                  style={styles.input}
                  rightIcon={
                    <TouchableOpacity
                      onPress={() => setShowPassword(!showPassword)}
                      style={styles.passwordToggle}
                    >
                      <VectorIcon
                        name={showPassword ? 'eye-off' : 'eye'}
                        size={20}
                        color={COLORS.textSecondary}
                        filled={false}
                      />
                    </TouchableOpacity>
                  }
                />
              </View>

              <TouchableOpacity
                style={styles.forgotPasswordButton}
                onPress={handleForgotPassword}
              >
                <Text style={styles.forgotPasswordText}>
                  Forgotten Password?
                </Text>
              </TouchableOpacity>

              <Button
                title={loading ? 'Signing In...' : 'Login'}
                onPress={handleLogin}
                disabled={loading}
                style={styles.loginButton}
                textStyle={styles.loginButtonText}
              />

              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>OR</Text>
                <View style={styles.dividerLine} />
              </View>

              <Button
                title="Continue as Guest"
                onPress={handleGuestLogin}
                variant="outline"
                style={styles.guestButton}
                textStyle={styles.guestButtonText}
              />

              <View style={styles.registerContainer}>
                <Text style={styles.registerText}>Don't have an account? </Text>
                <TouchableOpacity onPress={handleRegister}>
                  <Text style={styles.registerLink}>Register Now</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {loading && (
        <View style={styles.loadingOverlay}>
          <LoadingSpinner text="Signing you in..." />
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.webSecondary[900],
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },

  // Header
  header: {
    alignItems: 'center',
    marginBottom: SPACING.xxl,
  },
  backButton: {
    alignSelf: 'flex-start',
    padding: SPACING.xs,
    marginBottom: SPACING.sm,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  logo: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
    overflow: 'hidden',
  },
  logoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 40,
  },
  logoText: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    color: COLORS.textLight,
  },
  flagContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.full,
  },
  flagIcon: {
    fontSize: 20,
    marginRight: SPACING.sm,
  },
  flagText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textLight,
    fontWeight: '500',
  },

  // Form
  formContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  formCard: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.xxl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 12,
  },
  formTitle: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: SPACING.sm,
  },
  formSubtitle: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.xl,
  },
  errorAlert: {
    marginBottom: SPACING.lg,
  },

  // Inputs
  inputContainer: {
    marginBottom: SPACING.lg,
  },
  inputLabel: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  input: {
    backgroundColor: COLORS.webSecondary[50],
    borderColor: COLORS.webSecondary[200],
  },
  passwordToggle: {
    padding: SPACING.sm,
  },

  // Buttons
  forgotPasswordButton: {
    alignSelf: 'flex-end',
    marginBottom: SPACING.xl,
  },
  forgotPasswordText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.webPrimary[500],
    fontWeight: '500',
  },
  loginButton: {
    backgroundColor: COLORS.webPrimary[500],
    borderRadius: BORDER_RADIUS.lg,
    paddingVertical: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  loginButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
  },

  // Divider
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: SPACING.lg,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.webSecondary[200],
  },
  dividerText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginHorizontal: SPACING.md,
    fontWeight: '500',
  },

  // Guest button
  guestButton: {
    borderColor: COLORS.webPrimary[500],
    borderRadius: BORDER_RADIUS.lg,
    paddingVertical: SPACING.lg,
    marginBottom: SPACING.xl,
  },
  guestButtonText: {
    color: COLORS.webPrimary[500],
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },

  // Register
  registerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  registerText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  registerLink: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.webPrimary[500],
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

export default LoginScreenWebMatch;
