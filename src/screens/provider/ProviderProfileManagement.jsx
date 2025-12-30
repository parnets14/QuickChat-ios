import React, { useState, useEffect } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { launchImageLibrary } from 'react-native-image-picker';
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS } from '../../config/constants';
import { selectUser, selectTokens } from '../../store/slices/authSlice';
import VectorIcon from '../../components/common/VectorIcon';
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { API_BASE_URL } from '../../config/api';

const ProviderProfileManagement = ({ navigation }) => {
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const tokens = useSelector(selectTokens);
  
  const [loading, setLoading] = useState(false);
  const [showSkillModal, setShowSkillModal] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [newSkill, setNewSkill] = useState('');
  const [newLanguage, setNewLanguage] = useState('');
  const [showDocumentModal, setShowDocumentModal] = useState(false);
  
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
    if (user) {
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
        rates: user.rates || prev.rates,
        documents: user.documents || [],
        education: user.education || '',
        experience: user.experience || '',
        certifications: user.certifications || [],
        availability: user.availability || prev.availability,
      }));
    }
  }, [user]);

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
    setProfileData(prev => ({
      ...prev,
      rates: {
        ...prev.rates,
        [type]: {
          ...prev.rates[type],
          [subType]: parseInt(value) || 0,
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

  const handleRemoveSkill = (index) => {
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

  const handleRemoveLanguage = (index) => {
    setProfileData(prev => ({
      ...prev,
      languagesKnown: prev.languagesKnown.filter((_, i) => i !== index),
    }));
  };

  const handlePhotoUpload = () => {
    const options = {
      mediaType: 'photo',
      includeBase64: false,
      maxHeight: 2000,
      maxWidth: 2000,
    };

    launchImageLibrary(options, (response) => {
      if (response.didCancel || response.error) {
        return;
      }

      if (response.assets && response.assets[0]) {
        setProfileData(prev => ({
          ...prev,
          profilePhoto: response.assets[0].uri,
        }));
      }
    });
  };

  const handleDocumentUpload = async () => {
    Alert.alert(
      'Document Upload',
      'Document upload feature will be available in the next update. For now, you can manage documents through the web version.',
      [{ text: 'OK' }]
    );
    setShowDocumentModal(false);
  };

  const handleRemoveDocument = (index) => {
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
      ]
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

  const handleSaveProfile = async () => {
    setLoading(true);
    try {
      const accessToken = tokens?.accessToken;
      if (!accessToken) {
        Alert.alert('Error', 'Authentication required. Please login again.');
        navigation.navigate('Login');
        return;
      }

      // Prepare profile data for API
      const profileUpdateData = {
        fullName: profileData.fullName,
        profession: profileData.profession,
        bio: profileData.bio,
        skills: profileData.skills,
        languagesKnown: profileData.languagesKnown,
        isProfileVisible: profileData.isProfileVisible,
        consultationModes: profileData.consultationModes,
        rates: profileData.rates,
        education: profileData.education,
        experience: profileData.experience,
        availability: profileData.availability,
      };

      const response = await fetch(`${API_BASE_URL}/users/profile`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(profileUpdateData),
      });

      const result = await response.json();
      
      if (result.success) {
        Alert.alert('Success', 'Provider profile updated successfully!', [
          { text: 'OK', onPress: () => navigation.goBack() }
        ]);
      } else {
        Alert.alert('Error', result.message || 'Failed to update profile');
      }
    } catch (error) {
      console.error('Error saving profile:', error);
      Alert.alert('Error', 'Failed to update profile. Please try again.');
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
        <VectorIcon name="arrow-back" size={24} color={COLORS.textPrimary} />
      </TouchableOpacity>
      <View style={styles.headerContent}>
        <Text style={styles.headerTitle}>Provider Profile</Text>
        <Text style={styles.headerSubtitle}>Manage your professional profile</Text>
      </View>
    </View>
  );

  const renderProfileVisibility = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Profile Visibility</Text>
      <View style={styles.visibilityContainer}>
        <View style={styles.visibilityInfo}>
          <Text style={styles.visibilityLabel}>Make Profile Public</Text>
          <Text style={styles.visibilityDescription}>
            Allow clients to find and contact you
          </Text>
        </View>
        <Switch
          value={profileData.isProfileVisible}
          onValueChange={(value) => handleInputChange('isProfileVisible', value)}
          trackColor={{ false: '#E5E7EB', true: COLORS.primary + '40' }}
          thumbColor={profileData.isProfileVisible ? COLORS.primary : '#9CA3AF'}
        />
      </View>
    </View>
  );

  const renderBasicInfo = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Basic Information</Text>
      
      {/* Profile Photo */}
      <View style={styles.photoContainer}>
        <TouchableOpacity style={styles.photoUpload} onPress={handlePhotoUpload}>
          {profileData.profilePhoto ? (
            <Image source={{ uri: profileData.profilePhoto }} style={styles.profilePhoto} />
          ) : (
            <View style={styles.photoPlaceholder}>
              <VectorIcon name="camera" size={32} color={COLORS.textSecondary} />
              <Text style={styles.photoText}>Add Photo</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Full Name */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Full Name</Text>
        <TextInput
          style={styles.textInput}
          value={profileData.fullName}
          onChangeText={(value) => handleInputChange('fullName', value)}
          placeholder="Enter your full name"
          placeholderTextColor={COLORS.textSecondary}
        />
      </View>

      {/* Profession */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Profession</Text>
        <TextInput
          style={styles.textInput}
          value={profileData.profession}
          onChangeText={(value) => handleInputChange('profession', value)}
          placeholder="e.g., Software Developer, Doctor, Teacher"
          placeholderTextColor={COLORS.textSecondary}
        />
      </View>

      {/* Bio */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Bio</Text>
        <TextInput
          style={[styles.textInput, styles.textArea]}
          value={profileData.bio}
          onChangeText={(value) => handleInputChange('bio', value)}
          placeholder="Tell clients about yourself and your expertise..."
          placeholderTextColor={COLORS.textSecondary}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />
      </View>

      {/* Education */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Education</Text>
        <TextInput
          style={styles.textInput}
          value={profileData.education}
          onChangeText={(value) => handleInputChange('education', value)}
          placeholder="e.g., B.Tech Computer Science, MBA"
          placeholderTextColor={COLORS.textSecondary}
        />
      </View>

      {/* Experience */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Experience</Text>
        <TextInput
          style={[styles.textInput, styles.textArea]}
          value={profileData.experience}
          onChangeText={(value) => handleInputChange('experience', value)}
          placeholder="Describe your professional experience..."
          placeholderTextColor={COLORS.textSecondary}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
        />
      </View>
    </View>
  );

  const renderSkills = () => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Skills & Expertise</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowSkillModal(true)}
        >
          <VectorIcon name="add" size={20} color={COLORS.primary} />
        </TouchableOpacity>
      </View>
      
      <View style={styles.skillsContainer}>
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
          <Text style={styles.emptyText}>No skills added yet</Text>
        )}
      </View>
    </View>
  );

  const renderLanguages = () => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Languages Known</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowLanguageModal(true)}
        >
          <VectorIcon name="add" size={20} color={COLORS.primary} />
        </TouchableOpacity>
      </View>
      
      <View style={styles.languagesContainer}>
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
          <Text style={styles.emptyText}>No languages added yet</Text>
        )}
      </View>
    </View>
  );

  const renderConsultationModes = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Consultation Modes</Text>
      
      <View style={styles.modeContainer}>
        <View style={styles.modeItem}>
          <VectorIcon name="chatbubble" size={20} color="#2563EB" />
          <View style={styles.modeInfo}>
            <Text style={styles.modeLabel}>Chat Consultation</Text>
            <Text style={styles.modeDescription}>Text-based messaging (Always Free)</Text>
          </View>
          <Switch
            value={profileData.consultationModes.chat}
            onValueChange={(value) => handleConsultationModeChange('chat', value)}
            trackColor={{ false: '#E5E7EB', true: '#2563EB40' }}
            thumbColor={profileData.consultationModes.chat ? '#2563EB' : '#9CA3AF'}
          />
        </View>

        <View style={styles.modeItem}>
          <VectorIcon name="mic" size={20} color="#7C3AED" />
          <View style={styles.modeInfo}>
            <Text style={styles.modeLabel}>Audio Calls</Text>
            <Text style={styles.modeDescription}>Voice-only consultation</Text>
          </View>
          <Switch
            value={profileData.consultationModes.audio}
            onValueChange={(value) => handleConsultationModeChange('audio', value)}
            trackColor={{ false: '#E5E7EB', true: '#7C3AED40' }}
            thumbColor={profileData.consultationModes.audio ? '#7C3AED' : '#9CA3AF'}
          />
        </View>

        <View style={styles.modeItem}>
          <VectorIcon name="videocam" size={20} color="#DC2626" />
          <View style={styles.modeInfo}>
            <Text style={styles.modeLabel}>Video Calls</Text>
            <Text style={styles.modeDescription}>Face-to-face consultation</Text>
          </View>
          <Switch
            value={profileData.consultationModes.video}
            onValueChange={(value) => handleConsultationModeChange('video', value)}
            trackColor={{ false: '#E5E7EB', true: '#DC262640' }}
            thumbColor={profileData.consultationModes.video ? '#DC2626' : '#9CA3AF'}
          />
        </View>
      </View>
    </View>
  );

  const renderRates = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Pricing</Text>
      
      {/* Default Charge Type */}
      <View style={styles.chargeTypeContainer}>
        <Text style={styles.inputLabel}>Default Pricing Model</Text>
        <View style={styles.chargeTypeButtons}>
          <TouchableOpacity
            style={[
              styles.chargeTypeButton,
              profileData.rates.defaultChargeType === 'per-minute' && styles.chargeTypeButtonActive
            ]}
            onPress={() => handleInputChange('rates', { ...profileData.rates, defaultChargeType: 'per-minute' })}
          >
            <Text style={[
              styles.chargeTypeText,
              profileData.rates.defaultChargeType === 'per-minute' && styles.chargeTypeTextActive
            ]}>
              Per Minute
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.chargeTypeButton,
              profileData.rates.defaultChargeType === 'per-hour' && styles.chargeTypeButtonActive
            ]}
            onPress={() => handleInputChange('rates', { ...profileData.rates, defaultChargeType: 'per-hour' })}
          >
            <Text style={[
              styles.chargeTypeText,
              profileData.rates.defaultChargeType === 'per-hour' && styles.chargeTypeTextActive
            ]}>
              Per Hour
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Per-Minute Rates */}
      {profileData.rates.defaultChargeType === 'per-minute' && (
        <View style={styles.rateCard}>
          <Text style={styles.rateCardTitle}>⏱️ Per-Minute Rates</Text>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Audio & Video Call Rate (₹/minute)</Text>
            <TextInput
              style={styles.textInput}
              value={profileData.rates.perMinute.audioVideo.toString()}
              onChangeText={(value) => handleRateChange('perMinute', 'audioVideo', value)}
              placeholder="50"
              placeholderTextColor={COLORS.textSecondary}
              keyboardType="numeric"
            />
            <Text style={styles.rateHint}>
              Recommended: ₹5-50 per minute for quick consultations
            </Text>
          </View>
        </View>
      )}

      {/* Per-Hour Rates */}
      {profileData.rates.defaultChargeType === 'per-hour' && (
        <View style={styles.rateCard}>
          <Text style={styles.rateCardTitle}>🕐 Per-Hour Rates</Text>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Audio & Video Call Rate (₹/hour)</Text>
            <TextInput
              style={styles.textInput}
              value={profileData.rates.perHour.audioVideo.toString()}
              onChangeText={(value) => handleRateChange('perHour', 'audioVideo', value)}
              placeholder="3000"
              placeholderTextColor={COLORS.textSecondary}
              keyboardType="numeric"
            />
            <Text style={styles.rateHint}>
              Recommended: ₹300-3000 per hour for detailed sessions
            </Text>
          </View>
        </View>
      )}
    </View>
  );

  const renderDocuments = () => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Professional Documents</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowDocumentModal(true)}
        >
          <VectorIcon name="add" size={20} color={COLORS.primary} />
        </TouchableOpacity>
      </View>
      
      <Text style={styles.sectionDescription}>
        Upload certificates, licenses, degrees, or other professional documents to build trust with clients.
      </Text>
      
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
            <TouchableOpacity
              style={styles.removeDocumentButton}
              onPress={() => handleRemoveDocument(index)}
            >
              <VectorIcon name="trash" size={20} color={COLORS.error} />
            </TouchableOpacity>
          </View>
        ))}
        {profileData.documents.length === 0 && (
          <Text style={styles.emptyText}>No documents uploaded yet</Text>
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
          title="Save Provider Profile"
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
            <Text style={styles.modalTitle}>Add Skill</Text>
            <TextInput
              style={styles.textInput}
              value={newSkill}
              onChangeText={setNewSkill}
              placeholder="Enter skill name"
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
            <Text style={styles.modalTitle}>Add Language</Text>
            <TextInput
              style={styles.textInput}
              value={newLanguage}
              onChangeText={setNewLanguage}
              placeholder="Enter language name"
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
            <Text style={styles.modalTitle}>Upload Document</Text>
            <Text style={styles.modalDescription}>
              Upload certificates, licenses, degrees, or other professional documents (PDF or Images)
            </Text>
            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                onPress={() => setShowDocumentModal(false)}
                variant="outline"
                style={styles.modalButton}
              />
              <Button
                title="Choose File"
                onPress={handleDocumentUpload}
                style={styles.modalButton}
              />
            </View>
          </View>
        </View>
      </Modal>

      {loading && <LoadingSpinner overlay text="Saving profile..." />}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF', // Force white background
  },
  header: {
    backgroundColor: '#FFFFFF', // Force white background
    padding: SPACING.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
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
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  headerSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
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
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  rateCardTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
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
});

export default ProviderProfileManagement;