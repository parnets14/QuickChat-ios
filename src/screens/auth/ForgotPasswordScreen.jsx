import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS } from '../../config/constants';
import { API_BASE_URL } from '../../config/api';
import Input from '../../components/common/Input';
import VectorIcon from '../../components/common/VectorIcon';
import AppStatusBar from '../../utils/statusBar';

// Steps: email → security → otp → password
const ForgotPasswordScreen = ({ navigation }) => {
  const [step, setStep] = useState('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [email, setEmail] = useState('');
  const [securityQuestion, setSecurityQuestion] = useState('');
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [otp, setOtp] = useState('');
  const [otpTimer, setOtpTimer] = useState(0);
  const [dummyOtp, setDummyOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const startTimer = () => {
    setOtpTimer(60);
    const interval = setInterval(() => {
      setOtpTimer(prev => {
        if (prev <= 1) { clearInterval(interval); return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  const post = async (endpoint, body) => {
    const res = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || data.error || 'Something went wrong');
    return data;
  };

  // Step 1: get security question by email
  const handleGetQuestion = async () => {
    if (!email.trim()) { setError('Please enter your email'); return; }
    setError(''); setLoading(true);
    try {
      const data = await post('/auth/get-security-question', { email: email.trim() });
      setSecurityQuestion(data.data.securityQuestion);
      setStep('security');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 2: verify answer → sends OTP
  const handleVerifyAnswer = async () => {
    if (!securityAnswer.trim()) { setError('Please enter your answer'); return; }
    setError(''); setLoading(true);
    try {
      const data = await post('/auth/verify-security-question', {
        email: email.trim(),
        securityAnswer: securityAnswer.trim(),
      });
      setSuccess('OTP sent to your email');
      if (data.dummyOtp) {
        setDummyOtp(data.dummyOtp);
        setTimeout(() => setOtp(data.dummyOtp), 500);
      }
      setStep('otp');
      startTimer();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 3: verify OTP
  const handleVerifyOtp = async () => {
    if (otp.length !== 6) { setError('Enter the 6-digit OTP'); return; }
    setError(''); setLoading(true);
    try {
      await post('/auth/verify-reset-otp', { email: email.trim(), otp });
      setSuccess('OTP verified. Set your new password.');
      setStep('password');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP
  const handleResend = async () => {
    setError(''); setLoading(true);
    try {
      const data = await post('/auth/verify-security-question', {
        email: email.trim(),
        securityAnswer: securityAnswer.trim(),
      });
      setSuccess('OTP resent to your email');
      if (data.dummyOtp) {
        setDummyOtp(data.dummyOtp);
        setTimeout(() => setOtp(data.dummyOtp), 500);
      }
      startTimer();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 4: reset password
  const handleResetPassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      setError('Password must be at least 6 characters'); return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match'); return;
    }
    setError(''); setLoading(true);
    try {
      await post('/auth/reset-password', {
        email: email.trim(),
        otp,
        newPassword,
      });
      setSuccess('Password reset successfully!');
      setTimeout(() => navigation.navigate('Login'), 1500);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const stepTitles = {
    email: 'Forgot Password',
    security: 'Security Question',
    otp: 'Verify OTP',
    password: 'New Password',
  };

  const stepOrder = ['email', 'security', 'otp', 'password'];
  const currentIndex = stepOrder.indexOf(step);

  return (
    <SafeAreaView style={styles.container}>
      <AppStatusBar />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          {/* Header */}
          <TouchableOpacity style={styles.backBtn} onPress={() => {
            if (step === 'email') navigation.goBack();
            else setStep(stepOrder[currentIndex - 1]);
          }}>
            <VectorIcon name="arrow-left" type="Feather" size={22} color={COLORS.primary} />
          </TouchableOpacity>

          {/* Step dots */}
          <View style={styles.dotsRow}>
            {stepOrder.map((s, i) => (
              <View key={s} style={[
                styles.dot,
                i === currentIndex && styles.dotActive,
                i < currentIndex && styles.dotDone,
              ]} />
            ))}
          </View>

          {/* Icon */}
          <View style={styles.iconWrap}>
            <VectorIcon
              name={step === 'password' ? 'lock' : step === 'otp' ? 'shield' : 'key'}
              type="Feather"
              size={32}
              color="#fff"
            />
          </View>

          <Text style={styles.title}>{stepTitles[step]}</Text>

          {/* Alerts */}
          {!!error && (
            <View style={styles.alertError}>
              <VectorIcon name="alert-circle" type="Feather" size={16} color="#dc2626" />
              <Text style={styles.alertErrorText}>{error}</Text>
            </View>
          )}
          {!!success && (
            <View style={styles.alertSuccess}>
              <VectorIcon name="check-circle" type="Feather" size={16} color="#16a34a" />
              <Text style={styles.alertSuccessText}>{success}</Text>
            </View>
          )}

          {/* Step 1: Email */}
          {step === 'email' && (
            <View style={styles.form}>
              <Text style={styles.subtitle}>Enter your registered email address</Text>
              <Input
                label="Email Address"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="you@example.com"
                leftIcon={<VectorIcon name="mail" type="Feather" size={18} color={COLORS.textSecondary} />}
              />
              <TouchableOpacity style={styles.btn} onPress={handleGetQuestion} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Continue</Text>}
              </TouchableOpacity>
            </View>
          )}

          {/* Step 2: Security Question */}
          {step === 'security' && (
            <View style={styles.form}>
              <View style={styles.questionBox}>
                <Text style={styles.questionLabel}>Your Security Question:</Text>
                <Text style={styles.questionText}>{securityQuestion}</Text>
              </View>
              <Input
                label="Your Answer"
                value={securityAnswer}
                onChangeText={setSecurityAnswer}
                placeholder="Enter your answer"
                autoCapitalize="none"
                leftIcon={<VectorIcon name="shield" type="Feather" size={18} color={COLORS.textSecondary} />}
              />
              <Text style={styles.hint}>Answer is case-insensitive</Text>
              <TouchableOpacity style={styles.btn} onPress={handleVerifyAnswer} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Verify Answer</Text>}
              </TouchableOpacity>
            </View>
          )}

          {/* Step 3: OTP */}
          {step === 'otp' && (
            <View style={styles.form}>
              <Text style={styles.subtitle}>OTP sent to {email}</Text>
              {!!dummyOtp && (
                <Text style={styles.devOtp}>Dev OTP: {dummyOtp}</Text>
              )}
              <Input
                label="Enter OTP"
                value={otp}
                onChangeText={v => setOtp(v.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="000000"
                style={styles.otpInput}
              />
              <View style={styles.resendRow}>
                {otpTimer > 0 ? (
                  <Text style={styles.timerText}>Resend in <Text style={styles.timerBold}>{otpTimer}s</Text></Text>
                ) : (
                  <TouchableOpacity onPress={handleResend} disabled={loading}>
                    <Text style={styles.resendText}>Resend OTP</Text>
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity style={[styles.btn, otp.length !== 6 && styles.btnDisabled]} onPress={handleVerifyOtp} disabled={loading || otp.length !== 6}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Verify OTP</Text>}
              </TouchableOpacity>
            </View>
          )}

          {/* Step 4: New Password */}
          {step === 'password' && (
            <View style={styles.form}>
              <Text style={styles.subtitle}>Set your new password</Text>
              <Input
                label="New Password"
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showPassword}
                placeholder="Min. 6 characters"
                leftIcon={<VectorIcon name="lock" type="Feather" size={18} color={COLORS.textSecondary} />}
                rightIcon={
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                    <VectorIcon name={showPassword ? 'eye-off' : 'eye'} type="Feather" size={18} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                }
              />
              <Input
                label="Confirm Password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirm}
                placeholder="Repeat password"
                leftIcon={<VectorIcon name="lock" type="Feather" size={18} color={COLORS.textSecondary} />}
                rightIcon={
                  <TouchableOpacity onPress={() => setShowConfirm(!showConfirm)}>
                    <VectorIcon name={showConfirm ? 'eye-off' : 'eye'} type="Feather" size={18} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                }
              />
              <TouchableOpacity style={styles.btn} onPress={handleResetPassword} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Reset Password</Text>}
              </TouchableOpacity>
            </View>
          )}

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background || '#f8fafc' },
  scroll: { flexGrow: 1, padding: SPACING.lg || 20 },
  backBtn: { marginBottom: SPACING.md || 16 },
  dotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: SPACING.lg || 20 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#d1d5db' },
  dotActive: { width: 24, backgroundColor: COLORS.primary || '#6366f1' },
  dotDone: { backgroundColor: (COLORS.primary || '#6366f1') + '88' },
  iconWrap: {
    width: 64, height: 64, borderRadius: 16,
    backgroundColor: COLORS.primary || '#6366f1',
    alignSelf: 'center', alignItems: 'center', justifyContent: 'center',
    marginBottom: SPACING.md || 16,
  },
  title: {
    fontSize: FONT_SIZES.xl || 22, fontWeight: '700',
    color: COLORS.text || '#111827', textAlign: 'center',
    marginBottom: SPACING.xl || 24,
  },
  subtitle: {
    fontSize: FONT_SIZES.sm || 14, color: COLORS.textSecondary || '#6b7280',
    textAlign: 'center', marginBottom: SPACING.lg || 20,
  },
  form: { gap: SPACING.md || 16 },
  btn: {
    backgroundColor: COLORS.primary || '#6366f1',
    paddingVertical: 14, borderRadius: BORDER_RADIUS.lg || 12,
    alignItems: 'center', marginTop: SPACING.sm || 8,
  },
  btnDisabled: { opacity: 0.5 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: FONT_SIZES.md || 16 },
  alertError: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca',
    borderRadius: BORDER_RADIUS.md || 8, padding: 12, marginBottom: 8,
  },
  alertErrorText: { color: '#dc2626', fontSize: FONT_SIZES.sm || 14, flex: 1 },
  alertSuccess: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#f0fdf4', borderWidth: 1, borderColor: '#bbf7d0',
    borderRadius: BORDER_RADIUS.md || 8, padding: 12, marginBottom: 8,
  },
  alertSuccessText: { color: '#16a34a', fontSize: FONT_SIZES.sm || 14, flex: 1 },
  questionBox: {
    backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe',
    borderRadius: BORDER_RADIUS.md || 8, padding: 14,
  },
  questionLabel: { fontSize: FONT_SIZES.xs || 12, color: '#3b82f6', fontWeight: '600', marginBottom: 4 },
  questionText: { fontSize: FONT_SIZES.md || 16, color: '#1e40af', fontWeight: '700' },
  hint: { fontSize: FONT_SIZES.xs || 12, color: COLORS.textSecondary || '#6b7280', marginTop: -8 },
  devOtp: { fontSize: FONT_SIZES.xs || 12, color: '#d97706', textAlign: 'center' },
  otpInput: { textAlign: 'center', fontSize: 24, letterSpacing: 8, fontWeight: '700' },
  resendRow: { alignItems: 'center' },
  timerText: { fontSize: FONT_SIZES.sm || 14, color: COLORS.textSecondary || '#6b7280' },
  timerBold: { fontWeight: '700', color: COLORS.primary || '#6366f1' },
  resendText: { fontSize: FONT_SIZES.sm || 14, color: COLORS.primary || '#6366f1', fontWeight: '600' },
});

export default ForgotPasswordScreen;
