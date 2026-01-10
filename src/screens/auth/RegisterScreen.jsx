import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import { validateForm } from '../../utils/validation';
import { sendOTP } from '../../store/actions/authActions';
import {
  selectAuthLoading,
  selectAuthError,
} from '../../store/slices/authSlice';

// Import components
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Alert from '../../components/common/Alert';
import VectorIcon from '../../components/common/VectorIcon';
import DatePicker from '../../components/common/DatePicker';
import Dropdown from '../../components/common/Dropdown';

// Import location data
import {
  countries,
  getStatesForCountry,
  getCitiesForState,
  getCountryByCode,
  getStateByCode,
} from '../../data/locationData';

const RegisterScreen = ({ navigation }) => {
  const dispatch = useDispatch();
  const loading = useSelector(selectAuthLoading);
  const error = useSelector(selectAuthError);

  const [formData, setFormData] = useState({
    // Basic Info
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    confirmPassword: '',

    // Personal Details
    dateOfBirth: '',
    gender: '',
    place: {
      village: '',
      city: '',
      state: '',
      country: 'India',
    },

    // Professional Details
    profession: '',
    education: '',
    hobbiesSkills: '',
    languagesKnown: '',
    bio: '',

    // Service Provider Details
    consultationModes: {
      chat: true,
      audio: true,
      video: true,
    },
    rates: {
      chargeType: 'per-minute',
      callRate: 0,
    },

    // Documents
    aadharNumber: '',

    // Bank Details
    bankDetails: {
      accountNumber: '',
      ifscCode: '',
      accountHolderName: '',
      bankName: '',
    },
  });
  const [currentStep, setCurrentStep] = useState(1);
  const [errors, setErrors] = useState({});
  const [showAlert, setShowAlert] = useState(false);
  const [alertConfig, setAlertConfig] = useState({});

  // Location dropdown states
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [selectedState, setSelectedState] = useState(null);
  const [selectedCity, setSelectedCity] = useState(null);

  // Initialize location dropdowns with default country (India)
  React.useEffect(() => {
    if (formData.place.country && !selectedCountry) {
      const defaultCountry = countries.find(
        c => c.name === formData.place.country,
      );
      if (defaultCountry) {
        setSelectedCountry(defaultCountry);
      }
    }
  }, [formData.place.country, selectedCountry]);

  // Debug effect to log state changes
  React.useEffect(() => {
    console.log('🔍 Location state changed:', {
      selectedCountry: selectedCountry?.label,
      selectedState: selectedState?.label,
      selectedCity: selectedCity?.label,
    });
  }, [selectedCountry, selectedState, selectedCity]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));

    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: null,
      }));
    }
  };

  const handleRegister = async () => {
    // Validate form
    const validation = validateForm({
      fullName: { type: 'name', value: formData.fullName },
      email: { type: 'email', value: formData.email },
      mobile: { type: 'mobile', value: formData.mobile },
      password: { type: 'password', value: formData.password },
      confirmPassword: {
        type: 'confirmPassword',
        value: formData.confirmPassword,
        compareWith: formData.password,
      },
    });

    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    try {
      await dispatch(
        sendOTP({
          mobile: formData.mobile,
          email: formData.email.trim().toLowerCase(),
          purpose: 'registration',
        }),
      ).unwrap();

      // Navigate to OTP verification with form data
      navigation.navigate('OTPVerification', {
        type: 'register',
        mobile: formData.mobile,
        email: formData.email.trim().toLowerCase(),
        purpose: 'registration',
        userData: {
          fullName: formData.fullName.trim(),
          email: formData.email.trim().toLowerCase(),
          mobile: formData.mobile,
          password: formData.password,
        },
      });
    } catch (error) {
      setAlertConfig({
        type: 'error',
        title: 'Registration Failed',
        message: error || 'Failed to send OTP. Please try again.',
      });
      setShowAlert(true);
    }
  };

  const handleLogin = () => {
    navigation.navigate('Login');
  };

  const handleGuestLogin = () => {
    navigation.navigate('GuestLogin');
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <Text style={styles.logoText}>QC</Text>
            </View>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>Join QuickChat today</Text>
          </View>

          {/* Multi-Step Form */}
          <View style={styles.form}>
            {/* Step Indicator */}
            <View style={styles.stepIndicator}>
              <Text style={styles.stepText}>Step {currentStep} of 4</Text>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${(currentStep / 4) * 100}%` },
                  ]}
                />
              </View>
            </View>

            {/* Step 1: Basic Information */}
            {currentStep === 1 && (
              <View style={styles.stepContainer}>
                <Text style={styles.stepTitle}>Basic Information</Text>

                <Input
                  label="Full Name"
                  placeholder="Enter your full name"
                  value={formData.fullName}
                  onChangeText={value => handleInputChange('fullName', value)}
                  error={errors.fullName}
                  autoCapitalize="words"
                  leftIcon={<VectorIcon name="person" size={18} color="#666" />}
                />

                <Input
                  label="Email Address"
                  placeholder="Enter your email"
                  value={formData.email}
                  onChangeText={value => handleInputChange('email', value)}
                  error={errors.email}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  leftIcon={<VectorIcon name="mail" size={18} color="#666" />}
                />

                <Input
                  label="Mobile Number"
                  placeholder="Enter your mobile number"
                  value={formData.mobile}
                  onChangeText={value => handleInputChange('mobile', value)}
                  error={errors.mobile}
                  keyboardType="phone-pad"
                  maxLength={10}
                  leftIcon={<VectorIcon name="call" size={18} color="#666" />}
                />

                <DatePicker
                  label="Date of Birth"
                  placeholder="Select your date of birth"
                  value={formData.dateOfBirth}
                  onDateChange={value =>
                    handleInputChange('dateOfBirth', value)
                  }
                  error={errors.dateOfBirth}
                  minAge={18}
                  maxAge={80}
                />

                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Gender</Text>
                  <View style={styles.genderContainer}>
                    {['Male', 'Female', 'Other'].map(gender => (
                      <TouchableOpacity
                        key={gender}
                        style={[
                          styles.genderOption,
                          formData.gender === gender && styles.genderSelected,
                        ]}
                        onPress={() => handleInputChange('gender', gender)}
                      >
                        <Text
                          style={[
                            styles.genderText,
                            formData.gender === gender &&
                              styles.genderTextSelected,
                          ]}
                        >
                          {gender}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>
            )}

            {/* Step 2: Location & Professional Details */}
            {currentStep === 2 && (
              <View style={styles.stepContainer}>
                <Text style={styles.stepTitle}>
                  Location & Professional Details
                </Text>

                <Dropdown
                  label="Country"
                  placeholder="Select your country"
                  value={selectedCountry?.value}
                  onSelect={option => {
                    console.log('Country selected:', option);
                    setSelectedCountry(option);
                    setSelectedState(null);
                    setSelectedCity(null);
                    handleInputChange('place', {
                      ...formData.place,
                      country: option.name,
                      state: '',
                      city: '',
                      village: '',
                    });
                  }}
                  options={countries}
                  error={errors.country}
                  leftIcon={<VectorIcon name="globe" size={18} color="#666" />}
                  searchable={true}
                />

                <Dropdown
                  label="State"
                  placeholder={
                    selectedCountry
                      ? 'Select your state'
                      : 'Select country first'
                  }
                  value={selectedState?.value}
                  onSelect={option => {
                    console.log('🔍 State onSelect called with:', option);
                    setSelectedState(option);
                    setSelectedCity(null);
                    handleInputChange('place', {
                      ...formData.place,
                      state: option.name,
                      city: '',
                      village: '',
                    });
                    console.log(
                      '🔍 State selection complete, selectedState should be:',
                      option,
                    );
                  }}
                  options={
                    selectedCountry
                      ? (() => {
                          const stateOptions = getStatesForCountry(
                            selectedCountry.value,
                          );
                          console.log(
                            '🔍 State options for',
                            selectedCountry.value,
                            ':',
                            stateOptions.length,
                          );
                          return stateOptions;
                        })()
                      : []
                  }
                  error={errors.state}
                  disabled={!selectedCountry}
                  leftIcon={
                    <VectorIcon name="location" size={18} color="#666" />
                  }
                  searchable={true}
                />

                <Dropdown
                  label="City"
                  placeholder={
                    selectedState ? 'Select your city' : 'Select state first'
                  }
                  value={selectedCity?.value}
                  onSelect={option => {
                    console.log('🔍 City onSelect called with:', option);
                    setSelectedCity(option);
                    handleInputChange('place', {
                      ...formData.place,
                      city: option.name,
                      village: '',
                    });
                  }}
                  options={
                    selectedState && selectedCountry
                      ? (() => {
                          console.log(
                            '🔍 Getting cities for:',
                            selectedCountry.value,
                            selectedState.value,
                          );
                          console.log(
                            '🔍 selectedState object:',
                            selectedState,
                          );
                          const cityOptions = getCitiesForState(
                            selectedCountry.value,
                            selectedState.value,
                          );
                          console.log(
                            '🔍 City options found:',
                            cityOptions.length,
                          );
                          return cityOptions;
                        })()
                      : []
                  }
                  error={errors.city}
                  disabled={!selectedState}
                  leftIcon={
                    <VectorIcon name="location" size={18} color="#666" />
                  }
                  searchable={true}
                />

                <Input
                  label="Village/Town"
                  placeholder={
                    selectedCity
                      ? 'Enter your village or town'
                      : 'Select city first'
                  }
                  value={formData.place.village}
                  onChangeText={value =>
                    handleInputChange('place', {
                      ...formData.place,
                      village: value,
                    })
                  }
                  error={errors.village}
                  disabled={!selectedCity}
                  leftIcon={
                    <VectorIcon name="location" size={18} color="#666" />
                  }
                />

                <Input
                  label="Profession"
                  placeholder="e.g., Teacher, Doctor, Engineer"
                  value={formData.profession}
                  onChangeText={value => handleInputChange('profession', value)}
                  error={errors.profession}
                  leftIcon={
                    <VectorIcon name="briefcase" size={18} color="#666" />
                  }
                />

                <Input
                  label="Education"
                  placeholder="e.g., Bachelor's in Computer Science"
                  value={formData.education}
                  onChangeText={value => handleInputChange('education', value)}
                  error={errors.education}
                  leftIcon={
                    <VectorIcon name="briefcase" size={18} color="#666" />
                  }
                />

                <Input
                  label="Skills & Hobbies"
                  placeholder="e.g., Programming, Teaching, Music"
                  value={formData.hobbiesSkills}
                  onChangeText={value =>
                    handleInputChange('hobbiesSkills', value)
                  }
                  error={errors.hobbiesSkills}
                  multiline
                  numberOfLines={3}
                />

                <Input
                  label="Languages Known"
                  placeholder="e.g., English, Hindi, Tamil"
                  value={formData.languagesKnown}
                  onChangeText={value =>
                    handleInputChange('languagesKnown', value)
                  }
                  error={errors.languagesKnown}
                />
              </View>
            )}

            {/* Step 3: Service Details */}
            {currentStep === 3 && (
              <View style={styles.stepContainer}>
                <Text style={styles.stepTitle}>Service Details</Text>

                <Input
                  label="Bio"
                  placeholder="Tell us about yourself and your expertise..."
                  value={formData.bio}
                  onChangeText={value => handleInputChange('bio', value)}
                  error={errors.bio}
                  multiline
                  numberOfLines={4}
                />

                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Consultation Modes</Text>
                  <View style={styles.consultationModes}>
                    {[
                      { key: 'chat', label: 'Chat', icon: 'chatbubble' },
                      { key: 'audio', label: 'Audio Call', icon: 'call' },
                      { key: 'video', label: 'Video Call', icon: 'videocam' },
                    ].map(mode => (
                      <TouchableOpacity
                        key={mode.key}
                        style={[
                          styles.modeOption,
                          formData.consultationModes[mode.key] &&
                            styles.modeSelected,
                        ]}
                        onPress={() =>
                          handleInputChange('consultationModes', {
                            ...formData.consultationModes,
                            [mode.key]: !formData.consultationModes[mode.key],
                          })
                        }
                      >
                        <VectorIcon
                          name={mode.icon}
                          size={20}
                          color={
                            formData.consultationModes[mode.key]
                              ? '#FFFFFF'
                              : '#666'
                          }
                        />
                        <Text
                          style={[
                            styles.modeText,
                            formData.consultationModes[mode.key] &&
                              styles.modeTextSelected,
                          ]}
                        >
                          {mode.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <Input
                  label="Call Rate (₹ per minute)"
                  placeholder="Enter your rate per minute"
                  value={formData.rates.callRate.toString()}
                  onChangeText={value =>
                    handleInputChange('rates', {
                      ...formData.rates,
                      callRate: parseInt(value) || 0,
                    })
                  }
                  error={errors.callRate}
                  keyboardType="numeric"
                  leftIcon={<Text style={styles.currencyIcon}>₹</Text>}
                />

                <Input
                  label="Aadhar Number"
                  placeholder="Enter 12-digit Aadhar number"
                  value={formData.aadharNumber}
                  onChangeText={value =>
                    handleInputChange('aadharNumber', value.replace(/\D/g, ''))
                  }
                  error={errors.aadharNumber}
                  keyboardType="numeric"
                  maxLength={12}
                  leftIcon={<VectorIcon name="card" size={18} color="#666" />}
                />
              </View>
            )}

            {/* Step 4: Bank Details & Password */}
            {currentStep === 4 && (
              <View style={styles.stepContainer}>
                <Text style={styles.stepTitle}>Bank Details & Password</Text>

                <Input
                  label="Account Number"
                  placeholder="Enter bank account number"
                  value={formData.bankDetails.accountNumber}
                  onChangeText={value =>
                    handleInputChange('bankDetails', {
                      ...formData.bankDetails,
                      accountNumber: value,
                    })
                  }
                  error={errors.accountNumber}
                  keyboardType="numeric"
                />

                <Input
                  label="IFSC Code"
                  placeholder="e.g., SBIN0001234"
                  value={formData.bankDetails.ifscCode}
                  onChangeText={value =>
                    handleInputChange('bankDetails', {
                      ...formData.bankDetails,
                      ifscCode: value.toUpperCase(),
                    })
                  }
                  error={errors.ifscCode}
                  autoCapitalize="characters"
                  maxLength={11}
                />

                <Input
                  label="Account Holder Name"
                  placeholder="Enter account holder name"
                  value={formData.bankDetails.accountHolderName}
                  onChangeText={value =>
                    handleInputChange('bankDetails', {
                      ...formData.bankDetails,
                      accountHolderName: value,
                    })
                  }
                  error={errors.accountHolderName}
                  autoCapitalize="words"
                />

                <Input
                  label="Bank Name"
                  placeholder="Enter bank name"
                  value={formData.bankDetails.bankName}
                  onChangeText={value =>
                    handleInputChange('bankDetails', {
                      ...formData.bankDetails,
                      bankName: value,
                    })
                  }
                  error={errors.bankName}
                  autoCapitalize="words"
                />

                <Input
                  label="Password"
                  placeholder="Create a password"
                  value={formData.password}
                  onChangeText={value => handleInputChange('password', value)}
                  error={errors.password}
                  secureTextEntry
                  leftIcon={
                    <VectorIcon name="lock-closed" size={18} color="#666" />
                  }
                />

                <Input
                  label="Confirm Password"
                  placeholder="Confirm your password"
                  value={formData.confirmPassword}
                  onChangeText={value =>
                    handleInputChange('confirmPassword', value)
                  }
                  error={errors.confirmPassword}
                  secureTextEntry
                  leftIcon={
                    <VectorIcon name="lock-closed" size={18} color="#666" />
                  }
                />
              </View>
            )}

            {/* Navigation Buttons */}
            <View style={styles.navigationButtons}>
              {currentStep > 1 && (
                <Button
                  title="Previous"
                  onPress={() => setCurrentStep(currentStep - 1)}
                  variant="outline"
                  style={styles.prevButton}
                />
              )}

              {currentStep < 4 ? (
                <Button
                  title="Next"
                  onPress={() => setCurrentStep(currentStep + 1)}
                  style={styles.nextButton}
                />
              ) : (
                <Button
                  title="Create Account"
                  onPress={handleRegister}
                  loading={loading}
                  style={styles.registerButton}
                />
              )}
            </View>
          </View>

          {/* Terms */}
          <View style={styles.termsContainer}>
            <Text style={styles.termsText}>
              By creating an account, you agree to our{' '}
              <Text style={styles.termsLink}>Terms of Service</Text> and{' '}
              <Text style={styles.termsLink}>Privacy Policy</Text>
            </Text>
          </View>

          {/* Divider */}
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Alternative Actions */}
          <View style={styles.alternatives}>
            <Button
              title="Continue as Guest"
              onPress={handleGuestLogin}
              variant="outline"
              style={styles.guestButton}
            />
          </View>

          {/* Login Link */}
          <View style={styles.loginContainer}>
            <Text style={styles.loginText}>Already have an account? </Text>
            <TouchableOpacity onPress={handleLogin}>
              <Text style={styles.loginLink}>Sign In</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Loading Overlay */}
      {loading && <LoadingSpinner overlay text="Sending OTP..." />}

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
    backgroundColor: '#FFFFFF', // Clean white background
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  logoContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.lg,
    elevation: 4,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  logoText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: COLORS.surface,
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
  },
  form: {
    marginBottom: SPACING.lg,
  },

  // Step Indicator
  stepIndicator: {
    marginBottom: SPACING.xl,
  },
  stepText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.sm,
    fontWeight: '600',
  },
  progressBar: {
    height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.webPrimary[500],
    borderRadius: 2,
  },

  // Step Container
  stepContainer: {
    marginBottom: SPACING.lg,
  },
  stepTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
    textAlign: 'center',
  },

  // Input Styles
  inputContainer: {
    marginBottom: SPACING.lg,
  },
  inputLabel: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: '#1C1E21',
    marginBottom: SPACING.sm,
  },

  // Gender Selection
  genderContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  genderOption: {
    flex: 1,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
    borderWidth: 1,
    borderColor: '#E4E6EB',
    borderRadius: BORDER_RADIUS.md,
    marginHorizontal: SPACING.xs,
    alignItems: 'center',
  },
  genderSelected: {
    backgroundColor: COLORS.webPrimary[500],
    borderColor: COLORS.webPrimary[500],
  },
  genderText: {
    fontSize: FONT_SIZES.sm,
    color: '#1C1E21',
    fontWeight: '500',
  },
  genderTextSelected: {
    color: '#FFFFFF',
  },

  // Consultation Modes
  consultationModes: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modeOption: {
    flex: 1,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
    borderWidth: 1,
    borderColor: '#E4E6EB',
    borderRadius: BORDER_RADIUS.md,
    marginHorizontal: SPACING.xs,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  modeSelected: {
    backgroundColor: COLORS.webPrimary[500],
    borderColor: COLORS.webPrimary[500],
  },
  modeText: {
    fontSize: FONT_SIZES.xs,
    color: '#1C1E21',
    fontWeight: '500',
    marginLeft: SPACING.xs,
  },
  modeTextSelected: {
    color: '#FFFFFF',
  },

  // Currency Icon
  currencyIcon: {
    fontSize: 18,
    color: '#666',
    fontWeight: 'bold',
  },

  // Navigation Buttons
  navigationButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: SPACING.xl,
  },
  prevButton: {
    flex: 1,
    marginRight: SPACING.md,
    borderColor: '#E4E6EB',
    borderWidth: 1,
  },
  nextButton: {
    flex: 1,
    marginLeft: SPACING.md,
    backgroundColor: COLORS.webPrimary[500],
  },
  registerButton: {
    flex: 1,
    backgroundColor: COLORS.webPrimary[500],
  },
  termsContainer: {
    marginBottom: SPACING.lg,
    paddingHorizontal: SPACING.sm,
  },
  termsText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  termsLink: {
    color: COLORS.primary,
    fontWeight: '600',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: SPACING.lg,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E5E7EB',
  },
  dividerText: {
    marginHorizontal: SPACING.md,
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  alternatives: {
    marginBottom: SPACING.lg,
  },
  guestButton: {
    marginBottom: SPACING.md,
  },
  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.md,
  },
  loginText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
  },
  loginLink: {
    fontSize: FONT_SIZES.md,
    color: COLORS.primary,
    fontWeight: '600',
  },
});

export default RegisterScreen;
