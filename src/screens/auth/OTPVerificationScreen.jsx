import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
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
import { validateOTP } from '../../utils/validation';
import {
  verifyOTP,
  registerUser,
  sendOTP,
  sendGuestOTP,
  registerGuest,
  loginGuest,
} from '../../store/actions/authActions';
import {
  selectAuthLoading,
  selectAuthError,
} from '../../store/slices/authSlice';
import AppStatusBar from '../../utils/statusBar';

// Import components
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Alert from '../../components/common/Alert';
import { useTranslation } from 'react-i18next';

const OTPVerificationScreen = ({ route, navigation }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const loading = useSelector(selectAuthLoading);
  const error = useSelector(selectAuthError);

  const { type, mobile, email, userData, purpose, guestData } = route.params;

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [otpError, setOtpError] = useState('');
  const [resendTimer, setResendTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [showAlert, setShowAlert] = useState(false);
  const [alertConfig, setAlertConfig] = useState({});
  const [developmentOtp, setDevelopmentOtp] = useState(''); // Store development OTP

  const otpInputs = useRef([]);

  // Extract development OTP from route params
  useEffect(() => {
    if (route.params?.dummyOtp) {
      console.log('🎯 DEBUG: Development OTP received:', route.params.dummyOtp);
      setDevelopmentOtp(route.params.dummyOtp);
    }
  }, [route.params]);

  useEffect(() => {
    const timer = setInterval(() => {
      setResendTimer(prev => {
        if (prev <= 1) {
          setCanResend(true);
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const handleOtpChange = (index, value) => {
    // Only allow numbers
    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Clear error when user starts typing
    if (otpError) {
      setOtpError('');
    }

    // Auto focus next input
    if (value && index < 5) {
      otpInputs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (index, key) => {
    if (key === 'Backspace' && !otp[index] && index > 0) {
      otpInputs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOTP = async () => {
    const otpString = otp.join('');
    const otpValidation = validateOTP(otpString);

    if (otpValidation) {
      setOtpError(otpValidation);
      return;
    }

    try {
      if (type === 'register') {
        console.log('🔍 DEBUG: Verifying OTP and registering user...');
        console.log('🔍 DEBUG: User data to register:', userData);

        // First verify OTP
        await dispatch(
          verifyOTP({
            mobile,
            email,
            otp: otpString,
            purpose: purpose || 'registration',
          }),
        ).unwrap();

        console.log(
          '🔍 DEBUG: OTP verified successfully, now registering user...',
        );

        // Then register user
        const registrationResult = await dispatch(
          registerUser(userData),
        ).unwrap();
        console.log('🔍 DEBUG: Registration completed:', registrationResult);
      } else if (type === 'guest') {
        // For guest, register or login based on purpose
        if (purpose === 'registration') {
          await dispatch(
            registerGuest({
              name: guestData.name,
              mobile: guestData.mobile,
              description: guestData.description,
              otp: otpString,
            }),
          ).unwrap();
        } else {
          await dispatch(
            loginGuest({
              mobile,
              otp: otpString,
            }),
          ).unwrap();
        }
      }

      // Navigation will be handled automatically by AppNavigator
    } catch (error) {
      setAlertConfig({
        type: 'error',
        title: 'Verification Failed',
        message: error || 'Invalid OTP. Please try again.',
      });
      setShowAlert(true);
    }
  };

  const handleResendOTP = async () => {
    if (!canResend) return;

    try {
      if (type === 'guest') {
        await dispatch(
          sendGuestOTP({
            mobile,
            purpose: purpose || 'registration',
          }),
        ).unwrap();
      } else {
        await dispatch(
          sendOTP({
            mobile,
            email,
            purpose: purpose || 'registration',
          }),
        ).unwrap();
      }

      setResendTimer(60);
      setCanResend(false);
      setOtp(['', '', '', '', '', '']);

      setAlertConfig({
        type: 'success',
        title: 'OTP Sent',
        message: 'A new OTP has been sent to your mobile number.',
      });
      setShowAlert(true);
    } catch (error) {
      setAlertConfig({
        type: 'error',
        title: 'Resend Failed',
        message: error || 'Failed to resend OTP. Please try again.',
      });
      setShowAlert(true);
    }
  };

  const handleGoBack = () => {
    navigation.goBack();
  };

  const formatTimer = seconds => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <SafeAreaView style={styles.container}>
      <AppStatusBar theme="light" />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <View style={styles.content}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <Image
                source={require('../../assets/logo.jpeg')}
                style={styles.logoImage}
                resizeMode="cover"
              />
            </View>
            <Text style={styles.title}>Verify OTP</Text>
            <Text style={styles.subtitle}>
              We've sent a 6-digit code to{'\n'}
              <Text style={styles.phoneNumber}>+91 {mobile}</Text>
            </Text>

            {/* Development OTP Display */}
            {developmentOtp && (
              <Text style={styles.developmentOtp}>
                Development OTP: {developmentOtp}
              </Text>
            )}
          </View>

          {/* OTP Input */}
          <View style={styles.otpContainer}>
            <View style={styles.otpInputContainer}>
              {otp.map((digit, index) => (
                <TextInput
                  key={index}
                  ref={ref => (otpInputs.current[index] = ref)}
                  style={[
                    styles.otpInput,
                    digit && styles.otpInputFilled,
                    otpError && styles.otpInputError,
                  ]}
                  value={digit}
                  onChangeText={value => handleOtpChange(index, value)}
                  onKeyPress={({ nativeEvent }) =>
                    handleKeyPress(index, nativeEvent.key)
                  }
                  keyboardType="numeric"
                  maxLength={1}
                  textAlign="center"
                  selectTextOnFocus
                />
              ))}
            </View>

            {otpError && <Text style={styles.errorText}>{otpError}</Text>}
          </View>

          {/* Timer and Resend */}
          <View style={styles.resendContainer}>
            {!canResend ? (
              <Text style={styles.timerText}>
                Resend OTP in {formatTimer(resendTimer)}
              </Text>
            ) : (
              <TouchableOpacity onPress={handleResendOTP}>
                <Text style={styles.resendText}>Resend OTP</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Verify Button */}
          <Button
            title="Verify OTP"
            onPress={handleVerifyOTP}
            loading={loading}
            style={styles.verifyButton}
          />

          {/* Back Button */}
          <TouchableOpacity style={styles.backButton} onPress={handleGoBack}>
            <Text style={styles.backButtonText}>Change Mobile Number</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Loading Overlay */}
      {loading && <LoadingSpinner overlay text="Verifying OTP..." />}

      {/* Alert */}
      <Alert
        visible={showAlert}
        type={alertConfig.type}
        title={alertConfig.title}
        message={alertConfig.message}
        onClose={() => setShowAlert(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xl,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: SPACING.xxl,
  },
  logoContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.lg,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    overflow: 'hidden',
  },
  logoImage: {
    width: '100%',
    height: '100%',
    borderRadius: 40,
  },
  title: {
    fontSize: FONT_SIZES.xxxl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  subtitle: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  phoneNumber: {
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  developmentOtp: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
    color: '#FF6B35',
    textAlign: 'center',
    marginTop: SPACING.sm,
    backgroundColor: '#FFF3E0',
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: '#FFB74D',
  },
  otpContainer: {
    marginBottom: SPACING.xl,
  },
  otpInputContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  otpInput: {
    width: 45,
    height: 55,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderRadius: BORDER_RADIUS.lg,
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    backgroundColor: COLORS.surface,
  },
  otpInputFilled: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary + '10',
  },
  otpInputError: {
    borderColor: COLORS.error,
  },
  errorText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.error,
    textAlign: 'center',
    marginTop: SPACING.sm,
  },
  resendContainer: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  timerText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  resendText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '600',
  },
  verifyButton: {
    marginBottom: SPACING.lg,
  },
  backButton: {
    alignSelf: 'center',
    padding: SPACING.sm,
  },
  backButtonText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textDecorationLine: 'underline',
  },
});

export default OTPVerificationScreen;
