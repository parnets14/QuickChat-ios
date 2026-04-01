import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Image,
  useWindowDimensions,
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
import { apiService } from '../../services/api'; // Import for file uploads
import {
  selectAuthLoading,
  selectAuthError,
} from '../../store/slices/authSlice';
import AppStatusBar from '../../utils/statusBar';

// Import components
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Alert from '../../components/common/Alert';
import VectorIcon from '../../components/common/VectorIcon';
import DatePicker from '../../components/common/DatePicker';
import Dropdown from '../../components/common/Dropdown';
import DocumentUpload from '../../components/common/DocumentUpload';
import RateSuggestionModal from '../../components/common/RateSuggestionModal';
import { useTranslation } from 'react-i18next';

// Import location data
import {
  countries,
  getStatesForCountry,
  getCitiesForState,
} from '../../data/locationData';

// Responsive helper functions
const getResponsiveValue = (width, small, medium, large) => {
  if (width < 768) return small;
  if (width < 1024) return medium;
  return large;
};

const RegisterScreen = ({ navigation }) => {
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;
  const isDesktop = width >= 1024;
  const { t } = useTranslation();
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
      town: '',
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
    serviceCategories: [],
    consultationModes: {
      chat: true,
      audio: true,
      video: true,
    },
    rates: {
      chargeType: 'per-minute',
      callRate: 1, // Minimum ₹1
    },

    // Documents
    aadharNumber: '',
    profilePhoto: null,
    aadharDocument: null,
    portfolioMedia: [],
    portfolioLinks: [],

    // Bank Details
    bankDetails: {
      accountNumber: '',
      ifscCode: '',
      accountHolderName: '',
      bankName: '',
    },

    // Security Question
    securityQuestion: '',
    securityAnswer: '',
  });
  const [currentStep, setCurrentStep] = useState(1);
  const [errors, setErrors] = useState({});
  const [showAlert, setShowAlert] = useState(false);
  const [alertConfig, setAlertConfig] = useState({});
  const [showRateSuggestionModal, setShowRateSuggestionModal] = useState(false);
  const [hasShownRateSuggestionModal, setHasShownRateSuggestionModal] =
    useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false); // Local loading state for registration

  // Location dropdown states
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [selectedState, setSelectedState] = useState(null);
  const [selectedCity, setSelectedCity] = useState(null);

  // Debug: Log current step changes
  React.useEffect(() => {
    console.log('🔍 RegisterScreen - Current Step:', currentStep);
    console.log('🔍 Button condition (currentStep <= 4):', currentStep <= 4);
    console.log(
      '🔍 Will show:',
      currentStep <= 4 ? 'Next Button' : 'Create Account Button',
    );
  }, [currentStep]);

  // Initialize location dropdowns with default country (India)
  React.useEffect(() => {
    // Always initialize with India as default if no country is selected
    if (!selectedCountry) {
      const defaultCountry = countries.find(c => c.value === 'IN'); // Use value instead of name
      if (defaultCountry) {
        console.log('🔍 Initializing with default country:', defaultCountry);
        setSelectedCountry(defaultCountry);
        // Also update formData to keep it in sync
        setFormData(prev => ({
          ...prev,
          place: {
            ...prev.place,
            country: defaultCountry.name,
          },
        }));
      }
    }
  }, []); // Remove dependencies to run only once on mount

  // Memoize location options for better performance
  const stateOptions = useMemo(() => {
    if (!selectedCountry) return [];
    return getStatesForCountry(selectedCountry.value);
  }, [selectedCountry]);

  const cityOptions = useMemo(() => {
    if (!selectedState || !selectedCountry) return [];
    return getCitiesForState(selectedCountry.value, selectedState.value);
  }, [selectedCountry, selectedState]);

  // Memoize responsive values
  const responsiveStyles = useMemo(() => ({
    contentPadding: getResponsiveValue(width, SPACING.lg, SPACING.xl * 2, SPACING.xl * 4),
    maxWidth: isDesktop ? 800 : '100%',
    logoSize: getResponsiveValue(width, 80, 100, 120),
    titleSize: getResponsiveValue(width, FONT_SIZES.xxxl, FONT_SIZES.xxxl + 4, FONT_SIZES.xxxl + 8),
    subtitleSize: getResponsiveValue(width, FONT_SIZES.md, FONT_SIZES.lg, FONT_SIZES.xl),
  }), [width, isDesktop]);

  // Optimize handleInputChange with useCallback
  const handleInputChange = useCallback((field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));

    // Clear error when user starts typing
    setErrors(prev => {
      if (prev[field]) {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      }
      return prev;
    });
  }, []);

  const handleRegister = async () => {
    

    // Comprehensive validation for all required fields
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
      dateOfBirth: {
        type: 'required',
        value: formData.dateOfBirth,
        label: 'Date of Birth',
      },
      gender: { type: 'required', value: formData.gender, label: 'Gender' },
      country: {
        type: 'required',
        value: formData.place.country,
        label: 'Country',
      },
      state: { type: 'required', value: formData.place.state, label: 'State' },
      city: { type: 'required', value: formData.place.city, label: 'City' },
      village: {
        type: 'required',
        value: formData.place.village,
        label: 'Village/Town',
      },
      profession: {
        type: 'required',
        value: formData.profession,
        label: 'Profession',
      },
      hobbiesSkills: {
        type: 'required',
        value: formData.hobbiesSkills,
        label: 'Skills & Hobbies',
      },
      languagesKnown: {
        type: 'required',
        value: formData.languagesKnown,
        label: 'Languages Known',
      },
      bio: {
        type: 'required',
        value: formData.bio,
        label: 'Bio',
      },
      aadharNumber: {
        type: 'required',
        value: formData.aadharNumber,
        label: 'Aadhar Number',
      },
      accountNumber: {
        type: 'required',
        value: formData.bankDetails.accountNumber,
        label: 'Account Number',
      },
      ifscCode: {
        type: 'required',
        value: formData.bankDetails.ifscCode,
        label: 'IFSC Code',
      },
      accountHolderName: {
        type: 'required',
        value: formData.bankDetails.accountHolderName,
        label: 'Account Holder Name',
      },
      bankName: {
        type: 'required',
        value: formData.bankDetails.bankName,
        label: 'Bank Name',
      },
    });

    console.log('🔍 DEBUG: Validation result:', validation);

    if (!validation.isValid) {
      console.log(
        '❌ DEBUG: Validation failed with errors:',
        validation.errors,
      );
      setErrors(validation.errors);

      // Create a user-friendly error message with field names and their errors
      const errorFields = Object.keys(validation.errors);
      const fieldLabels = {
        fullName: 'Full Name',
        email: 'Email Address',
        mobile: 'Mobile Number',
        password: 'Password',
        confirmPassword: 'Confirm Password',
        dateOfBirth: 'Date of Birth',
        gender: 'Gender',
        country: 'Country',
        state: 'State',
        city: 'City',
        village: 'Village/Town',
        profession: 'Profession',
        hobbiesSkills: 'Skills & Hobbies',
        languagesKnown: 'Languages Known',
        bio: 'Bio',
        aadharNumber: 'Aadhar Number',
        accountNumber: 'Account Number',
        ifscCode: 'IFSC Code',
        accountHolderName: 'Account Holder Name',
        bankName: 'Bank Name',
      };

      // Build a detailed error message
      const errorList = errorFields
        .map(field => {
          const label = fieldLabels[field] || field;
          const error = validation.errors[field];
          return `• ${label}: ${error}`;
        })
        .join('\n');

      setAlertConfig({
        type: 'error',
        title: `Missing Required Fields (${errorFields.length})`,
        message: `Please fix the following:\n\n${errorList}`,
      });
      setShowAlert(true);
      return;
    }

    console.log(
      '✅ DEBUG: Validation passed, uploading documents and sending OTP...',
    );

    try {
      setIsSubmitting(true); // Use local loading state

      // Step 1: Upload documents first to get URLs
      console.log('📤 DEBUG: Starting document uploads...');
      let profilePhotoUrl = null;
      let aadharDocumentUrl = null;
      let portfolioMediaUrls = [];

      // Upload profile photo using public endpoint
      if (formData.profilePhoto) {
        console.log('📤 DEBUG: Uploading profile photo...');
        const profileFormData = new FormData();
        profileFormData.append('photo', {
          uri: formData.profilePhoto.uri,
          type: formData.profilePhoto.type,
          name: formData.profilePhoto.name,
        });

        const profileResponse = await apiService.uploadProfilePhotoPublic(
          profileFormData,
        );
        profilePhotoUrl = profileResponse.data.data.url;
        console.log('✅ DEBUG: Profile photo uploaded:', profilePhotoUrl);
      }

      // Upload Aadhar document using public endpoint
      if (formData.aadharDocument) {
        console.log('📤 DEBUG: Uploading Aadhar document...');
        const aadharFormData = new FormData();
        aadharFormData.append('front', {
          uri: formData.aadharDocument.uri,
          type: formData.aadharDocument.type,
          name: formData.aadharDocument.name,
        });
        aadharFormData.append('aadharNumber', formData.aadharNumber);

        const aadharResponse = await apiService.uploadAadharPublic(aadharFormData);
        aadharDocumentUrl = aadharResponse.data.data.front;
        console.log('✅ DEBUG: Aadhar document uploaded:', aadharDocumentUrl);
      }

      // Upload portfolio media using public endpoint
      if (formData.portfolioMedia && formData.portfolioMedia.length > 0) {
        console.log('📤 DEBUG: Uploading portfolio media...');
        for (const media of formData.portfolioMedia) {
          const portfolioFormData = new FormData();
          portfolioFormData.append('photo', {
            uri: media.uri,
            type: media.type,
            name: media.name,
          });

          const portfolioResponse = await apiService.uploadPortfolioPublic(
            portfolioFormData,
          );
          portfolioMediaUrls.push({
            type: media.type?.includes('video') ? 'video' : 'image',
            url: portfolioResponse.data.data.url,
          });
        }
        console.log('✅ DEBUG: Portfolio media uploaded:', portfolioMediaUrls);
      }

      // Step 2: Send OTP
      console.log('📤 DEBUG: Documents uploaded successfully, sending OTP...');
      const otpResult = await dispatch(
        sendOTP({
          mobile: formData.mobile,
          email: formData.email.trim().toLowerCase(),
          purpose: 'registration',
        }),
      ).unwrap();

      console.log('✅ DEBUG: OTP sent successfully');
      console.log('🔍 DEBUG: otpResult:', otpResult);
      console.log('🔍 DEBUG: otpResult.dummyOtp:', otpResult.dummyOtp);
      console.log('✅ DEBUG: Navigating to verification...');

      // Navigate to OTP verification with complete form data
      navigation.navigate('OTPVerification', {
        type: 'register',
        mobile: formData.mobile,
        email: formData.email.trim().toLowerCase(),
        purpose: 'registration',
        dummyOtp: otpResult.dummyOtp, // Pass development OTP to screen
        userData: {
          // Basic Information
          fullName: formData.fullName.trim(),
          email: formData.email.trim().toLowerCase(),
          mobile: formData.mobile,
          password: formData.password,
          dateOfBirth: formData.dateOfBirth,
          gender: formData.gender,

          // Location & Professional Details
          place: formData.place,
          profession: formData.profession.trim(),
          education: formData.education.trim(),

          // Split hobbiesSkills into separate arrays for backend compatibility
          hobbies: formData.hobbiesSkills.trim()
            ? formData.hobbiesSkills
                .trim()
                .split(',')
                .map(item => item.trim())
            : [],
          skills: formData.hobbiesSkills.trim()
            ? formData.hobbiesSkills
                .trim()
                .split(',')
                .map(item => item.trim())
            : [],
          languagesKnown: formData.languagesKnown.trim()
            ? formData.languagesKnown
                .trim()
                .split(',')
                .map(item => item.trim())
            : [],

          // Service Details
          bio: formData.bio.trim(),
          consultationModes: formData.consultationModes,

          // Convert rates to backend format
          rates: {
            chargeType: formData.rates.chargeType,
            chat: 0, // Always free
            perMinute: {
              audioVideo: formData.rates.callRate,
              audio: formData.rates.callRate, // Legacy compatibility
              video: formData.rates.callRate, // Legacy compatibility
            },
            // Legacy fields for backward compatibility
            audio: formData.rates.callRate,
            video: formData.rates.callRate,
          },

          // Documents - Use uploaded URLs instead of file objects
          aadharNumber: formData.aadharNumber,
          profilePhoto: profilePhotoUrl,
          aadharDocuments: {
            front: aadharDocumentUrl,
            back: '', // Not required
          },
          portfolioMedia: portfolioMediaUrls,
          portfolioLinks: formData.portfolioLinks.filter(
            link => link && link.trim() !== '',
          ),

          // Bank Details
          bankDetails: formData.bankDetails,

          // Set as service provider
          isServiceProvider: true,

          // Security Question
          securityQuestion: formData.securityQuestion,
          securityAnswer: formData.securityAnswer,
        },
      });
    } catch (error) {
      console.log('❌ DEBUG: OTP sending failed:', error);
      console.log('❌ DEBUG: Error type:', typeof error);
      console.log('❌ DEBUG: Error details:', JSON.stringify(error, null, 2));

      // Check for specific error types and show appropriate messages
      let errorTitle = 'Registration Failed';
      let errorMessage = 'Failed to send OTP. Please try again.';

      if (typeof error === 'string') {
        errorMessage = error;
        if (error.includes('already registered')) {
          errorTitle = 'Account Already Exists';
          if (error.includes('mobile number')) {
            errorMessage =
              'This mobile number is already registered. Please login instead or use a different mobile number.';
          } else if (error.includes('email')) {
            errorMessage =
              'This email is already registered. Please login instead or use a different email.';
          }
        } else if (error.includes('Too many')) {
          errorTitle = 'Too Many Requests';
          errorMessage =
            'Too many OTP requests. Please wait a minute and try again.';
        } else if (error.includes('Network')) {
          errorTitle = 'Network Error';
          errorMessage = 'Please check your internet connection and try again.';
        } else if (error.toLowerCase().includes('not valid')) {
          errorTitle = 'Validation Error';
          errorMessage = 'Please check all fields and try again. ' + error;
        }
      } else if (error?.message) {
        errorMessage = error.message;
      }

      setAlertConfig({
        type: 'error',
        title: errorTitle,
        message: errorMessage,
      });
      setShowAlert(true);
    } finally {
      setIsSubmitting(false); // Reset local loading state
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
      <AppStatusBar theme="light" />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingHorizontal: responsiveStyles.contentPadding,
              maxWidth: responsiveStyles.maxWidth,
              alignSelf: 'center',
              width: '100%',
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <VectorIcon name="arrow-back" size={24} color={COLORS.textPrimary} />
            </TouchableOpacity>
            <View
              style={[
                styles.logoContainer,
                {
                  width: responsiveStyles.logoSize,
                  height: responsiveStyles.logoSize,
                  borderRadius: responsiveStyles.logoSize / 2,
                },
              ]}
            >
              <Image
                source={require('../../assets/logo.jpeg')}
                style={styles.logoImage}
                resizeMode="cover"
              />
            </View>
            <Text
              style={[
                styles.title,
                {
                  fontSize: responsiveStyles.titleSize,
                },
              ]}
            >
              Create Account
            </Text>
            <Text
              style={[
                styles.subtitle,
                {
                  fontSize: responsiveStyles.subtitleSize,
                },
              ]}
            >
              Join QuickChat today
            </Text>
          </View>

          {/* Multi-Step Form */}
          <View style={styles.form}>
            {/* Step Indicator */}
            <View style={styles.stepIndicator}>
              <Text style={styles.stepText}>Step {currentStep} of 6</Text>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${(currentStep / 6) * 100}%` },
                  ]}
                />
              </View>
            </View>

            {/* Step 1: Basic Information */}
            {currentStep === 1 && (
              <View style={styles.stepContainer}>
                <Text style={styles.stepTitle}>Basic Information</Text>

                <Input
                  label="Full Name *"
                  placeholder="Enter your full name as for adhar card"
                  value={formData.fullName}
                  onChangeText={value => handleInputChange('fullName', value)}
                  error={errors.fullName}
                  autoCapitalize="words"
                  leftIcon={<VectorIcon name="person" size={18} color="#666" />}
                />

                <Input
                  label="Email Address *"
                  placeholder="Enter your email"
                  value={formData.email}
                  onChangeText={value => handleInputChange('email', value)}
                  error={errors.email}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  leftIcon={<VectorIcon name="mail" size={18} color="#666" />}
                />

                <Input
                  label="Mobile Number *"
                  placeholder="Enter your mobile number"
                  value={formData.mobile}
                  onChangeText={value => handleInputChange('mobile', value)}
                  error={errors.mobile}
                  keyboardType="phone-pad"
                  maxLength={10}
                  leftIcon={<VectorIcon name="call" size={18} color="#666" />}
                />

                <DatePicker
                  label="Date of Birth *"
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
                  <Text style={styles.inputLabel}>Gender *</Text>
                  <View style={styles.genderContainer}>
                    {['male', 'female', 'other'].map(gender => (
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
                          {gender.charAt(0).toUpperCase() + gender.slice(1)}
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
                  label="Country *"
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
                  label="State *"
                  placeholder={
                    selectedCountry
                      ? 'Select your state'
                      : 'Select country first'
                  }
                  value={selectedState?.value}
                  onSelect={option => {
                    setSelectedState(option);
                    setSelectedCity(null);
                    handleInputChange('place', {
                      ...formData.place,
                      state: option.name,
                      city: '',
                      village: '',
                    });
                  }}
                  options={stateOptions}
                  error={errors.state}
                  disabled={!selectedCountry}
                  leftIcon={
                    <VectorIcon name="location" size={18} color="#666" />
                  }
                  searchable={true}
                />

                <Dropdown
                  label="City *"
                  placeholder={
                    selectedState ? 'Select your city' : 'Select state first'
                  }
                  value={selectedCity?.value}
                  onSelect={option => {
                    setSelectedCity(option);
                    handleInputChange('place', {
                      ...formData.place,
                      city: option.name,
                      village: '',
                    });
                  }}
                  options={cityOptions}
                  error={errors.city}
                  disabled={!selectedState}
                  leftIcon={
                    <VectorIcon name="location" size={18} color="#666" />
                  }
                  searchable={true}
                />

                <Input
                  label="Village/Town *"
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
                      town: value,
                    })
                  }
                  error={errors.village}
                  disabled={!selectedCity}
                  leftIcon={
                    <VectorIcon name="location" size={18} color="#666" />
                  }
                />

                <Input
                  label="Profession *"
                  placeholder="e.g., Teacher, Doctor, Engineer"
                  value={formData.profession}
                  onChangeText={value => handleInputChange('profession', value)}
                  error={errors.profession}
                  autoCapitalize="words"
                  leftIcon={
                    <VectorIcon name="briefcase" size={18} color="#666" />
                  }
                />
                <Text style={styles.helperText}>
                  💡 Enter your main profession or occupation
                </Text>

                <Input
                  label="Education (Optional)"
                  placeholder="e.g., Bachelor's in Computer Science"
                  value={formData.education}
                  onChangeText={value => handleInputChange('education', value)}
                  error={errors.education}
                  autoCapitalize="words"
                  leftIcon={
                    <VectorIcon name="briefcase" size={18} color="#666" />
                  }
                />
                <Text style={styles.helperText}>
                  💡 Your highest qualification or degree
                </Text>

                <Input
                  label="Skills & Hobbies *"
                  placeholder="e.g., Programming, Teaching, Music"
                  value={formData.hobbiesSkills}
                  onChangeText={value =>
                    handleInputChange('hobbiesSkills', value)
                  }
                  error={errors.hobbiesSkills}
                  autoCapitalize="words"
                  multiline
                  numberOfLines={3}
                />
                <Text style={styles.helperText}>
                  💡 Separate with commas: Cooking, Yoga, Photography, Counseling
                </Text>

                <Input
                  label="Languages Known *"
                  placeholder="e.g., English, Hindi, Tamil"
                  value={formData.languagesKnown}
                  onChangeText={value =>
                    handleInputChange('languagesKnown', value)
                  }
                  error={errors.languagesKnown}
                  autoCapitalize="words"
                />
                <Text style={styles.helperText}>
                  💡 Separate with commas: English, Hindi, Tamil, Telugu
                </Text>
              </View>
            )}

            {/* Step 3: Service Details */}
            {currentStep === 3 && (
              <View style={styles.stepContainer}>
                <Text style={styles.stepTitle}>Service Details</Text>

                <Input
                  label="Bio *"
                  placeholder="Tell us about yourself and your expertise..."
                  value={formData.bio}
                  onChangeText={value => handleInputChange('bio', value)}
                  error={errors.bio}
                  autoCapitalize="sentences" // Auto-capitalize first letter of sentences
                  multiline
                  numberOfLines={4}
                />
                <Text style={styles.helperText}>
                  💡 Describe your expertise, experience, and what makes you unique
                </Text>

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
                  <Text style={styles.chatFreeMessage}>
                    💬 Chat consultations are always free for users
                  </Text>
                </View>

                <Input
                  label="Call Rate (₹ per minute)"
                  placeholder="Enter your rate per minute (min: ₹1)"
                  value={formData.rates.callRate.toString()}
                  onChangeText={value => {
                    const numericValue = Math.max(1, parseInt(value) || 1);
                    handleInputChange('rates', {
                      ...formData.rates,
                      callRate: numericValue,
                    });

                    // Show rate suggestion modal when user enters any rate
                    if (!hasShownRateSuggestionModal && value !== '') {
                      setShowRateSuggestionModal(true);
                      setHasShownRateSuggestionModal(true);
                    }
                  }}
                  error={errors.callRate}
                  keyboardType="numeric"
                  leftIcon={<Text style={styles.currencyIcon}>₹</Text>}
                />
                <Text style={styles.rateHelpText}>
                  Same rate applies to both audio and video calls (Minimum: ₹1)
                </Text>
              </View>
            )}

            {/* Step 4: Documents */}
            {currentStep === 4 && (
              <View style={styles.stepContainer}>
                <Text style={styles.stepTitle}>Documents & Verification</Text>

                <DocumentUpload
                  label="Profile Photo *"
                  placeholder="Upload your profile photo"
                  value={formData.profilePhoto}
                  onSelect={file => handleInputChange('profilePhoto', file)}
                  error={errors.profilePhoto}
                  required={true}
                />

                <DocumentUpload
                  label="Aadhar Card *"
                  placeholder="Upload Aadhar card (front side)"
                  value={formData.aadharDocument}
                  onSelect={file => handleInputChange('aadharDocument', file)}
                  error={errors.aadharDocument}
                  required={true}
                />

                <Input
                  label="Aadhar Number *"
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

                <DocumentUpload
                  label="Portfolio Media (Optional)"
                  placeholder="Upload your work samples"
                  value={formData.portfolioMedia}
                  onSelect={files => handleInputChange('portfolioMedia', files)}
                  error={errors.portfolioMedia}
                  multiple={true}
                  accept="image/*,video/*"
                />

                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Portfolio Links (Optional)</Text>
                  <Text style={styles.portfolioHelperText}>
                    💡 Add links to your online portfolio, website, or social media
                  </Text>
                  {formData.portfolioLinks.map((link, index) => (
                    <View key={index} style={styles.portfolioLinkRow}>
                      <View style={styles.portfolioLinkInput}>
                        <Input
                          placeholder="https://example.com/portfolio"
                          value={link}
                          onChangeText={value => {
                            const newLinks = [...formData.portfolioLinks];
                            newLinks[index] = value;
                            handleInputChange('portfolioLinks', newLinks);
                          }}
                          keyboardType="url"
                          autoCapitalize="none"
                        />
                      </View>
                      <TouchableOpacity
                        style={styles.removeButton}
                        onPress={() => {
                          const newLinks = formData.portfolioLinks.filter(
                            (_, i) => i !== index,
                          );
                          handleInputChange('portfolioLinks', newLinks);
                        }}
                      >
                        <VectorIcon name="close" size={20} color="#FFFFFF" />
                      </TouchableOpacity>
                    </View>
                  ))}
                  <TouchableOpacity
                    style={styles.addButton}
                    onPress={() => {
                      handleInputChange('portfolioLinks', [
                        ...formData.portfolioLinks,
                        '',
                      ]);
                    }}
                  >
                    <VectorIcon name="add-circle" size={22} color={COLORS.primary} />
                    <Text style={styles.addButtonText}>Add Portfolio Link</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Step 5: Bank Details & Password */}
            {currentStep === 5 && (
              <View style={styles.stepContainer}>
                <Text style={styles.stepTitle}>Bank Details & Password</Text>

                <Input
                  label="Account Number *"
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
                  label="IFSC Code *"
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
                  label="Account Holder Name *"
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
                  label="Bank Name *"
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

            {/* Step 6: Security Question */}
            {currentStep === 6 && (
              <View style={styles.stepContainer}>
                <Text style={styles.stepTitle}>Security Question</Text>
                <Text style={styles.stepSubtitle}>
                  This will be used to verify your identity if you forget your password.
                </Text>

                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Select a Security Question *</Text>
                  <View style={styles.questionList}>
                    {[
                      "What was the name of your first pet?",
                      "What is your mother's maiden name?",
                      "What was the name of your first school?",
                      "What city were you born in?",
                      "What is your oldest sibling's middle name?",
                      "What was the make of your first car?",
                      "What is the name of the street you grew up on?",
                      "What was your childhood nickname?",
                      "Other (write your own question)",
                    ].map((q) => (
                      <TouchableOpacity
                        key={q}
                        style={[
                          styles.questionOption,
                          (formData.securityQuestion === q ||
                            (q === "Other (write your own question)" && formData.securityQuestion &&
                              ![
                                "What was the name of your first pet?",
                                "What is your mother's maiden name?",
                                "What was the name of your first school?",
                                "What city were you born in?",
                                "What is your oldest sibling's middle name?",
                                "What was the make of your first car?",
                                "What is the name of the street you grew up on?",
                                "What was your childhood nickname?",
                              ].includes(formData.securityQuestion))
                          ) && styles.questionOptionSelected,
                        ]}
                        onPress={() => {
                          if (q === "Other (write your own question)") {
                            handleInputChange('securityQuestion', '');
                          } else {
                            handleInputChange('securityQuestion', q);
                          }
                        }}
                      >
                        <VectorIcon
                          name={
                            formData.securityQuestion === q ||
                            (q === "Other (write your own question)" && formData.securityQuestion &&
                              !["What was the name of your first pet?","What is your mother's maiden name?","What was the name of your first school?","What city were you born in?","What is your oldest sibling's middle name?","What was the make of your first car?","What is the name of the street you grew up on?","What was your childhood nickname?"].includes(formData.securityQuestion))
                              ? 'radio-button-on' : 'radio-button-off'
                          }
                          size={18}
                          color={COLORS.primary}
                        />
                        <Text style={styles.questionText}>{q}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  {errors.securityQuestion ? (
                    <Text style={styles.errorText}>{errors.securityQuestion}</Text>
                  ) : null}
                </View>

                {/* Custom question input */}
                {formData.securityQuestion !== undefined &&
                  !["What was the name of your first pet?","What is your mother's maiden name?","What was the name of your first school?","What city were you born in?","What is your oldest sibling's middle name?","What was the make of your first car?","What is the name of the street you grew up on?","What was your childhood nickname?"].includes(formData.securityQuestion) && (
                  <Input
                    label="Write your own question *"
                    placeholder="e.g. What is your favorite teacher's name?"
                    value={formData.securityQuestion}
                    onChangeText={value => handleInputChange('securityQuestion', value)}
                    error={errors.securityQuestion}
                    leftIcon={<VectorIcon name="help-circle" size={18} color="#666" />}
                  />
                )}

                <Input
                  label="Your Answer *"
                  placeholder="Enter your answer (case-insensitive)"
                  value={formData.securityAnswer}
                  onChangeText={value => handleInputChange('securityAnswer', value)}
                  error={errors.securityAnswer}
                  leftIcon={<VectorIcon name="shield-checkmark" size={18} color="#666" />}
                />
                <Text style={styles.helperText}>
                  💡 Remember this answer — you'll need it to reset your password
                </Text>
              </View>
            )}

            {/* Navigation Buttons */}
            <View style={styles.navigationButtons}>
              {currentStep > 1 && (
                <Button
                  title="Previous"
                  onPress={() => setCurrentStep(currentStep - 1)}
                  variant="outline"
                  size="small"
                  style={styles.prevButton}
                />
              )}

              {currentStep <= 5 ? (
                <Button
                  title={`Next`}
                  onPress={() => {
                    console.log(
                      '🔍 Next button pressed, current step:',
                      currentStep,
                      'Going to step:',
                      currentStep + 1,
                      'Condition (currentStep <= 4):',
                      currentStep <= 4,
                    );

                    // Validate current step before moving to next
                    let stepValidation = { isValid: true, errors: {} };

                    if (currentStep === 1) {
                      // Step 1: Basic Information
                      stepValidation = validateForm({
                        fullName: { type: 'name', value: formData.fullName },
                        email: { type: 'email', value: formData.email },
                        mobile: { type: 'mobile', value: formData.mobile },
                        dateOfBirth: {
                          type: 'required',
                          value: formData.dateOfBirth,
                          label: 'Date of Birth',
                        },
                        gender: {
                          type: 'required',
                          value: formData.gender,
                          label: 'Gender',
                        },
                      });
                    } else if (currentStep === 2) {
                      // Step 2: Location & Professional Details
                      stepValidation = validateForm({
                        country: {
                          type: 'required',
                          value: formData.place.country,
                          label: 'Country',
                        },
                        state: {
                          type: 'required',
                          value: formData.place.state,
                          label: 'State',
                        },
                        city: {
                          type: 'required',
                          value: formData.place.city,
                          label: 'City',
                        },
                        village: {
                          type: 'required',
                          value: formData.place.village,
                          label: 'Village/Town',
                        },
                        profession: {
                          type: 'required',
                          value: formData.profession,
                          label: 'Profession',
                        },
                        hobbiesSkills: {
                          type: 'required',
                          value: formData.hobbiesSkills,
                          label: 'Skills & Hobbies',
                        },
                        languagesKnown: {
                          type: 'required',
                          value: formData.languagesKnown,
                          label: 'Languages Known',
                        },
                      });
                    } else if (currentStep === 3) {
                      // Step 3: Service Details - Bio is now required
                      stepValidation = validateForm({
                        bio: {
                          type: 'required',
                          value: formData.bio,
                          label: 'Bio',
                        },
                      });
                    } else if (currentStep === 4) {
                      // Step 4: Documents
                      stepValidation = validateForm({
                        aadharNumber: {
                          type: 'required',
                          value: formData.aadharNumber,
                          label: 'Aadhar Number',
                        },
                      });
                    } else if (currentStep === 5) {
                      // Step 5: Bank Details & Password
                      stepValidation = validateForm({
                        accountNumber: {
                          type: 'required',
                          value: formData.bankDetails.accountNumber,
                          label: 'Account Number',
                        },
                        ifscCode: {
                          type: 'required',
                          value: formData.bankDetails.ifscCode,
                          label: 'IFSC Code',
                        },
                        accountHolderName: {
                          type: 'required',
                          value: formData.bankDetails.accountHolderName,
                          label: 'Account Holder Name',
                        },
                        bankName: {
                          type: 'required',
                          value: formData.bankDetails.bankName,
                          label: 'Bank Name',
                        },
                        password: { type: 'password', value: formData.password },
                        confirmPassword: {
                          type: 'confirmPassword',
                          value: formData.confirmPassword,
                          compareWith: formData.password,
                        },
                      });
                    }

                    if (!stepValidation.isValid) {
                      setErrors(stepValidation.errors);
                      const errorFields = Object.keys(stepValidation.errors);
                      const fieldLabels = {
                        fullName: 'Full Name',
                        email: 'Email Address',
                        mobile: 'Mobile Number',
                        dateOfBirth: 'Date of Birth',
                        gender: 'Gender',
                        country: 'Country',
                        state: 'State',
                        city: 'City',
                        village: 'Village/Town',
                        profession: 'Profession',
                        hobbiesSkills: 'Skills & Hobbies',
                        languagesKnown: 'Languages Known',
                        bio: 'Bio',
                        aadharNumber: 'Aadhar Number',
                      };

                      const errorList = errorFields
                        .map(field => {
                          const label = fieldLabels[field] || field;
                          const error = stepValidation.errors[field];
                          return `• ${label}: ${error}`;
                        })
                        .join('\n');

                      setAlertConfig({
                        type: 'error',
                        title: `Step ${currentStep} - Missing Fields`,
                        message: `Please complete the following:\n\n${errorList}`,
                      });
                      setShowAlert(true);
                      return;
                    }

                    // Clear errors and move to next step
                    setErrors({});
                    setCurrentStep(currentStep + 1);
                  }}
                  size="small"
                  style={styles.nextButton}
                />
              ) : (
                <Button
                  title="Create Account"
                  onPress={() => {
                    handleRegister();
                  }}
                  loading={isSubmitting}
                  size="medium"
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

          {/* Terms and Privacy Links */}
          <View style={styles.legalLinksContainer}>
            <Text style={styles.legalText}>By registering, you agree to our</Text>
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
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Loading Overlay */}
      {isSubmitting && (
        <LoadingSpinner overlay text="Uploading documents and sending OTP..." />
      )}

      {/* Alert */}
      <Alert
        visible={showAlert}
        type={alertConfig.type}
        title={alertConfig.title}
        message={alertConfig.message}
        onClose={() => setShowAlert(false)}
      />

      {/* Rate Suggestion Modal */}
      <RateSuggestionModal
        visible={showRateSuggestionModal}
        onClose={() => setShowRateSuggestionModal(false)}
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
    paddingBottom: SPACING.xl * 2, // Extra padding at bottom to prevent button cutoff
  },
  header: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  backButton: {
    alignSelf: 'flex-start',
    padding: SPACING.xs,
    marginBottom: SPACING.sm,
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
  helperText: {
    fontSize: FONT_SIZES.xs,
    color: '#6B7280',
    marginTop: -SPACING.md,
    marginBottom: SPACING.md,
    marginLeft: SPACING.xs,
    fontStyle: 'italic',
  },

  // Security Question styles
  stepSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: '#6B7280',
    marginBottom: SPACING.lg,
    textAlign: 'center',
  },
  questionList: {
    marginBottom: SPACING.md,
  },
  questionOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: SPACING.xs,
    backgroundColor: '#F9FAFB',
    gap: SPACING.sm,
  },
  questionOptionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: '#EEF2FF',
  },
  questionText: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    color: '#374151',
  },
  errorText: {
    fontSize: FONT_SIZES.xs,
    color: '#EF4444',
    marginTop: SPACING.xs,
  },

  // Gender Selection
  genderContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  genderOption: {
    flex: 1,
    minWidth: 100,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
    borderWidth: 1,
    borderColor: '#E4E6EB',
    borderRadius: BORDER_RADIUS.md,
    marginHorizontal: SPACING.xs,
    marginVertical: SPACING.xs,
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
    flexWrap: 'wrap',
  },
  modeOption: {
    flex: 1,
    minWidth: 100,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
    borderWidth: 1,
    borderColor: '#E4E6EB',
    borderRadius: BORDER_RADIUS.md,
    marginHorizontal: SPACING.xs,
    marginVertical: SPACING.xs,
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

  // Chat Free Message
  chatFreeMessage: {
    fontSize: FONT_SIZES.xs,
    color: '#1AB5AF',
    textAlign: 'center',
    marginTop: SPACING.sm,
    fontWeight: '500',
  },

  // Rate Help Text
  rateHelpText: {
    fontSize: FONT_SIZES.xs,
    color: '#6B7280',
    marginTop: SPACING.xs,
    textAlign: 'center',
  },

  // Navigation Buttons
  navigationButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: SPACING.lg,
    marginBottom: SPACING.lg, // Add bottom margin
    gap: SPACING.sm,
  },
  prevButton: {
    flex: 1,
    minWidth: 100,
    maxWidth: 150,
    paddingVertical: SPACING.sm,
    borderColor: '#E4E6EB',
    borderWidth: 1,
  },
  nextButton: {
    flex: 1,
    minWidth: 100,
    maxWidth: 150,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.webPrimary[500],
  },
  registerButton: {
    alignSelf: 'flex-end',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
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
    flexWrap: 'wrap',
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

  // Legal Links
  legalLinksContainer: {
    marginTop: SPACING.lg,
    marginBottom: SPACING.md,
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

  // Portfolio Links
  portfolioHelperText: {
    fontSize: FONT_SIZES.xs,
    color: '#6B7280',
    marginBottom: SPACING.md,
    marginLeft: SPACING.xs,
    fontStyle: 'italic',
  },
  portfolioLinkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
  },
  portfolioLinkInput: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  removeButton: {
    padding: SPACING.sm,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#EF4444',
    borderRadius: BORDER_RADIUS.md,
    width: 40,
    height: 40,
    marginTop: 4,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderWidth: 2,
    borderColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.md,
    borderStyle: 'dashed',
    marginTop: SPACING.sm,
    backgroundColor: '#F0F9FF',
  },
  addButtonText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '600',
    marginLeft: SPACING.sm,
  },
});

export default RegisterScreen;
