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
import { apiService } from '../../services/api';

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
  const errorScaleAnim = useState(new Animated.Value(0))[0];

  // ── Report / Block state ──────────────────────────────────────────────────
  const [showReportSection, setShowReportSection] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [shouldBlock, setShouldBlock] = useState(false);

  const reportReasons = [
    { value: 'inappropriate_behavior', label: 'Inappropriate Behavior' },
    { value: 'harassment',             label: 'Harassment' },
    { value: 'spam',                   label: 'Spam' },
    { value: 'fraud',                  label: 'Fraud' },
    { value: 'offensive_content',      label: 'Offensive Content' },
    { value: 'other',                  label: 'Other' },
  ];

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

  // Auto-show report section when rating is 1 star
  useEffect(() => {
    if (rating === 1) setShowReportSection(true);
  }, [rating]);

  // Prevent back button from closing without rating
  useEffect(() => {
    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        // Prevent back navigation - user must submit rating
        if (rating === 0) {
          showError(t('rating.errors.selectRating'));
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

  const handleSubmit = async (blockUser = false) => {
    console.log('⭐ ========== SUBMIT RATING PRESSED ==========');
    console.log('⭐ blockUser:', blockUser);
    console.log('⭐ rating:', rating);
    console.log('⭐ showReportSection:', showReportSection);
    console.log('⭐ reportReason:', reportReason);
    console.log('⭐ reportDescription:', reportDescription);
    console.log('⭐ participantId:', participantId);
    console.log('⭐ consultationId:', consultationId);
    console.log('⭐ apiService type:', typeof apiService);
    console.log('⭐ apiService.submitReport type:', typeof apiService?.submitReport);

    if (rating === 0) {
      showError(t('rating.errors.selectRating'));
      return;
    }

    // Validate report fields if report section is shown
    if (showReportSection) {
      if (!reportReason) {
        showError('Please select a reason for reporting');
        return;
      }
      if (!reportDescription.trim()) {
        showError('Please add a description of what happened');
        return;
      }
    }

    console.log('⭐ Validation passed, setting loading...');
    setLoading(true);

    // 1. Submit rating (non-blocking — proceed even if already rated)
    console.log('⭐ Step 1: Submitting rating...');
    try {
      const ratingData = {
        stars: rating,
        review: review.trim(),
        tags: selectedTags,
        isAnonymous,
        ratedBy: isProvider ? 'provider' : 'client',
        ratedUserId: participantId,
      };
      console.log('⭐ ratingData:', JSON.stringify(ratingData));
      await dispatch(submitRating({ consultationId, rating: ratingData })).unwrap();
      console.log('✅ Rating submitted successfully');
    } catch (error) {
      console.warn('⚠️ Rating error (non-fatal, continuing):', JSON.stringify(error));
    }

    // 2. Submit report if section is open
    if (showReportSection) {
      console.log('⭐ Step 2: Submitting report...');
      try {
        const payload = {
          reportedUserId: participantId,
          consultationId,
          reason: reportReason,
          description: reportDescription.trim(),
          shouldBlock: blockUser,
        };
        console.log('⭐ report payload:', JSON.stringify(payload));
        const reportRes = await apiService.submitReport(payload);
        console.log('✅ Report submitted:', JSON.stringify(reportRes?.data));
      } catch (reportError) {
        const errMsg = reportError?.response?.data?.message || reportError?.message || 'Unknown error';
        console.error('❌ Report failed:', errMsg);
        console.error('❌ Report error status:', reportError?.response?.status);
        console.error('❌ Report error full:', JSON.stringify(reportError?.response?.data));
        setLoading(false);
        showError('Failed to submit report: ' + errMsg);
        return;
      }
    }

    console.log('⭐ Step 3: Showing success modal...');
    setLoading(false);
    setShowSuccessModal(true);
    Animated.spring(scaleAnim, {
      toValue: 1, tension: 50, friction: 7, useNativeDriver: true,
    }).start();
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

  const showError = (msg) => {
    setErrorMessage(msg);
    errorScaleAnim.setValue(0);
    setShowErrorModal(true);
    Animated.spring(errorScaleAnim, {
      toValue: 1, tension: 50, friction: 7, useNativeDriver: true,
    }).start();
  };

  const handleErrorClose = () => {
    setShowErrorModal(false);
    errorScaleAnim.setValue(0);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.surface} />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header - Match web design */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.headerBackButton}
            onPress={() => {
              if (rating === 0) {
                showError(t('rating.errors.selectRating'));
              } else {
                navigation.goBack();
              }
            }}
          >
            <VectorIcon name="arrow-back" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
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

        {/* ── Report Toggle (shown when rating > 1 and report not yet open) ── */}
        {rating > 0 && rating !== 1 && !showReportSection && (
          <View style={styles.reportToggleWrapper}>
            <TouchableOpacity
              style={styles.reportToggleButton}
              onPress={() => setShowReportSection(true)}
              activeOpacity={0.7}
            >
              <VectorIcon name="flag" size={15} color={COLORS.error} />
              <Text style={styles.reportToggleText}>Report this user</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── Report Section ── */}
        {showReportSection && (
          <View style={styles.reportSection}>
            <View style={styles.reportCard}>
            {/* Header */}
            <View style={styles.reportHeader}>
              <View style={styles.reportHeaderIcon}>
                <VectorIcon name="alert-circle" size={18} color={COLORS.error} />
              </View>
              <Text style={styles.reportHeaderText}>
                {rating === 1 ? 'Report Issue' : 'Report User'}
              </Text>
              {rating !== 1 && (
                <TouchableOpacity
                  onPress={() => {
                    setShowReportSection(false);
                    setReportReason('');
                    setReportDescription('');
                    setShouldBlock(false);
                  }}
                  style={styles.reportCloseBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <VectorIcon name="close" size={18} color={COLORS.textSecondary} />
                </TouchableOpacity>
              )}
            </View>

            {rating === 1 && (
              <View style={styles.reportWarning}>
                <VectorIcon name="emoticon-sad-outline" size={16} color="#92400E" />
                <Text style={styles.reportWarningText}>
                  Sorry about the bad experience. Help us understand what went wrong.
                </Text>
              </View>
            )}

            {/* Reason picker */}
            <Text style={styles.reportLabel}>
              Reason <Text style={styles.required}>*</Text>
            </Text>
            <View style={styles.reasonList}>
              {reportReasons.map(r => (
                <TouchableOpacity
                  key={r.value}
                  style={[styles.reasonOption, reportReason === r.value && styles.reasonOptionSelected]}
                  onPress={() => setReportReason(r.value)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.radio, reportReason === r.value && styles.radioSelected]}>
                    {reportReason === r.value && <View style={styles.radioInner} />}
                  </View>
                  <Text style={[styles.reasonText, reportReason === r.value && styles.reasonTextSelected]}>
                    {r.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Description */}
            <Text style={[styles.reportLabel, { marginTop: SPACING.md }]}>
              Description <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={styles.reportInput}
              placeholder="Describe what happened..."
              placeholderTextColor={COLORS.textSecondary}
              multiline
              numberOfLines={3}
              value={reportDescription}
              onChangeText={setReportDescription}
              textAlignVertical="top"
              maxLength={1000}
            />
            <Text style={styles.charCount}>{reportDescription.length}/1000</Text>

            {/* Info box */}
            <View style={styles.infoBox}>
              <Text style={styles.infoBoxTitle}>Choose how to proceed:</Text>
              <Text style={styles.infoBoxText}>• Report Only — admin notified, user can still contact you</Text>
              <Text style={styles.infoBoxText}>• Report & Block — admin notified + user cannot contact you</Text>
            </View>
            </View>
          </View>
        )}

        {/* Submit Button(s) */}
        <View style={styles.submitSection}>
          {showReportSection ? (
            // Two buttons when report section is open
            <>
              <TouchableOpacity
                style={[styles.reportOnlyButton, (rating === 0 || loading) && styles.disabledButton]}
                onPress={() => handleSubmit(false)}
                disabled={rating === 0 || loading}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <VectorIcon name="flag" size={16} color="#fff" />
                    <Text style={styles.reportButtonText}>Report Only</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.reportBlockButton, (rating === 0 || loading) && styles.disabledButton]}
                onPress={() => handleSubmit(true)}
                disabled={rating === 0 || loading}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <VectorIcon name="ban" size={16} color="#fff" />
                    <Text style={styles.reportButtonText}>Report & Block</Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          ) : (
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
              onPress={() => handleSubmit(false)}
              disabled={rating === 0 || loading}
              style={[
                styles.submitButton,
                (rating === 0 || loading) && styles.disabledButton,
              ]}
            />
          )}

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
                transform: [{ scale: errorScaleAnim }],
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
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  headerBackButton: {
    marginRight: SPACING.sm,
    padding: SPACING.xs,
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
  // ── Report / Block styles ─────────────────────────────────────────────────
  reportToggleWrapper: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  reportToggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: '#FFF5F5',
  },
  reportToggleText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.error,
    fontWeight: '600',
  },
  reportSection: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  reportCard: {
    backgroundColor: '#FEF2F2',
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: '#FECACA',
    overflow: 'hidden',
    padding: SPACING.md,
  },
  reportHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: SPACING.md,
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#FECACA',
  },
  reportHeaderIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reportHeaderText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.error,
    flex: 1,
  },
  reportCloseBtn: {
    padding: 4,
  },
  reportWarning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFFBEB',
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.sm,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: SPACING.md,
  },
  reportWarningText: {
    fontSize: FONT_SIZES.sm,
    color: '#92400E',
    lineHeight: 20,
    flex: 1,
  },
  reportLabel: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  required: {
    color: COLORS.error,
  },
  reasonList: {
    gap: 6,
  },
  reasonOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: SPACING.sm,
    backgroundColor: '#fff',
    borderRadius: BORDER_RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  reasonOptionSelected: {
    backgroundColor: '#FEF2F2',
    borderColor: COLORS.error,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: COLORS.error,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.error,
  },
  reasonText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.text,
    flex: 1,
  },
  reasonTextSelected: {
    fontWeight: '600',
    color: COLORS.error,
  },
  reportInput: {
    backgroundColor: '#fff',
    borderRadius: BORDER_RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.sm,
    fontSize: FONT_SIZES.md,
    color: COLORS.text,
    minHeight: 80,
  },
  charCount: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    textAlign: 'right',
    marginTop: 4,
    marginBottom: SPACING.sm,
  },
  infoBox: {
    backgroundColor: '#EFF6FF',
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.sm,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginBottom: SPACING.sm,
  },
  infoBoxTitle: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: '#1E40AF',
    marginBottom: 4,
  },
  infoBoxText: {
    fontSize: FONT_SIZES.xs,
    color: '#1D4ED8',
    lineHeight: 18,
  },
  reportOnlyButton: {
    backgroundColor: '#EA580C',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: BORDER_RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: SPACING.sm,
  },
  reportBlockButton: {
    backgroundColor: '#DC2626',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: BORDER_RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  reportButtonText: {
    color: '#fff',
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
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
