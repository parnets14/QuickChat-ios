import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Modal,
  Animated,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import VectorIcon from '../../components/common/VectorIcon';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import { submitRating } from '../../store/actions/consultationActions';
import Button from '../../components/common/Button';
import { useTranslation } from 'react-i18next';
import { selectUser, selectGuest, selectIsGuest } from '../../store/slices/authSlice';

const RatingScreen = ({ route, navigation }) => {
  const { t } = useTranslation();
  const { 
    consultationId, 
    participantName, // Can be provider or client name
    participantPhoto, 
    participantId,
    consultationType,
    isProvider = false, // Who is doing the rating
  } = route.params;
  const dispatch = useDispatch();
  
  // Get user/guest state for debugging
  const user = useSelector(selectUser);
  const guest = useSelector(selectGuest);
  const isGuest = useSelector(selectIsGuest);

  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [review, setReview] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const scaleAnim = useState(new Animated.Value(0))[0];

  // Log user state on mount for debugging
  useEffect(() => {
    console.log('⭐ RatingScreen mounted with user state:', {
      isGuest,
      userName: isGuest ? guest?.name : user?.fullName,
      userId: isGuest ? guest?.id : user?._id,
      consultationId,
      participantId,
      isProvider,
    });
  }, []);

  // Prevent back button from closing without rating
  useEffect(() => {
    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        // Prevent back navigation - user must submit rating
        if (rating === 0) {
          setErrorMessage(t('rating.errors.selectRating'));
          setShowErrorModal(true);
        }
        return true; // Prevent default back behavior
      }
    );

    return () => backHandler.remove();
  }, [rating]);

  // Match web app predefined tags exactly
  const predefinedTags = [
    { id: 'helpful', label: t('rating.tags.helpful'), icon: 'thumb-up' },
    { id: 'professional', label: t('rating.tags.professional'), icon: 'account-tie' },
    { id: 'punctual', label: t('rating.tags.punctual'), icon: 'clock' },
    { id: 'knowledgeable', label: t('rating.tags.knowledgeable'), icon: 'star' },
    { id: 'friendly', label: t('rating.tags.friendly'), icon: 'heart' },
    { id: 'patient', label: t('rating.tags.patient'), icon: 'account-heart' },
  ];

  const getRatingText = stars => {
    switch (stars) {
      case 1:
        return t('rating.ratingText.poor');
      case 2:
        return t('rating.ratingText.fair');
      case 3:
        return t('rating.ratingText.good');
      case 4:
        return t('rating.ratingText.veryGood');
      case 5:
        return t('rating.ratingText.excellent');
      default:
        return t('rating.ratingText.default');
    }
  };

  const toggleTag = tagId => {
    setSelectedTags(prev =>
      prev.includes(tagId) ? prev.filter(id => id !== tagId) : [...prev, tagId],
    );
  };

  const handleSubmit = async () => {
    console.log('⭐ ========== SUBMIT RATING PRESSED ==========');
    console.log('⭐ Rating:', rating);
    console.log('⭐ Review:', review);
    console.log('⭐ Tags:', selectedTags);
    console.log('⭐ Is Anonymous:', isAnonymous);
    console.log('⭐ Consultation ID:', consultationId);
    console.log('⭐ Participant ID:', participantId);
    console.log('⭐ Is Provider:', isProvider);
    
    if (rating === 0) {
      console.log('❌ No rating selected');
      setErrorMessage(t('rating.errors.selectRating'));
      setShowErrorModal(true);
      return;
    }

    setLoading(true);
    console.log('⭐ Submitting rating to API...');

    try {
      const ratingData = {
        stars: rating,
        review: review.trim(),
        tags: selectedTags,
        isAnonymous,
        ratedBy: isProvider ? 'provider' : 'client',
        ratedUserId: participantId,
      };
      
      console.log('⭐ Rating data:', ratingData);
      
      const result = await dispatch(
        submitRating({
          consultationId,
          rating: ratingData,
        }),
      ).unwrap();

      console.log('✅ Rating submitted successfully:', result);

      // Show success modal
      setShowSuccessModal(true);
      
      // Animate modal
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }).start();

    } catch (error) {
      console.error('❌ Rating submission failed:', error);
      console.error('❌ Error type:', typeof error);
      console.error('❌ Error details:', JSON.stringify(error, null, 2));
      
      const errorMsg = error?.message || error || t('rating.errors.submitFailed');
      console.error('❌ Showing error:', errorMsg);
      
      setErrorMessage(errorMsg);
      setShowErrorModal(true);
    } finally {
      setLoading(false);
      console.log('⭐ Rating submission complete');
    }
  };

  const handleSuccessClose = () => {
    setShowSuccessModal(false);
    scaleAnim.setValue(0);
    // Navigate back to main tab navigator and then to Search screen
    navigation.reset({
      index: 0,
      routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
    });
  };

  const handleErrorClose = () => {
    setShowErrorModal(false);
    scaleAnim.setValue(0);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.surface} />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header - Match web design */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>{t('rating.title')}</Text>
            <Text style={styles.headerSubtitle}>
              {t('rating.subtitle', { type: consultationType || t('rating.consultation') })}
            </Text>
          </View>
        </View>

        {/* Participant Info - Match web design exactly */}
        <View style={styles.providerSection}>
          <View style={styles.providerAvatar}>
            <Text style={styles.providerInitial}>
              {participantName?.charAt(0).toUpperCase() || 'U'}
            </Text>
          </View>
          <Text style={styles.providerName}>{participantName || t('rating.user')}</Text>
          <Text style={styles.providerService}>
            {isProvider ? t('rating.client') : t('rating.provider')} • {consultationType || t('rating.consultation')}
          </Text>
        </View>

        {/* Star Rating - Match web design exactly */}
        <View style={styles.ratingSection}>
          <Text style={styles.ratingTitle}>
            {getRatingText(hoveredRating || rating)}
          </Text>

          <View style={styles.starsContainer}>
            {[1, 2, 3, 4, 5].map(star => (
              <TouchableOpacity
                key={star}
                style={styles.starButton}
                onPress={() => setRating(star)}
                onPressIn={() => setHoveredRating(star)}
                onPressOut={() => setHoveredRating(0)}
              >
                <VectorIcon
                  name="star"
                  size={32}
                  color={
                    star <= (hoveredRating || rating) ? '#F59E0B' : '#E5E7EB'
                  }
                />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Tags Section - Match web design exactly */}
        {rating > 0 && (
          <View style={styles.tagsSection}>
            <Text style={styles.sectionTitle}>
              {t('rating.whatDidYouLike')} <Text style={styles.optional}>({t('rating.optional')})</Text>
            </Text>

            <View style={styles.tagsContainer}>
              {predefinedTags.map(tag => {
                const isSelected = selectedTags.includes(tag.id);
                return (
                  <TouchableOpacity
                    key={tag.id}
                    style={[styles.tagButton, isSelected && styles.selectedTag]}
                    onPress={() => toggleTag(tag.id)}
                  >
                    <VectorIcon
                      name={tag.icon}
                      size={16}
                      color={isSelected ? COLORS.surface : COLORS.textSecondary}
                      style={styles.tagIcon}
                    />
                    <Text
                      style={[
                        styles.tagText,
                        isSelected && styles.selectedTagText,
                      ]}
                    >
                      {tag.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Review Text - Match web design exactly */}
        {rating > 0 && (
          <View style={styles.reviewSection}>
            <Text style={styles.sectionTitle}>
              {t('rating.writeReview')} <Text style={styles.optional}>({t('rating.optional')})</Text>
            </Text>

            <TextInput
              style={styles.reviewInput}
              placeholder={t('rating.reviewPlaceholder')}
              value={review}
              onChangeText={setReview}
              multiline
              numberOfLines={4}
              maxLength={500}
              textAlignVertical="top"
              placeholderTextColor={COLORS.textSecondary}
            />

            <Text style={styles.characterCount}>
              {t('rating.characterCount', { count: review.length, max: 500 })}
            </Text>
          </View>
        )}

        {/* Anonymous Option - Match web design exactly */}
        {rating > 0 && (
          <View style={styles.anonymousSection}>
            <TouchableOpacity
              style={styles.anonymousOption}
              onPress={() => setIsAnonymous(!isAnonymous)}
            >
              <VectorIcon
                name={
                  isAnonymous ? 'checkbox-marked' : 'checkbox-blank-outline'
                }
                size={20}
                color={COLORS.primary}
              />
              <Text style={styles.anonymousText}>{t('rating.submitAnonymously')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Submit Button */}
        <View style={styles.submitSection}>
          <Button
            title={
              loading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="small" color={COLORS.surface} />
                  <Text style={styles.loadingText}>{t('rating.submitting')}</Text>
                </View>
              ) : (
                <View style={styles.submitContainer}>
                  <VectorIcon name="send" size={16} color={COLORS.surface} />
                  <Text style={styles.submitText}>
                    {rating === 0 ? t('rating.pleaseRateToContinue') : t('rating.submitRating')}
                  </Text>
                </View>
              )
            }
            onPress={handleSubmit}
            disabled={rating === 0 || loading}
            style={[
              styles.submitButton,
              (rating === 0 || loading) && styles.disabledButton,
            ]}
          />
          
          {/* Warning message when no rating selected */}
          {rating === 0 && (
            <Text style={styles.warningText}>
              {t('rating.ratingRequired')}
            </Text>
          )}
        </View>
      </ScrollView>

      {/* Success Modal */}
      <Modal
        visible={showSuccessModal}
        transparent
        animationType="fade"
        onRequestClose={handleSuccessClose}
      >
        <View style={styles.modalOverlay}>
          <Animated.View
            style={[
              styles.modalContainer,
              {
                transform: [{ scale: scaleAnim }],
              },
            ]}
          >
            {/* Success Icon */}
            <View style={styles.successIconContainer}>
              <VectorIcon name="checkmark-circle" size={64} color="#10B981" />
            </View>

            {/* Title */}
            <Text style={styles.modalTitle}>{t('rating.thankYou')}</Text>

            {/* Message */}
            <Text style={styles.modalMessage}>
              {t('rating.successMessage')}
            </Text>

            {/* OK Button */}
            <TouchableOpacity
              style={styles.modalButton}
              onPress={handleSuccessClose}
              activeOpacity={0.8}
            >
              <Text style={styles.modalButtonText}>{t('common.ok')}</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Modal>

      {/* Error Modal */}
      <Modal
        visible={showErrorModal}
        transparent
        animationType="fade"
        onRequestClose={handleErrorClose}
      >
        <View style={styles.modalOverlay}>
          <Animated.View
            style={[
              styles.modalContainer,
              {
                transform: [{ scale: scaleAnim }],
              },
            ]}
          >
            {/* Error Icon */}
            <View style={styles.errorIconContainer}>
              <VectorIcon name="close-circle" size={64} color="#EF4444" />
            </View>

            {/* Title */}
            <Text style={styles.modalTitle}>{t('common.error')}</Text>

            {/* Message */}
            <Text style={styles.modalMessage}>{errorMessage}</Text>

            {/* OK Button */}
            <TouchableOpacity
              style={[styles.modalButton, styles.errorButton]}
              onPress={handleErrorClose}
              activeOpacity={0.8}
            >
              <Text style={styles.modalButtonText}>{t('common.ok')}</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000CC', // Semi-transparent black background like web modal
  },
  content: {
    flex: 1,
    margin: SPACING.lg,
    marginTop: '20%', // Center the modal vertically
    marginBottom: '20%',
  },
  header: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: BORDER_RADIUS.lg,
    borderTopRightRadius: BORDER_RADIUS.lg,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerContent: {
    alignItems: 'flex-start',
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
  providerSection: {
    alignItems: 'center',
    paddingVertical: SPACING.lg,
    backgroundColor: COLORS.surface,
  },
  providerAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#1AB5AF', // Blue gradient start color
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  providerInitial: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.surface,
  },
  providerName: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  providerService: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  ratingSection: {
    alignItems: 'center',
    paddingVertical: SPACING.lg,
    backgroundColor: COLORS.surface,
  },
  ratingTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '500',
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
  },
  starsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  starButton: {
    padding: SPACING.xs,
  },
  tagsSection: {
    padding: SPACING.lg,
    backgroundColor: COLORS.surface,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '500',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  optional: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: 'normal',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  tagButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedTag: {
    backgroundColor: '#DBEAFE',
    borderColor: '#BFDBFE',
  },
  tagIcon: {
    marginRight: SPACING.xs,
  },
  tagText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  selectedTagText: {
    color: '#1D4ED8',
  },
  reviewSection: {
    padding: SPACING.lg,
    backgroundColor: COLORS.surface,
  },
  reviewInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.sm,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    minHeight: 100,
    marginBottom: SPACING.xs,
    textAlignVertical: 'top',
  },
  characterCount: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    textAlign: 'right',
  },
  anonymousSection: {
    padding: SPACING.lg,
    backgroundColor: COLORS.surface,
  },
  anonymousOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  anonymousText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textPrimary,
  },
  submitSection: {
    padding: SPACING.lg,
    backgroundColor: COLORS.surface,
    borderBottomLeftRadius: BORDER_RADIUS.lg,
    borderBottomRightRadius: BORDER_RADIUS.lg,
  },
  submitButton: {
    backgroundColor: '#1BB4AD', // Blue color like web
    borderRadius: BORDER_RADIUS.md,
    paddingVertical: SPACING.sm,
  },
  disabledButton: {
    backgroundColor: '#D1D5DB',
  },
  skipButton: {
    marginTop: SPACING.md,
    paddingVertical: SPACING.sm,
    alignItems: 'center',
  },
  skipText: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZES.md,
    fontWeight: '500',
    textDecorationLine: 'underline',
  },
  warningText: {
    fontSize: FONT_SIZES.sm,
    color: '#EF4444',
    textAlign: 'center',
    marginTop: SPACING.sm,
    fontWeight: '500',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  loadingText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.md,
    fontWeight: '500',
  },
  submitContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  submitText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.md,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 32,
    width: '85%',
    maxWidth: 400,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  successIconContainer: {
    marginBottom: 16,
  },
  errorIconContainer: {
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 12,
    textAlign: 'center',
  },
  modalMessage: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  modalButton: {
    backgroundColor: '#10B981',
    paddingVertical: 14,
    paddingHorizontal: 48,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
  },
  errorButton: {
    backgroundColor: '#EF4444',
  },
  modalButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default RatingScreen;
