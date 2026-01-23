import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigation } from '@react-navigation/native';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import {
  selectUser,
  selectGuest,
  selectTokens,
  selectIsGuest,
} from '../../store/slices/authSlice';
import { updateUser } from '../../store/actions/authActions';
import { setGuest } from '../../store/slices/authSlice';
import VectorIcon from '../../components/common/VectorIcon';
import { apiService } from '../../services/api';
import { useTranslation } from 'react-i18next';

const GuestProfileEditScreen = () => {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const guest = useSelector(selectGuest);
  const tokens = useSelector(selectTokens);
  const isGuest = useSelector(selectIsGuest);

  // Use guest data for guest users
  const currentUser = isGuest ? guest : user;

  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    bio: '',
  });

  useEffect(() => {
    // Initialize form with current user data
    if (currentUser) {
      setFormData({
        name: currentUser.name || currentUser.fullName || '',
        bio: currentUser.bio || '',
      });
    }
  }, [currentUser]);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const validateForm = () => {
    if (!formData.name.trim()) {
      Alert.alert('Validation Error', 'Name is required');
      return false;
    }

    if (formData.name.trim().length < 2) {
      Alert.alert(
        'Validation Error',
        'Name must be at least 2 characters long',
      );
      return false;
    }

    if (formData.bio.length > 500) {
      Alert.alert('Validation Error', 'Bio must be less than 500 characters');
      return false;
    }

    return true;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    try {
      setLoading(true);

      // For guest users, we'll update the local Redux state
      // In a real app, you might want to save to AsyncStorage or a guest API endpoint
      const updatedUserData = {
        ...currentUser,
        name: formData.name.trim(),
        fullName: formData.name.trim(),
        bio: formData.bio.trim(),
      };

      // Update Redux state directly for guest users
      dispatch(setGuest(updatedUserData));

      Alert.alert('Success', 'Your profile has been updated successfully!', [
        {
          text: 'OK',
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error) {
      console.error('Error updating guest profile:', error);
      Alert.alert('Error', 'Failed to update profile. Please try again.', [
        { text: 'OK' },
      ]);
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
      <Text style={styles.headerTitle}>Edit Profile</Text>
      <TouchableOpacity
        style={[styles.saveButton, loading && styles.saveButtonDisabled]}
        onPress={handleSave}
        disabled={loading}
      >
        <Text
          style={[
            styles.saveButtonText,
            loading && styles.saveButtonTextDisabled,
          ]}
        >
          {loading ? 'Saving...' : 'Save'}
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderProfileAvatar = () => (
    <View style={styles.avatarSection}>
      <View style={styles.avatarContainer}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {formData.name.charAt(0).toUpperCase() || 'G'}
          </Text>
        </View>
        <View style={styles.guestBadge}>
          <VectorIcon name="person" size={12} color={COLORS.warning} />
          <Text style={styles.guestBadgeText}>Guest</Text>
        </View>
      </View>
      <Text style={styles.avatarSubtext}>
        Create a full account to upload a profile photo
      </Text>
    </View>
  );

  const renderFormFields = () => (
    <View style={styles.formContainer}>
      {/* Name Field */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Name *</Text>
        <TextInput
          style={styles.textInput}
          value={formData.name}
          onChangeText={value => handleInputChange('name', value)}
          placeholder="Enter your name"
          placeholderTextColor={COLORS.textSecondary}
          maxLength={50}
          autoCapitalize="words"
          returnKeyType="next"
        />
        <Text style={styles.characterCount}>{formData.name.length}/50</Text>
      </View>

      {/* Bio Field */}
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>Bio</Text>
        <TextInput
          style={[styles.textInput, styles.textArea]}
          value={formData.bio}
          onChangeText={value => handleInputChange('bio', value)}
          placeholder="Tell others about yourself..."
          placeholderTextColor={COLORS.textSecondary}
          maxLength={500}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
          returnKeyType="done"
        />
        <Text style={styles.characterCount}>{formData.bio.length}/500</Text>
      </View>
    </View>
  );

  const renderGuestLimitations = () => (
    <View style={styles.limitationsCard}>
      <View style={styles.limitationsHeader}>
        <VectorIcon name="info" size={20} color={COLORS.info} />
        <Text style={styles.limitationsTitle}>Guest Account Limitations</Text>
      </View>
      <View style={styles.limitationsList}>
        <View style={styles.limitationItem}>
          <VectorIcon name="close" size={16} color={COLORS.error} />
          <Text style={styles.limitationText}>Cannot upload profile photo</Text>
        </View>
        <View style={styles.limitationItem}>
          <VectorIcon name="close" size={16} color={COLORS.error} />
          <Text style={styles.limitationText}>
            Limited profile customization
          </Text>
        </View>
        <View style={styles.limitationItem}>
          <VectorIcon name="close" size={16} color={COLORS.error} />
          <Text style={styles.limitationText}>
            No professional verification
          </Text>
        </View>
      </View>
      <TouchableOpacity
        style={styles.upgradeButton}
        onPress={() => {
          Alert.alert(
            'Create Full Account',
            'Would you like to create a full account to unlock all features?',
            [
              { text: 'Later', style: 'cancel' },
              {
                text: 'Create Account',
                onPress: () => navigation.navigate('Register'),
              },
            ],
          );
        }}
      >
        <VectorIcon name="arrow-forward" size={16} color={COLORS.primary} />
        <Text style={styles.upgradeButtonText}>Upgrade to Full Account</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {renderHeader()}

      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {renderProfileAvatar()}
          {renderFormFields()}
          {renderGuestLimitations()}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
  },
  headerTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
    flex: 1,
    textAlign: 'center',
    marginHorizontal: SPACING.md,
  },
  saveButton: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.lg,
  },
  saveButtonDisabled: {
    backgroundColor: COLORS.textSecondary,
  },
  saveButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  saveButtonTextDisabled: {
    color: '#FFFFFF',
    opacity: 0.7,
  },
  keyboardAvoid: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  avatarSection: {
    alignItems: 'center',
    paddingVertical: SPACING.xl,
    backgroundColor: '#FFFFFF',
    marginBottom: SPACING.md,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: SPACING.md,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: COLORS.primary,
  },
  avatarText: {
    fontSize: 36,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  guestBadge: {
    position: 'absolute',
    bottom: -5,
    right: -5,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.warning,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  guestBadgeText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 4,
  },
  avatarSubtext: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    maxWidth: 250,
  },
  formContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    marginBottom: SPACING.md,
  },
  inputContainer: {
    marginBottom: SPACING.lg,
  },
  inputLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: BORDER_RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    backgroundColor: '#FFFFFF',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  characterCount: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    textAlign: 'right',
    marginTop: SPACING.xs,
  },
  limitationsCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.info + '30',
  },
  limitationsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  limitationsTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: SPACING.sm,
  },
  limitationsList: {
    marginBottom: SPACING.lg,
  },
  limitationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  limitationText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginLeft: SPACING.sm,
    flex: 1,
  },
  upgradeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary + '10',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.primary + '30',
  },
  upgradeButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.primary,
    marginLeft: SPACING.sm,
  },
});

export default GuestProfileEditScreen;
