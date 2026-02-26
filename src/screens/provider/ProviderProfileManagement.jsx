import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Alert,
  Modal,
  Switch,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { launchImageLibrary, launchCamera } from 'react-native-image-picker';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import {
  selectUser,
  selectTokens,
  setUser,
} from '../../store/slices/authSlice';
import VectorIcon from '../../components/common/VectorIcon';
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import api from '../../services/api';
import { API_BASE_URL } from '../../config/api';
import { useTranslation } from 'react-i18next';
import { applyStatusBarConfig } from '../../utils/statusBar';

const ProviderProfileManagement = ({ navigation }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const tokens = useSelector(selectTokens);

  const [loading, setLoading] = useState(false);
  const [showSkillModal, setShowSkillModal] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [newSkill, setNewSkill] = useState('');
  const [newLanguage, setNewLanguage] = useState('');
  const [showDocumentModal, setShowDocumentModal] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  
  // Animation values for success feedback
  const successAnimation = useState(new Animated.Value(0))[0];

  // Provider profile data state
  const [profileData, setProfileData] = useState({
    fullName: '',
    profession: '',
    bio: '',
    skills: [],
    languagesKnown: [],
    profilePhoto: null,
    isProfileVisible: true,
    consultationModes: {
      chat: true,
      audio: false,
      video: false,
    },
    rates: {
      defaultChargeType: 'per-minute',
      perMinute: {
        audioVideo: 50,
      },
      perHour: {
        audioVideo: 3000,
      },
    },
    documents: [],
    education: '',
    experience: '',
    certifications: [],
    availability: {
      monday: { available: true, startTime: '09:00', endTime: '18:00' },
      tuesday: { available: true, startTime: '09:00', endTime: '18:00' },
      wednesday: { available: true, startTime: '09:00', endTime: '18:00' },
      thursday: { available: true, startTime: '09:00', endTime: '18:00' },
      friday: { available: true, startTime: '09:00', endTime: '18:00' },
      saturday: { available: false, startTime: '09:00', endTime: '18:00' },
      sunday: { available: false, startTime: '09:00', endTime: '18:00' },
    },
  });

  useEffect(() => {
    applyStatusBarConfig('primary');
    
    if (user) {
      // Initialize rates structure to match web app
      const initialRates = {
        chat: user.rates?.chat || 0,
        perMinute: {
          audioVideo: user.rates?.perMinute?.audioVideo || 50,
          // Legacy fields for backward compatibility
          audio: user.rates?.perMinute?.audio || 0,
          video: user.rates?.perMinute?.video || 0,
        },
        perHour: {
          audioVideo: user.rates?.perHour?.audioVideo || 3000,
          // Legacy fields for backward compatibility
          audio: user.rates?.perHour?.audio || 0,
          video: user.rates?.perHour?.video || 0,
        },
        defaultChargeType: user.rates?.defaultChargeType || 'per-minute',
        // Legacy fields for backward compatibility
        chargeType: user.rates?.chargeType || 'per-minute',
        audio: user.rates?.audio || 0,
        video: user.rates?.video || 0,
      };

      setProfileData(prev => ({
        ...prev,
        fullName: user.fullName || '',
        profession: user.profession || '',
        bio: user.bio || '',
        skills: user.skills || [],
        languagesKnown: user.languagesKnown || [],
        profilePhoto: user.profilePhoto || null,
        isProfileVisible: user.isProfileVisible !== false,
        consultationModes: user.consultationModes || prev.consultationModes,
        rates: initialRates,
        documents: user.documents || [],
        education: user.education || '',
        experience: user.experience || '',
        certifications: user.certifications || [],
        availability: user.availability || prev.availability,
      }));
    }
  }, [user]);

  // Check if profile is approved/verified
  const isProfileVerified = user?.providerVerificationStatus === 'verified';

  const handleInputChange = (field, value) => {
    setProfileData(prev => ({ ...prev, [field]: value }));
  };

  const handleConsultationModeChange = (mode, value) => {
    setProfileData(prev => ({
      ...prev,
      consultationModes: {
        ...prev.consultationModes,
        [mode]: value,
      },
    }));
  };

  const handleRateChange = (type, subType, value) => {
    // FIXED: Use parseFloat instead of parseInt to preserve decimal values
    // Also ensure minimum value of 0
    const numericValue = parseFloat(value);
    const finalValue = isNaN(numericValue) ? 0 : Math.max(0, numericValue);
    

    
    setProfileData(prev => ({
      ...prev,
      rates: {
        ...prev.rates,
        [type]: {
          ...prev.rates[type],
          [subType]: finalValue,
        },
      },
    }));
  };

  const handleAddSkill = () => {
    if (newSkill.trim()) {
      setProfileData(prev => ({
        ...prev,
        skills: [...prev.skills, newSkill.trim()],
      }));
      setNewSkill('');
      setShowSkillModal(false);
    }
  };

  const handleRemoveSkill = index => {
    setProfileData(prev => ({
      ...prev,
      skills: prev.skills.filter((_, i) => i !== index),
    }));
  };

  const handleAddLanguage = () => {
    if (newLanguage.trim()) {
      setProfileData(prev => ({
        ...prev,
        languagesKnown: [...prev.languagesKnown, newLanguage.trim()],
      }));
      setNewLanguage('');
      setShowLanguageModal(false);
    }
  };

  const handleRemoveLanguage = index => {
    setProfileData(prev => ({
      ...prev,
      languagesKnown: prev.languagesKnown.filter((_, i) => i !== index),
    }));
  };

  const handlePhotoUpload = () => {
    Alert.alert(
      'Update Profile Photo',
      'Choose how you want to update your profile photo',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Camera', onPress: () => openCamera() },
        { text: 'Gallery', onPress: () => openGallery() },
      ],
    );
  };

  const openCamera = () => {
    const options = {
      mediaType: 'photo',
      includeBase64: false,
      maxHeight: 2000,
      maxWidth: 2000,
      quality: 0.8,
    };

    launchCamera(options, async response => {
      if (response.didCancel || response.error) {
        return;
      }

      if (response.assets && response.assets[0]) {
        await uploadProfilePhoto(response.assets[0]);
      }
    });
  };

  const openGallery = () => {
    const options = {
      mediaType: 'photo',
      includeBase64: false,
      maxHeight: 2000,
      maxWidth: 2000,
      quality: 0.8,
    };

    launchImageLibrary(options, async response => {
      if (response.didCancel || response.error) {
        return;
      }

      if (response.assets && response.assets[0]) {
        await uploadProfilePhoto(response.assets[0]);
      }
    });
  };

  const uploadProfilePhoto = async asset => {
    try {
      setLoading(true);

      const accessToken = tokens?.accessToken;
      if (!accessToken) {
        Alert.alert('Error', 'Authentication required. Please login again.');
        return;
      }

      const formData = new FormData();
      formData.append('photo', {
        uri: asset.uri,
        type: asset.type,
        name: asset.fileName || 'profile.jpg',
      });

      console.log('🔍 DEBUG: Uploading profile photo:', {
        uri: asset.uri,
        type: asset.type,
        name: asset.fileName || 'profile.jpg',
      });

      const response = await fetch(`${API_BASE_URL}/users/profile-photo`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'multipart/form-data',
        },
        body: formData,
      });

      const result = await response.json();

      if (result.success) {
        // Update local state with new photo URL
        const newPhotoUrl = result.data.profilePhoto;
        setProfileData(prev => ({
          ...prev,
          profilePhoto: newPhotoUrl,
        }));

        // Update Redux store
        dispatch(
          setUser({
            ...user,
            profilePhoto: newPhotoUrl,
          }),
        );

        Alert.alert('Success', 'Profile photo updated successfully!');
      } else {
        throw new Error(result.message || 'Upload failed');
      }
    } catch (error) {
      console.error('❌ Error uploading profile photo:', error);
      Alert.alert('Error', error.message || 'Failed to upload profile photo');
    } finally {
      setLoading(false);
    }
  };

  const handleDocumentUpload = async () => {
    Alert.alert(
      'Document Upload',
      'Document upload feature will be available in the next update. For now, you can manage documents through the web version.',
      [{ text: 'OK' }],
    );
    setShowDocumentModal(false);
  };

  const handleRemoveDocument = index => {
    Alert.alert(
      'Remove Document',
      'Are you sure you want to remove this document?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            setProfileData(prev => ({
              ...prev,
              documents: prev.documents.filter((_, i) => i !== index),
            }));
          },
        },
      ],
    );
  };

  const handleAvailabilityChange = (day, field, value) => {
    setProfileData(prev => ({
      ...prev,
      availability: {
        ...prev.availability,
        [day]: {
          ...prev.availability[day],
          [field]: value,
        },
      },
    }));
  };

  // Validate profile data before saving
  const validateProfile = useCallback(() => {
    const errors = {};

    if (!profileData.fullName?.trim()) {
      errors.fullName = 'Full name is required';
    }

    if (!profileData.profession?.trim()) {
      errors.profession = 'Profession is required';
    }

    if (!profileData.bio?.trim()) {
      errors.bio = 'Bio is required';
    } else if (profileData.bio.trim().length < 50) {
      errors.bio = 'Bio should be at least 50 characters';
    }

    if (profileData.skills.length === 0) {
      errors.skills = 'Add at least one skill';
    }

    if (profileData.languagesKnown.length === 0) {
      errors.languagesKnown = 'Add at least one language';
    }

    // Validate consultation modes - at least one should be enabled
    const hasConsultationMode = Object.values(profileData.consultationModes).some(
      mode => mode === true,
    );
    if (!hasConsultationMode) {
      errors.consultationModes = 'Enable at least one consultation mode';
    }

    // Validate rates for enabled modes
    if (
      (profileData.consultationModes.audio ||
        profileData.consultationModes.video) &&
      profileData.rates.perMinute.audioVideo <= 0 &&
      profileData.rates.perHour.audioVideo <= 0
    ) {
      errors.rates = 'Set rates for audio/video consultations';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  }, [profileData]);

  const handleSaveProfile = async () => {
    // Validate before saving
    if (!validateProfile()) {
      Alert.alert(
        'Validation Error',
        'Please fill in all required fields correctly.',
        [{ text: 'OK' }],
      );
      return;
    }

    setLoading(true);
    try {
      const accessToken = tokens?.accessToken;
      if (!accessToken) {
        Alert.alert('Error', 'Authentication required. Please login again.');
        navigation.navigate('Login');
        return;
      }

      // Update basic profile info (same as web app)
      const basicProfileData = {
        fullName: profileData.fullName,
        profession: profileData.profession,
        skills: profileData.skills,
        bio: profileData.bio,
        // Additional mobile fields
        education: profileData.education,
        experience: profileData.experience,
        languagesKnown: profileData.languagesKnown,
      };

      console.log('🔍 DEBUG: Updating basic profile data:', basicProfileData);
      const profileResponse = await api.put('/users/profile', basicProfileData);

      // Prepare rates data for backend (matching web app structure)
      const ratesData = {
        chat: 0, // Always free
        perMinute: {
          audioVideo: profileData.rates.perMinute.audioVideo || 0,
          // Legacy fields for backward compatibility
          audio: profileData.rates.perMinute.audioVideo || 0,
          video: profileData.rates.perMinute.audioVideo || 0,
        },
        perHour: {
          audioVideo: profileData.rates.perHour.audioVideo || 0,
          // Legacy fields for backward compatibility
          audio: profileData.rates.perHour.audioVideo || 0,
          video: profileData.rates.perHour.audioVideo || 0,
        },
        defaultChargeType: profileData.rates.defaultChargeType || 'per-minute',
        // Legacy fields for backward compatibility
        chargeType: profileData.rates.defaultChargeType || 'per-minute',
        audio:
          profileData.rates.defaultChargeType === 'per-minute'
            ? profileData.rates.perMinute.audioVideo || 0
            : profileData.rates.perHour.audioVideo || 0,
        video:
          profileData.rates.defaultChargeType === 'per-minute'
            ? profileData.rates.perMinute.audioVideo || 0
            : profileData.rates.perHour.audioVideo || 0,
      };

      console.log(
        '🔍 DEBUG: Sending rates to backend:',
        JSON.stringify(ratesData, null, 2),
      );

      // Update provider-specific settings (same as web app)
      const providerSettingsData = {
        consultationModes: profileData.consultationModes,
        rates: ratesData,
        // Additional mobile fields
        availability: profileData.availability,
      };

      console.log(
        '🔍 DEBUG: Updating provider settings:',
        providerSettingsData,
      );
      const providerResponse = await api.put(
        '/users/provider-settings',
        providerSettingsData,
      );

      // Update profile visibility if changed (same as web app)
      if (user.isProfileVisible !== profileData.isProfileVisible) {
        console.log('🔍 DEBUG: Toggling profile visibility');
        const visibilityResponse = await api.put('/users/toggle-visibility');
      }

      // Fetch updated user data (same as web app)
      console.log('🔍 DEBUG: Fetching updated user data');
      const response = await api.get('/auth/me');

      // Update Redux store with fresh data
      if (response.data.success) {
        const updatedUser = response.data.data;
        console.log(
          '🔍 DEBUG: Server returned updated user:',
          JSON.stringify(updatedUser.rates, null, 2),
        );

        // Update Redux store (same as web app)
        dispatch(setUser(updatedUser));

        // Update local state with server data to match web app behavior
        setProfileData(prev => ({
          ...prev,
          fullName: updatedUser.fullName || '',
          profession: updatedUser.profession || '',
          skills: updatedUser.skills || [],
          bio: updatedUser.bio || '',
          education: updatedUser.education || '',
          experience: updatedUser.experience || '',
          languagesKnown: updatedUser.languagesKnown || [],
          consultationModes: {
            chat: updatedUser.consultationModes?.chat ?? true,
            audio: updatedUser.consultationModes?.audio ?? false,
            video: updatedUser.consultationModes?.video ?? false,
          },
          rates: {
            chat: updatedUser.rates?.chat || 0,
            perMinute: {
              audioVideo: updatedUser.rates?.perMinute?.audioVideo || 0,
              // Legacy fields for backward compatibility
              audio: updatedUser.rates?.perMinute?.audio || 0,
              video: updatedUser.rates?.perMinute?.video || 0,
            },
            perHour: {
              audioVideo: updatedUser.rates?.perHour?.audioVideo || 0,
              // Legacy fields for backward compatibility
              audio: updatedUser.rates?.perHour?.audio || 0,
              video: updatedUser.rates?.perHour?.video || 0,
            },
            defaultChargeType:
              updatedUser.rates?.defaultChargeType || 'per-minute',
            // Legacy fields for backward compatibility
            chargeType: updatedUser.rates?.chargeType || 'per-minute',
            audio: updatedUser.rates?.audio || 0,
            video: updatedUser.rates?.video || 0,
          },
          isProfileVisible: updatedUser.isProfileVisible !== false,
          availability: updatedUser.availability || prev.availability,
        }));

        // Show success animation
        setSaveSuccess(true);
        Animated.sequence([
          Animated.timing(successAnimation, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.delay(2000),
          Animated.timing(successAnimation, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
        ]).start(() => {
          setSaveSuccess(false);
          navigation.goBack();
        });

        Alert.alert('Success', 'Provider profile updated successfully!', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      } else {
        Alert.alert('Error', 'Failed to fetch updated profile data');
      }
    } catch (error) {
      console.error('❌ Error saving profile:', error);
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        'Failed to update profile. Please try again.';
      Alert.alert('Error', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.goBack()}
      >
        <VectorIcon name="arrow-back" size={24} color="#FFFFFF" />
      </TouchableOpacity>
      <View style={styles.headerContent}>
        <Text style={styles.headerTitle}>{t('providerProfile.title')}</Text>
        <Text style={styles.headerSubtitle}>
          {t('providerProfile.subtitle')}
        </Text>
      </View>
      {/* Preview Profile Button */}
      <TouchableOpacity
        style={styles.previewButton}
        onPress={() => {
          if (user?._id) {
            navigation.navigate('ProviderProfile', {
              providerId: user._id,
              provider: user,
            });
          }
        }}
      >
        <VectorIcon name="eye" size={20} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );

  const renderProfileVisibility = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('providerProfile.profileVisibility')}</Text>
      <View style={styles.visibilityContainer}>
        <View style={styles.visibilityInfo}>
          <Text style={styles.visibilityLabel}>{t('providerProfile.makeProfilePublic')}</Text>
          <Text style={styles.visibilityDescription}>
            {t('providerProfile.allowClientsToContact')}
          </Text>
        </View>
        <Switch
          value={profileData.isProfileVisible}
          onValueChange={value => handleInputChange('isProfileVisible', value)}
          trackColor={{ false: '#E5E7EB', true: COLORS.primary + '40' }}
          thumbColor={profileData.isProfileVisible ? COLORS.primary : '#9CA3AF'}
        />
      </View>
    </View>
  );

  const renderBasicInfo = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('providerProfile.basicInformation')}</Text>

      {/* Profile Photo */}
      <View style={styles.photoContainer}>
        <TouchableOpacity
          style={styles.photoUpload}
          onPress={handlePhotoUpload}
        >
          {profileData.profilePhoto ? (
            <Image
              source={{ uri: profileData.profilePhoto }}
              style={styles.profilePhoto}
            />
          ) : (
            <View style={styles.photoPlaceholder}>
              <VectorIcon
                name="camera"
                size={32}
                color={COLORS.textSecondary}
              />
              <Text style={styles.photoText}>{t('providerProfile.addPhoto')}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Full Name */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>
          {t('providerProfile.fullName')} <Text style={styles.required}>*</Text>
        </Text>
        <TextInput
          style={[
            styles.textInput,
            validationErrors.fullName && styles.inputError,
            isProfileVerified && styles.disabledInput,
          ]}
          value={profileData.fullName}
          onChangeText={value => {
            handleInputChange('fullName', value);
            if (validationErrors.fullName) {
              setValidationErrors(prev => ({ ...prev, fullName: null }));
            }
          }}
          placeholder={t('providerProfile.enterFullName')}
          placeholderTextColor={COLORS.textSecondary}
          editable={!isProfileVerified}
        />
        {validationErrors.fullName && (
          <Text style={styles.errorText}>{validationErrors.fullName}</Text>
        )}
        {isProfileVerified && (
          <Text style={styles.disabledNote}>
            This field cannot be edited after profile verification
          </Text>
        )}
      </View>

      {/* Profession */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>
          {t('providerProfile.profession')} <Text style={styles.required}>*</Text>
        </Text>
        <TextInput
          style={[
            styles.textInput,
            validationErrors.profession && styles.inputError,
          ]}
          value={profileData.profession}
          onChangeText={value => {
            handleInputChange('profession', value);
            if (validationErrors.profession) {
              setValidationErrors(prev => ({ ...prev, profession: null }));
            }
          }}
          placeholder={t('providerProfile.enterProfession')}
          placeholderTextColor={COLORS.textSecondary}
        />
        {validationErrors.profession && (
          <Text style={styles.errorText}>{validationErrors.profession}</Text>
        )}
      </View>

      {/* Bio */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>
          {t('providerProfile.bio')} <Text style={styles.required}>*</Text>
          <Text style={styles.charCount}>
            {' '}
            ({profileData.bio.length} characters)
          </Text>
        </Text>
        <TextInput
          style={[
            styles.textInput,
            styles.textArea,
            validationErrors.bio && styles.inputError,
          ]}
          value={profileData.bio}
          onChangeText={value => {
            handleInputChange('bio', value);
            if (validationErrors.bio) {
              setValidationErrors(prev => ({ ...prev, bio: null }));
            }
          }}
          placeholder={t('providerProfile.enterBio')}
          placeholderTextColor={COLORS.textSecondary}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />
        {validationErrors.bio && (
          <Text style={styles.errorText}>{validationErrors.bio}</Text>
        )}
      </View>

      {/* Education */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Education</Text>
        <TextInput
          style={styles.textInput}
          value={profileData.education}
          onChangeText={value => handleInputChange('education', value)}
          placeholder="e.g., B.Tech Computer Science, MBA"
          placeholderTextColor={COLORS.textSecondary}
        />
      </View>

      {/* Experience */}
      {/* <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>{t('providerProfile.experience')}</Text>
        <TextInput
          style={[styles.textInput, styles.textArea]}
          value={profileData.experience}
          onChangeText={value => handleInputChange('experience', value)}
          placeholder={t('providerProfile.enterExperience')}
          placeholderTextColor={COLORS.textSecondary}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
        />
      </View> */}
    </View>
  );

  const renderSkills = () => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>
          {t('providerProfile.skillsExpertise')} <Text style={styles.required}>*</Text>
        </Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowSkillModal(true)}
        >
          <VectorIcon name="add" size={20} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.skillsContainer,
          validationErrors.skills && styles.containerError,
        ]}
      >
        {profileData.skills.map((skill, index) => (
          <View key={index} style={styles.skillTag}>
            <Text style={styles.skillText}>{skill}</Text>
            <TouchableOpacity
              style={styles.removeSkillButton}
              onPress={() => handleRemoveSkill(index)}
            >
              <VectorIcon name="close" size={16} color={COLORS.primary} />
            </TouchableOpacity>
          </View>
        ))}
        {profileData.skills.length === 0 && (
          <Text style={styles.emptyText}>{t('providerProfile.noSkillsAdded')}</Text>
        )}
      </View>
      {validationErrors.skills && (
        <Text style={styles.errorText}>{validationErrors.skills}</Text>
      )}
    </View>
  );

  const renderLanguages = () => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>
          {t('providerProfile.languagesKnown')} <Text style={styles.required}>*</Text>
        </Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowLanguageModal(true)}
        >
          <VectorIcon name="add" size={20} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.languagesContainer,
          validationErrors.languagesKnown && styles.containerError,
        ]}
      >
        {profileData.languagesKnown.map((language, index) => (
          <View key={index} style={styles.languageTag}>
            <Text style={styles.languageText}>{language}</Text>
            <TouchableOpacity
              style={styles.removeLanguageButton}
              onPress={() => handleRemoveLanguage(index)}
            >
              <VectorIcon name="close" size={16} color={COLORS.secondary} />
            </TouchableOpacity>
          </View>
        ))}
        {profileData.languagesKnown.length === 0 && (
          <Text style={styles.emptyText}>{t('providerProfile.noLanguagesAdded')}</Text>
        )}
      </View>
      {validationErrors.languagesKnown && (
        <Text style={styles.errorText}>{validationErrors.languagesKnown}</Text>
      )}
    </View>
  );

  const renderConsultationModes = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>
        {t('providerProfile.adviseModes')} <Text style={styles.required}>*</Text>
      </Text>
      <Text style={styles.sectionDescription}>
        {t('providerProfile.adviseModesDescription')}
      </Text>
      {validationErrors.consultationModes && (
        <Text style={styles.errorText}>
          {validationErrors.consultationModes}
        </Text>
      )}

      <View style={styles.modeContainer}>
        {/* Chat Mode */}
        <TouchableOpacity
          style={[
            styles.modeCard,
            profileData.consultationModes.chat && styles.modeCardActive,
            {
              borderColor: profileData.consultationModes.chat
                ? COLORS.primary
                : '#E5E7EB',
            },
          ]}
          onPress={() =>
            handleConsultationModeChange(
              'chat',
              !profileData.consultationModes.chat,
            )
          }
        >
          <View
            style={[
              styles.modeIcon,
              {
                backgroundColor: profileData.consultationModes.chat
                  ? '#DBEAFE'
                  : '#F3F4F6',
              },
            ]}
          >
            <VectorIcon
              name="chatbubble"
              size={24}
              color={profileData.consultationModes.chat ? COLORS.primary : '#9CA3AF'}
            />
          </View>
          <View style={styles.modeInfo}>
            <Text style={styles.modeLabel}>{t('providerProfile.chatAdvise')}</Text>
            <Text style={styles.modeDescription}>{t('providerProfile.textBasedMessaging')}</Text>
          </View>
          {profileData.consultationModes.chat && (
            <VectorIcon name="checkmark-circle" size={24} color={COLORS.primary} />
          )}
        </TouchableOpacity>

        {/* Audio Mode */}
        <TouchableOpacity
          style={[
            styles.modeCard,
            profileData.consultationModes.audio && styles.modeCardActive,
            {
              borderColor: profileData.consultationModes.audio
                ? COLORS.success
                : '#E5E7EB',
            },
          ]}
          onPress={() =>
            handleConsultationModeChange(
              'audio',
              !profileData.consultationModes.audio,
            )
          }
        >
          <View
            style={[
              styles.modeIcon,
              {
                backgroundColor: profileData.consultationModes.audio
                  ? '#D1FAE5'
                  : '#F3F4F6',
              },
            ]}
          >
            <VectorIcon
              name="mic"
              size={24}
              color={
                profileData.consultationModes.audio ? COLORS.success : '#9CA3AF'
              }
            />
          </View>
          <View style={styles.modeInfo}>
            <Text style={styles.modeLabel}>{t('providerProfile.audioCall')}</Text>
            <Text style={styles.modeDescription}>{t('providerProfile.voiceAdvise')}</Text>
          </View>
          {profileData.consultationModes.audio && (
            <VectorIcon name="checkmark-circle" size={24} color={COLORS.success} />
          )}
        </TouchableOpacity>

        {/* Video Mode */}
        <TouchableOpacity
          style={[
            styles.modeCard,
            profileData.consultationModes.video && styles.modeCardActive,
            {
              borderColor: profileData.consultationModes.video
                ? '#8B5CF6'
                : '#E5E7EB',
            },
          ]}
          onPress={() =>
            handleConsultationModeChange(
              'video',
              !profileData.consultationModes.video,
            )
          }
        >
          <View
            style={[
              styles.modeIcon,
              {
                backgroundColor: profileData.consultationModes.video
                  ? '#EDE9FE'
                  : '#F3F4F6',
              },
            ]}
          >
            <VectorIcon
              name="videocam"
              size={24}
              color={
                profileData.consultationModes.video ? '#8B5CF6' : '#9CA3AF'
              }
            />
          </View>
          <View style={styles.modeInfo}>
            <Text style={styles.modeLabel}>{t('providerProfile.videoCall')}</Text>
            <Text style={styles.modeDescription}>{t('providerProfile.faceToFaceAdvise')}</Text>
          </View>
          {profileData.consultationModes.video && (
            <VectorIcon name="checkmark-circle" size={24} color="#8B5CF6" />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderRates = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('providerProfile.adviseRates')}</Text>

      {/* Default Charge Type */}
      <View style={styles.chargeTypeContainer}>
        <Text style={styles.inputLabel}>{t('providerProfile.defaultDisplayRate')}</Text>
        <View style={styles.chargeTypeButtons}>
          <TouchableOpacity
            style={[
              styles.chargeTypeButton,
              profileData.rates.defaultChargeType === 'per-minute' &&
                styles.chargeTypeButtonActive,
            ]}
            onPress={() =>
              handleInputChange('rates', {
                ...profileData.rates,
                defaultChargeType: 'per-minute',
              })
            }
          >
            <Text
              style={[
                styles.chargeTypeText,
                profileData.rates.defaultChargeType === 'per-minute' &&
                  styles.chargeTypeTextActive,
              ]}
            >
              {t('providerProfile.perMinute')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.chargeTypeButton,
              profileData.rates.defaultChargeType === 'per-hour' &&
                styles.chargeTypeButtonActive,
            ]}
            onPress={() =>
              handleInputChange('rates', {
                ...profileData.rates,
                defaultChargeType: 'per-hour',
              })
            }
          >
            <Text
              style={[
                styles.chargeTypeText,
                profileData.rates.defaultChargeType === 'per-hour' &&
                  styles.chargeTypeTextActive,
              ]}
            >
              {t('providerProfile.perHour')}
            </Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.rateHint}>
          {t('providerProfile.defaultRateDescription')}
        </Text>
      </View>

      {/* Chat Rate - Always Free */}
      {profileData.consultationModes.chat && (
        <View
          style={[
            styles.rateCard,
            { backgroundColor: COLORS.primary + '20', borderColor: COLORS.primary },
          ]}
        >
          <View style={styles.rateCardHeader}>
            <Text style={styles.rateCardTitle}>{t('providerProfile.chatRate')}</Text>
            <View style={styles.freeTag}>
              <Text style={styles.freeTagText}>{t('providerProfile.free')}</Text>
            </View>
          </View>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Chat Consultation</Text>
            <TextInput
              style={[styles.textInput, styles.disabledInput]}
              value="0"
              editable={false}
              placeholder="0"
              placeholderTextColor={COLORS.textSecondary}
            />
            <Text style={styles.rateHint}>
              {t('providerProfile.chatAdviseFree')}
            </Text>
          </View>
        </View>
      )}

      {/* Per-Minute Rates - Always show */}
      {(profileData.consultationModes.audio ||
        profileData.consultationModes.video) && (
        <View
          style={[
            styles.rateCard,
            {
              backgroundColor:
                profileData.rates.defaultChargeType === 'per-minute'
                  ? '#F0FDF4'
                  : '#F8F9FA',
              borderColor:
                profileData.rates.defaultChargeType === 'per-minute'
                  ? COLORS.success
                  : '#E5E7EB',
            },
          ]}
        >
          <View style={styles.rateCardHeader}>
            <Text style={styles.rateCardTitle}>{t('providerProfile.perMinuteRates')}</Text>
            {profileData.rates.defaultChargeType === 'per-minute' && (
              <View style={styles.defaultTag}>
                <Text style={styles.defaultTagText}>{t('providerProfile.default')}</Text>
              </View>
            )}
          </View>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>{t('providerProfile.audioVideoCallPerMinute')}</Text>
            <TextInput
              style={styles.textInput}
              value={profileData.rates.perMinute.audioVideo.toString()}
              onChangeText={value =>
                handleRateChange('perMinute', 'audioVideo', value)
              }
              placeholder="50"
              placeholderTextColor={COLORS.textSecondary}
              keyboardType="numeric"
            />
            <Text style={styles.rateHint}>
              Same rate applies to both audio and video calls (₹0 = Free)
            </Text>
          </View>
        </View>
      )}

      {/* Per-Hour Rates - Always show */}
      {(profileData.consultationModes.audio ||
        profileData.consultationModes.video) && (
        <View
          style={[
            styles.rateCard,
            {
              backgroundColor:
                profileData.rates.defaultChargeType === 'per-hour'
                  ? '#EFF6FF'
                  : '#F8F9FA',
              borderColor:
                profileData.rates.defaultChargeType === 'per-hour'
                  ? COLORS.primary
                  : '#E5E7EB',
            },
          ]}
        >
          <View style={styles.rateCardHeader}>
            <Text style={styles.rateCardTitle}>{t('providerProfile.perHourRates')}</Text>
            {profileData.rates.defaultChargeType === 'per-hour' && (
              <View style={styles.defaultTag}>
                <Text style={styles.defaultTagText}>{t('providerProfile.default')}</Text>
              </View>
            )}
          </View>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>{t('providerProfile.audioVideoCallPerHour')}</Text>
            <TextInput
              style={styles.textInput}
              value={profileData.rates.perHour.audioVideo.toString()}
              onChangeText={value =>
                handleRateChange('perHour', 'audioVideo', value)
              }
              placeholder="3000"
              placeholderTextColor={COLORS.textSecondary}
              keyboardType="numeric"
            />
            <Text style={styles.rateHint}>
              Same rate applies to both audio and video calls (₹0 = Free)
            </Text>
          </View>
        </View>
      )}

      {/* Pricing Tips */}
      <View style={styles.pricingTips}>
        <Text style={styles.pricingTipsTitle}>{t('providerProfile.pricingStrategy')}</Text>
        <View style={styles.pricingTipsGrid}>
          <View style={styles.pricingTip}>
            <Text style={styles.pricingTipTitle}>{t('providerProfile.perMinutePricing')}</Text>
            <Text style={styles.pricingTipText}>
              {t('providerProfile.quickConsultations')}
            </Text>
            <Text style={styles.pricingTipText}>{t('providerProfile.perMinuteRange')}</Text>
            <Text style={styles.pricingTipText}>{t('providerProfile.goodForBeginners')}</Text>
            <Text style={styles.pricingTipText}>{t('providerProfile.easyToTry')}</Text>
          </View>
          <View style={styles.pricingTip}>
            <Text style={styles.pricingTipTitle}>{t('providerProfile.perHourPricing')}</Text>
            <Text style={styles.pricingTipText}>
              {t('providerProfile.detailedSessions')}
            </Text>
            <Text style={styles.pricingTipText}>{t('providerProfile.perHourRange')}</Text>
            <Text style={styles.pricingTipText}>{t('providerProfile.betterForExperts')}</Text>
            <Text style={styles.pricingTipText}>
              {t('providerProfile.higherEarningPotential')}
            </Text>
          </View>
        </View>
        <View style={styles.currentModeInfo}>
          <Text style={styles.currentModeText}>
            {t('providerProfile.unifiedPricingInfo')}
          </Text>
          <Text style={styles.currentModeText}>
            {t('providerProfile.currentMode')}{' '}
            {profileData.rates.defaultChargeType === 'per-minute'
              ? t('providerProfile.perMinutePricingMode')
              : t('providerProfile.perHourPricingMode')}
          </Text>
        </View>
      </View>
    </View>
  );

  const renderDocuments = () => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('providerProfile.professionalDocuments')}</Text>
        {!isProfileVerified && (
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setShowDocumentModal(true)}
          >
            <VectorIcon name="add" size={20} color={COLORS.primary} />
          </TouchableOpacity>
        )}
      </View>

      <Text style={styles.sectionDescription}>
        {t('providerProfile.documentsDescription')}
      </Text>

      {isProfileVerified && (
        <View style={styles.verifiedBanner}>
          <VectorIcon name="shield-checkmark" size={16} color="#10B981" />
          <Text style={styles.verifiedBannerText}>
            ID proof documents cannot be edited after profile verification
          </Text>
        </View>
      )}

      <View style={styles.documentsContainer}>
        {profileData.documents.map((document, index) => (
          <View key={document.id} style={styles.documentItem}>
            <VectorIcon name="document" size={24} color={COLORS.primary} />
            <View style={styles.documentInfo}>
              <Text style={styles.documentName}>{document.name}</Text>
              <Text style={styles.documentSize}>
                {(document.size / 1024 / 1024).toFixed(2)} MB
              </Text>
            </View>
            {!isProfileVerified && (
              <TouchableOpacity
                style={styles.removeDocumentButton}
                onPress={() => handleRemoveDocument(index)}
              >
                <VectorIcon name="trash" size={20} color={COLORS.error} />
              </TouchableOpacity>
            )}
          </View>
        ))}
        {profileData.documents.length === 0 && (
          <Text style={styles.emptyText}>{t('providerProfile.noDocumentsUploaded')}</Text>
        )}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {renderHeader()}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderProfileVisibility()}
        {renderBasicInfo()}
        {renderSkills()}
        {renderLanguages()}
        {renderConsultationModes()}
        {renderRates()}
        {renderDocuments()}
      </ScrollView>

      {/* Save Button */}
      <View style={styles.saveButtonContainer}>
        <Button
          title={t('providerProfile.saveProviderProfile')}
          onPress={handleSaveProfile}
          loading={loading}
          style={styles.saveButton}
        />
      </View>

      {/* Skill Modal */}
      <Modal
        visible={showSkillModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSkillModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{t('providerProfile.addSkill')}</Text>
            <TextInput
              style={styles.textInput}
              value={newSkill}
              onChangeText={setNewSkill}
              placeholder={t('providerProfile.enterSkillName')}
              placeholderTextColor={COLORS.textSecondary}
              autoFocus
            />
            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                onPress={() => setShowSkillModal(false)}
                variant="outline"
                style={styles.modalButton}
              />
              <Button
                title="Add"
                onPress={handleAddSkill}
                style={styles.modalButton}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Language Modal */}
      <Modal
        visible={showLanguageModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowLanguageModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{t('providerProfile.addLanguage')}</Text>
            <TextInput
              style={styles.textInput}
              value={newLanguage}
              onChangeText={setNewLanguage}
              placeholder={t('providerProfile.enterLanguageName')}
              placeholderTextColor={COLORS.textSecondary}
              autoFocus
            />
            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                onPress={() => setShowLanguageModal(false)}
                variant="outline"
                style={styles.modalButton}
              />
              <Button
                title="Add"
                onPress={handleAddLanguage}
                style={styles.modalButton}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Document Modal */}
      <Modal
        visible={showDocumentModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDocumentModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{t('providerProfile.uploadDocument')}</Text>
            <Text style={styles.modalDescription}>
              {t('providerProfile.uploadDocumentDescription')}
            </Text>
            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                onPress={() => setShowDocumentModal(false)}
                variant="outline"
                style={styles.modalButton}
              />
              <Button
                title={t('providerProfile.chooseFile')}
                onPress={handleDocumentUpload}
                style={styles.modalButton}
              />
            </View>
          </View>
        </View>
      </Modal>

      {loading && <LoadingSpinner overlay text={t('providerProfile.savingProfile')} />}

      {/* Success Overlay */}
      {saveSuccess && (
        <Animated.View
          style={[
            styles.successOverlay,
            {
              opacity: successAnimation,
              transform: [
                {
                  scale: successAnimation.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.8, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.successContent}>
            <VectorIcon
              name="checkmark-circle"
              size={64}
              color={COLORS.success}
            />
            <Text style={styles.successText}>{t('providerProfile.profileUpdated')}</Text>
          </View>
        </Animated.View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    backgroundColor: COLORS.primary,
    padding: SPACING.lg,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    padding: SPACING.sm,
    marginRight: SPACING.md,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: SPACING.xs,
  },
  headerSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  previewButton: {
    padding: SPACING.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: BORDER_RADIUS.md,
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#F5F5F5', // Light gray background for scroll area
  },
  scrollContent: {
    paddingBottom: 100,
  },
  section: {
    backgroundColor: '#FFFFFF', // Force white background for sections
    marginTop: SPACING.md,
    padding: SPACING.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  sectionDescription: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
    lineHeight: 20,
  },
  addButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Profile Visibility
  visibilityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  visibilityInfo: {
    flex: 1,
  },
  visibilityLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  visibilityDescription: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },

  // Photo Upload
  photoContainer: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  photoUpload: {
    width: 120,
    height: 120,
    borderRadius: 60,
    overflow: 'hidden',
  },
  profilePhoto: {
    width: '100%',
    height: '100%',
  },
  photoPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F8F9FA',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderStyle: 'dashed',
  },
  photoText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },

  // Input Fields
  inputContainer: {
    marginBottom: SPACING.md,
  },
  inputLabel: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    backgroundColor: '#FFFFFF',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  inputError: {
    borderColor: '#EF4444',
    borderWidth: 2,
  },
  containerError: {
    borderColor: '#EF4444',
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.sm,
  },
  errorText: {
    fontSize: FONT_SIZES.xs,
    color: '#EF4444',
    marginTop: SPACING.xs,
    marginLeft: SPACING.xs,
  },
  disabledInput: {
    backgroundColor: '#F3F4F6',
    color: '#9CA3AF',
    borderColor: '#D1D5DB',
  },
  disabledNote: {
    fontSize: FONT_SIZES.xs,
    color: '#6B7280',
    marginTop: SPACING.xs,
    marginLeft: SPACING.xs,
    fontStyle: 'italic',
  },
  verifiedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D1FAE5',
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  verifiedBannerText: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    color: '#065F46',
    fontWeight: '500',
  },
  required: {
    color: '#EF4444',
    fontSize: FONT_SIZES.md,
  },
  charCount: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    fontWeight: 'normal',
  },
  rateHint: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    fontStyle: 'italic',
  },

  // Skills
  skillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  skillTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary + '15',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    marginRight: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  skillText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '500',
    marginRight: SPACING.sm,
  },
  removeSkillButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Languages
  languagesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  languageTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.secondary + '15',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    marginRight: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  languageText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.secondary,
    fontWeight: '500',
    marginRight: SPACING.sm,
  },
  removeLanguageButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.secondary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },

  emptyText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },

  // Consultation Modes
  modeContainer: {
    gap: SPACING.md,
  },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.xl,
    borderWidth: 2,
    backgroundColor: '#FFFFFF',
    marginBottom: SPACING.md,
  },
  modeCardActive: {
    backgroundColor: '#F8FAFC',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  modeIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.lg,
  },
  modeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
  },
  modeInfo: {
    flex: 1,
    marginLeft: SPACING.md,
  },
  modeLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  modeDescription: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },

  // Rates
  chargeTypeContainer: {
    marginBottom: SPACING.lg,
  },
  chargeTypeButtons: {
    flexDirection: 'row',
    borderRadius: BORDER_RADIUS.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  chargeTypeButton: {
    flex: 1,
    paddingVertical: SPACING.md,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  chargeTypeButtonActive: {
    backgroundColor: COLORS.primary,
  },
  chargeTypeText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  chargeTypeTextActive: {
    color: '#FFFFFF',
  },
  rateCard: {
    backgroundColor: '#F8F9FA',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 2,
    marginBottom: SPACING.md,
  },
  rateCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  rateCardTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  freeTag: {
    backgroundColor: COLORS.success,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.sm,
  },
  freeTagText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  defaultTag: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.sm,
  },
  defaultTagText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  disabledInput: {
    backgroundColor: '#F3F4F6',
    color: COLORS.textSecondary,
  },
  pricingTips: {
    backgroundColor: '#FEF3C7',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 2,
    borderColor: '#F59E0B',
    marginTop: SPACING.md,
  },
  pricingTipsTitle: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: '#92400E',
    marginBottom: SPACING.md,
  },
  pricingTipsGrid: {
    gap: SPACING.md,
  },
  pricingTip: {
    marginBottom: SPACING.sm,
  },
  pricingTipTitle: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: '#92400E',
    marginBottom: SPACING.xs,
  },
  pricingTipText: {
    fontSize: FONT_SIZES.xs,
    color: '#92400E',
    lineHeight: 16,
  },
  currentModeInfo: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: '#F59E0B',
    marginTop: SPACING.md,
  },
  currentModeText: {
    fontSize: FONT_SIZES.xs,
    color: '#92400E',
    lineHeight: 16,
    marginBottom: SPACING.xs,
  },

  // Documents
  documentsContainer: {
    gap: SPACING.md,
  },
  documentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    backgroundColor: '#F8F9FA',
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  documentInfo: {
    flex: 1,
    marginLeft: SPACING.md,
  },
  documentName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  documentSize: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  removeDocumentButton: {
    padding: SPACING.sm,
  },

  // Save Button
  saveButtonContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    padding: SPACING.lg,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  saveButton: {
    width: '100%',
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },
  modalDescription: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.lg,
    lineHeight: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: SPACING.lg,
  },
  modalButton: {
    flex: 1,
    marginHorizontal: SPACING.xs,
  },
  // Success Overlay
  successOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  successContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.xl * 2,
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  successText: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.success,
    marginTop: SPACING.lg,
  },
});

export default ProviderProfileManagement;
