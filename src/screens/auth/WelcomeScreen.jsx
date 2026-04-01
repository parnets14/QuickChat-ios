import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  Image,
  Animated,
  TextInput,
  Dimensions,
  useWindowDimensions,
  KeyboardAvoidingView,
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
import InlineAlert from '../../components/common/InlineAlert';
import VectorIcon from '../../components/common/VectorIcon';
import NetworkTest from '../../components/debug/NetworkTest';
import { useTranslation } from 'react-i18next';

const WelcomeScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const loading = useSelector(selectAuthLoading);
  const error = useSelector(selectAuthError);
  const { width, height } = useWindowDimensions();

  // Responsive breakpoints
  const isSmallDevice = width < 375;
  const isTablet = width >= 768;
  const isLargeTablet = width >= 1024;

  const [formData, setFormData] = useState({
    emailOrMobile: '',
    password: '',
  });
  const [validationErrors, setValidationErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState(null);

  // Animation values
  const fadeAnim = useRef(new Animated.Value(1)).current; // Start visible
  const slideUpPromo = useRef(new Animated.Value(0)).current; // Start in position
  const slideUpLogin = useRef(new Animated.Value(0)).current; // Start in position
  const scaleIcon = useRef(new Animated.Value(1)).current; // Start at full scale
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;
  const iconFloat = useRef(new Animated.Value(0)).current; // For floating effect
  const iconRotate = useRef(new Animated.Value(0)).current; // For rotation
  const registerButtonScale = useRef(new Animated.Value(1)).current; // Separate for register button

  useEffect(() => {
    console.log('WelcomeScreen mounted');
    console.log('Navigation object:', navigation);
    setValidationErrors({});

    try {
      // Start animations
      Animated.parallel([
        // Fade in everything
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        // Slide up promo card
        Animated.spring(slideUpPromo, {
          toValue: 0,
          tension: 50,
          friction: 8,
          useNativeDriver: true,
        }),
        // Slide up login card with delay
        Animated.spring(slideUpLogin, {
          toValue: 0,
          tension: 50,
          friction: 8,
          delay: 200,
          useNativeDriver: true,
        }),
        // Scale icon
        Animated.spring(scaleIcon, {
          toValue: 1,
          tension: 50,
          friction: 5,
          delay: 300,
          useNativeDriver: true,
        }),
      ]).start();

      // Pulse animation for register button
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.05,
            duration: 1500,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1500,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // Shimmer animation for card overlay (using opacity with native driver)
      Animated.loop(
        Animated.sequence([
          Animated.timing(shimmerAnim, {
            toValue: 1,
            duration: 1500,
            useNativeDriver: true, // Now we can use native driver with opacity
          }),
          Animated.timing(shimmerAnim, {
            toValue: 0,
            duration: 1500,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // Floating animation for icon
      Animated.loop(
        Animated.sequence([
          Animated.timing(iconFloat, {
            toValue: -10,
            duration: 2000,
            useNativeDriver: true,
          }),
          Animated.timing(iconFloat, {
            toValue: 0,
            duration: 2000,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // Subtle rotation for icon
      Animated.loop(
        Animated.sequence([
          Animated.timing(iconRotate, {
            toValue: 1,
            duration: 3000,
            useNativeDriver: true,
          }),
          Animated.timing(iconRotate, {
            toValue: 0,
            duration: 3000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } catch (error) {
      console.error('Animation error:', error);
    }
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

    // Animate button press
    Animated.sequence([
      Animated.timing(buttonScale, {
        toValue: 0.95,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(buttonScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();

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

  const handleRegister = () => {
    try {
      console.log('Navigating to Register screen...');
      
      // Animate button press with better feedback
      Animated.sequence([
        Animated.spring(registerButtonScale, {
          toValue: 0.92,
          tension: 300,
          friction: 10,
          useNativeDriver: true,
        }),
        Animated.spring(registerButtonScale, {
          toValue: 1,
          tension: 300,
          friction: 10,
          useNativeDriver: true,
        }),
      ]).start(() => {
        // Navigate after animation completes
        if (navigation && typeof navigation.navigate === 'function') {
          setTimeout(() => {
            navigation.navigate('Register');
          }, 100);
        } else {
          console.error('Navigation object is not available or invalid');
        }
      });
    } catch (error) {
      console.error('Error navigating to Register:', error);
    }
  };
  
  const handleGuestLogin = () => {
    try {
      console.log('Navigating to GuestLogin screen...');
      if (navigation && typeof navigation.navigate === 'function') {
        navigation.navigate('GuestLogin');
      } else {
        console.error('Navigation object is not available or invalid');
      }
    } catch (error) {
      console.error('Error navigating to GuestLogin:', error);
    }
  };
  
  const handleForgotPassword = () => {
    try {
      console.log('Navigating to ForgotPassword screen...');
      if (navigation && typeof navigation.navigate === 'function') {
        navigation.navigate('ForgotPassword');
      } else {
        console.error('Navigation object is not available or invalid');
      }
    } catch (error) {
      console.error('Error navigating to ForgotPassword:', error);
    }
  };

  const handleErrorDismiss = () => {
    dispatch(clearError());
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <AppStatusBar theme="primary" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Registration Promotion Card */}
        <Animated.View 
          style={[
            styles.registerPromoCard,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideUpPromo }],
            },
          ]}
        >
          {/* Shimmer overlay effect */}
          <Animated.View 
            style={[
              styles.shimmerOverlay,
              {
                opacity: shimmerAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.3, 0.6],
                }),
              },
            ]}
          />
          
          {/* Animated Icon with floating and rotation */}
          <Animated.View 
            style={[
              styles.registerIconContainer,
              {
                transform: [
                  { scale: scaleIcon },
                  { translateY: iconFloat },
                  { 
                    rotate: iconRotate.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0deg', '5deg'],
                    })
                  },
                ],
              },
            ]}
          >
            <VectorIcon name="person-add" size={32} color="#FFFFFF" />
          </Animated.View>
          
          <Text style={styles.registerPromoTitle}>
            Register Chat and Start Earning
          </Text>
          <Text style={styles.registerPromoSubtitle}>
            Share your expertise and start earning today
          </Text>
           
          {/* Register Button with separate animation */}
          <Animated.View 
            style={{ 
              transform: [
                { scale: pulseAnim },
                { scale: registerButtonScale }
              ] 
            }}
          >
            <TouchableOpacity
              style={styles.registerPromoButton}
              onPress={handleRegister}
              activeOpacity={0.9}
            >
              <Text style={styles.registerPromoButtonText}>Register Now</Text>
              <VectorIcon name="arrow-forward" size={18} color={COLORS.primary} />
            </TouchableOpacity>
          </Animated.View>
        </Animated.View>

        {/* Login Card */}
        <Animated.View 
          style={[
            styles.loginCard,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideUpLogin }],
            },
          ]}
        >
          {/* Logo */}
          <View style={styles.logoSection}>
            <Animated.View 
              style={[
                styles.logoContainer,
                {
                  transform: [{ scale: scaleIcon }],
                },
              ]}
            >
              <Image
                source={require('../../assets/logo.jpeg')}
                style={styles.logoImage}
                resizeMode="cover"
              />
            </Animated.View>
            {/* <Text style={styles.logoText}>QUICKCHAT</Text> */}
          </View>

          <Text style={styles.loginSubtitle}>
            Connect instantly with verified advisers
          </Text>

          {(loginError || error) && (
            <InlineAlert
              type="error"
              message={loginError || error}
              style={styles.errorAlert}
              onDismiss={() => { setLoginError(null); handleErrorDismiss(); }}
            />
          )}

          {/* Form */}
          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <View style={styles.inputLabelRow}>
                <VectorIcon name="call" size={18} color={COLORS.primary} />
                <Text style={styles.inputLabel}>Mobile or Email</Text>
              </View>
              <View style={[
                styles.inputWrapper,
                validationErrors.emailOrMobile && styles.inputWrapperError
              ]}>
                <VectorIcon name="mail" size={18} color="#9CA3AF" style={styles.inputIcon} />
                <TextInput
                  placeholder="Enter your Email Id"
                  placeholderTextColor="#9CA3AF"
                  value={formData.emailOrMobile}
                  onChangeText={value => handleInputChange('emailOrMobile', value)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  style={styles.inputField}
                />
              </View>
              {validationErrors.emailOrMobile && (
                <Text style={styles.errorText}>{validationErrors.emailOrMobile}</Text>
              )}
            </View>

            <View style={styles.inputGroup}>
              <View style={styles.inputLabelRow}>
                <VectorIcon name="shield-checkmark" size={18} color={COLORS.primary} />
                <Text style={styles.inputLabel}>Password</Text>
              </View>
              <View style={[
                styles.inputWrapper,
                validationErrors.password && styles.inputWrapperError
              ]}>
                <VectorIcon name="lock-closed" size={18} color="#9CA3AF" style={styles.inputIcon} />
                <TextInput
                  placeholder="Enter your password"
                  placeholderTextColor="#9CA3AF"
                  value={formData.password}
                  onChangeText={value => handleInputChange('password', value)}
                  secureTextEntry={!showPassword}
                  style={styles.inputField}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(v => !v)}
                  style={styles.eyeButton}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <VectorIcon
                    name={showPassword ? 'eye-off' : 'eye'}
                    size={20}
                    color="#9CA3AF"
                  />
                </TouchableOpacity>
              </View>
              {validationErrors.password && (
                <Text style={styles.errorText}>{validationErrors.password}</Text>
              )}
            </View>

            {/* Login Button */}
            <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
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
            </Animated.View>

            {/* Forgot Password */}
            <TouchableOpacity
              style={styles.forgotPasswordButton}
              onPress={handleForgotPassword}
            >
              <Text style={styles.forgotPasswordText}>
                Forgotten Password? →
              </Text>
            </TouchableOpacity>

            {/* Continue as Guest */}
            <TouchableOpacity
              style={styles.continueGuestButton}
              onPress={handleGuestLogin}
              activeOpacity={0.8}
            >
              <VectorIcon name="person" size={18} color="#6B7280" />
              <Text style={styles.continueGuestButtonText}>
                Continue as Guest
              </Text>
            </TouchableOpacity>

            {/* Terms and Privacy Links */}
            <View style={styles.legalLinksContainer}>
              <Text style={styles.legalText}>By continuing, you agree to our</Text>
              <View style={styles.legalLinks}>
                <TouchableOpacity
                  onPress={() => navigation.navigate('TermsOfService')}
                  activeOpacity={0.7}
                >
                  <Text style={styles.legalLink}>Terms of Service</Text>
                </TouchableOpacity>
                <Text style={styles.legalSeparator}> and </Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate('PrivacyPolicy')}
                  activeOpacity={0.7}
                >
                  <Text style={styles.legalLink}>Privacy Policy</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Animated.View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.primary,
  },

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.lg,
  },

  scrollContentTablet: {
    paddingHorizontal: SPACING.xl * 2,
    paddingVertical: SPACING.xl,
  },

  scrollContentLargeTablet: {
    paddingHorizontal: SPACING.xl * 4,
  },

  contentWrapper: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },

  contentWrapperTablet: {
    maxWidth: 600,
  },

  contentWrapperLargeTablet: {
    maxWidth: 700,
  },

  // Registration Promotion Card
  registerPromoCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xl * 1.5,
    alignItems: 'center',
    marginBottom: SPACING.lg,
    overflow: 'hidden',
  },

  shimmerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: BORDER_RADIUS.xl,
  },

  registerIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },

  registerPromoTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: SPACING.xs,
  },

  registerPromoSubtitle: {
    fontSize: FONT_SIZES.md,
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },

  registerPromoButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.lg,
    paddingVertical: 14,
    paddingHorizontal: SPACING.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },

  registerPromoButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.primary,
  },

  // Login Card
  loginCard: {
    backgroundColor: '#F3F4F6',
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
    marginBottom: SPACING.md,
  },

  logoContainer: {
    width: 80,
    height: 80,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },

  logoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
  },

  logoText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    letterSpacing: 1,
  },

  loginSubtitle: {
    fontSize: FONT_SIZES.md,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: SPACING.lg,
    fontWeight: '500',
  },

  // Form
  form: {
    width: '100%',
  },

  inputGroup: {
    marginBottom: SPACING.md,
  },

  inputLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    marginBottom: SPACING.xs,
  },

  inputLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: '#374151',
  },

  inputWrapper: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },

  inputWrapperError: {
    borderColor: '#EF4444',
  },

  inputIcon: {
    marginRight: SPACING.sm,
  },
  eyeButton: {
    padding: 4,
    marginLeft: SPACING.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },

  inputField: {
    flex: 1,
    paddingVertical: 14,
    fontSize: FONT_SIZES.md,
    color: '#1F2937',
  },

  errorText: {
    fontSize: FONT_SIZES.sm,
    color: '#EF4444',
    marginTop: SPACING.xs,
    marginLeft: SPACING.xs,
  },

  // Login Button
  loginButton: {
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.md,
    paddingVertical: 14,
    marginTop: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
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
    color: COLORS.primary,
    fontWeight: '600',
  },

  // Continue as Guest Button
  continueGuestButton: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D1D5DB',
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.md,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },

  continueGuestButtonText: {
    color: '#6B7280',
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },

  // Legal Links
  legalLinksContainer: {
    marginTop: SPACING.lg,
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
  },

  legalText: {
    fontSize: FONT_SIZES.xs,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: SPACING.xs,
  },

  legalLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },

  legalLink: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },

  legalSeparator: {
    fontSize: FONT_SIZES.xs,
    color: '#6B7280',
  },

  // Error Alert
  errorAlert: {
    marginBottom: SPACING.md,
  },

  // Responsive Styles - Small Devices
  registerPromoCardSmall: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.lg,
  },

  registerIconContainerSmall: {
    width: 56,
    height: 56,
  },

  registerPromoTitleSmall: {
    fontSize: 18,
  },

  registerPromoSubtitleSmall: {
    fontSize: FONT_SIZES.sm,
  },

  registerPromoButtonSmall: {
    paddingVertical: 12,
    paddingHorizontal: SPACING.lg,
  },

  loginCardSmall: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.lg,
  },

  logoContainerSmall: {
    width: 70,
    height: 70,
  },

  logoTextSmall: {
    fontSize: 16,
  },

  loginSubtitleSmall: {
    fontSize: FONT_SIZES.sm,
  },

  // Responsive Styles - Tablets
  registerPromoCardTablet: {
    paddingHorizontal: SPACING.xl * 1.5,
    paddingVertical: SPACING.xl * 2,
  },

  registerIconContainerTablet: {
    width: 80,
    height: 80,
    borderRadius: 20,
  },

  registerPromoTitleTablet: {
    fontSize: 26,
  },

  registerPromoSubtitleTablet: {
    fontSize: FONT_SIZES.lg,
  },

  registerPromoButtonTablet: {
    paddingVertical: 16,
    paddingHorizontal: SPACING.xl * 1.5,
  },

  registerPromoButtonTextTablet: {
    fontSize: FONT_SIZES.lg,
  },

  loginCardTablet: {
    paddingHorizontal: SPACING.xl * 1.5,
    paddingVertical: SPACING.xl * 1.5,
  },

  logoContainerTablet: {
    width: 100,
    height: 100,
    borderRadius: 20,
  },

  logoTextTablet: {
    fontSize: 22,
  },

  loginSubtitleTablet: {
    fontSize: FONT_SIZES.lg,
  },

  inputLabelTablet: {
    fontSize: FONT_SIZES.lg,
  },

  inputWrapperTablet: {
    paddingHorizontal: SPACING.lg,
  },

  inputFieldTablet: {
    paddingVertical: 16,
    fontSize: FONT_SIZES.lg,
  },

  loginButtonTablet: {
    paddingVertical: 16,
  },

  loginButtonTextTablet: {
    fontSize: FONT_SIZES.lg,
  },

  forgotPasswordTextTablet: {
    fontSize: FONT_SIZES.md,
  },

  continueGuestButtonTablet: {
    paddingVertical: 16,
  },

  continueGuestButtonTextTablet: {
    fontSize: FONT_SIZES.lg,
  },
});

export default WelcomeScreen;
