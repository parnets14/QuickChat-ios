import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  ScrollView,
  Animated,
  Dimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import VectorIcon from '../common/VectorIcon';
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS } from '../../config/constants';

const { width } = Dimensions.get('window');

const CallReviewModal = ({
  visible,
  onClose,
  onSubmit,
  participantName,
  participantId,
  consultationId,
  isProvider = false,
}) => {
  const { t } = useTranslation();
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState('');
  const [hoveredStar, setHoveredStar] = useState(0);
  const [showReportSection, setShowReportSection] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [shouldBlock, setShouldBlock] = useState(false);
  const scaleAnim = React.useRef(new Animated.Value(0)).current;

  // Responsive dimensions
  const [screenDimensions, setScreenDimensions] = React.useState(Dimensions.get('window'));
  
  React.useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      setScreenDimensions(window);
    });
    return () => subscription?.remove();
  }, []);

  const isSmallScreen = screenDimensions.width < 375 || screenDimensions.height < 667;
  const isMediumScreen = screenDimensions.width >= 375 && screenDimensions.width < 414;

  React.useEffect(() => {
    if (visible) {
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }).start();
    } else {
      scaleAnim.setValue(0);
    }
  }, [visible]);

  // Auto-show report section when rating is 1 star
  React.useEffect(() => {
    if (rating === 1) {
      setShowReportSection(true);
    }
  }, [rating]);

  const reportReasons = [
    { value: 'inappropriate_behavior', label: t('callComponents.inappropriateBehavior') || 'Inappropriate Behavior' },
    { value: 'harassment', label: t('callComponents.harassment') || 'Harassment' },
    { value: 'spam', label: t('callComponents.spam') || 'Spam' },
    { value: 'fraud', label: t('callComponents.fraud') || 'Fraud' },
    { value: 'offensive_content', label: t('callComponents.offensiveContent') || 'Offensive Content' },
    { value: 'other', label: t('callComponents.other') || 'Other' },
  ];

  const handleSubmit = () => {
    if (rating === 0) {
      return; // Don't submit without rating
    }

    // Validate report if report section is shown
    if (showReportSection && rating === 1) {
      if (!reportReason) {
        alert(t('callComponents.selectReportReason') || 'Please select a reason for reporting');
        return;
      }
      if (!reportDescription.trim()) {
        alert(t('callComponents.provideReportDescription') || 'Please provide a description for your report');
        return;
      }
    }

    onSubmit({ 
      rating, 
      review,
      // Report data
      shouldReport: showReportSection && rating === 1,
      reportData: (showReportSection && rating === 1) ? {
        reason: reportReason,
        description: reportDescription.trim(),
        shouldBlock,
      } : null,
    });
    
    // Reset form
    setRating(0);
    setReview('');
    setShowReportSection(false);
    setReportReason('');
    setReportDescription('');
    setShouldBlock(false);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {}} // Prevent closing without rating
    >
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.modalContainer,
            isSmallScreen && styles.modalContainerSmall,
            {
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <ScrollView 
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.scrollContent,
              isSmallScreen && styles.scrollContentSmall
            ]}
          >
            {/* Header */}
            <View style={[
              styles.header,
              isSmallScreen && styles.headerSmall
            ]}>
              <View style={[
                styles.iconContainer,
                isSmallScreen && styles.iconContainerSmall
              ]}>
                <VectorIcon name="star" size={isSmallScreen ? 32 : 40} color={COLORS.warning} />
              </View>
              <Text style={[
                styles.title,
                isSmallScreen && styles.titleSmall
              ]}>{t('callComponents.rateYourCall')}</Text>
              <Text style={[
                styles.subtitle,
                isSmallScreen && styles.subtitleSmall
              ]}>
                {t('callComponents.howWasYourCall', { name: participantName })}
              </Text>
            </View>

            {/* Star Rating */}
            <View style={[
              styles.ratingContainer,
              isSmallScreen && styles.ratingContainerSmall
            ]}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity
                  key={star}
                  onPress={() => setRating(star)}
                  onPressIn={() => setHoveredStar(star)}
                  onPressOut={() => setHoveredStar(0)}
                  activeOpacity={0.7}
                  style={styles.starButton}
                >
                  <VectorIcon
                    name={star <= (hoveredStar || rating) ? 'star' : 'star-outline'}
                    size={isSmallScreen ? 40 : 48}
                    color={star <= (hoveredStar || rating) ? COLORS.warning : COLORS.border}
                  />
                </TouchableOpacity>
              ))}
            </View>

            {/* Rating Text */}
            {rating > 0 && (
              <Text style={[
                styles.ratingText,
                isSmallScreen && styles.ratingTextSmall
              ]}>
                {rating === 1 && t('callComponents.poor')}
                {rating === 2 && t('callComponents.fair')}
                {rating === 3 && t('callComponents.good')}
                {rating === 4 && t('callComponents.veryGood')}
                {rating === 5 && t('callComponents.excellent')}
              </Text>
            )}

            {/* Review Input */}
            <View style={[
              styles.reviewContainer,
              isSmallScreen && styles.reviewContainerSmall
            ]}>
              <Text style={[
                styles.reviewLabel,
                isSmallScreen && styles.reviewLabelSmall
              ]}>
                {t('callComponents.shareExperience')}
              </Text>
              <TextInput
                style={[
                  styles.reviewInput,
                  isSmallScreen && styles.reviewInputSmall
                ]}
                placeholder={t('callComponents.tellUsAboutCall')}
                placeholderTextColor={COLORS.textSecondary}
                multiline
                numberOfLines={4}
                value={review}
                onChangeText={setReview}
                textAlignVertical="top"
              />
            </View>

            {/* Report Section Toggle Button */}
            {rating > 0 && rating !== 1 && !showReportSection && (
              <TouchableOpacity
                style={[
                  styles.reportToggleButton,
                  isSmallScreen && styles.reportToggleButtonSmall
                ]}
                onPress={() => setShowReportSection(true)}
                activeOpacity={0.7}
              >
                <VectorIcon name="flag" size={isSmallScreen ? 16 : 18} color={COLORS.error} />
                <Text style={[
                  styles.reportToggleText,
                  isSmallScreen && styles.reportToggleTextSmall
                ]}>
                  {t('callComponents.reportUser') || 'Report User'}
                </Text>
              </TouchableOpacity>
            )}

            {/* Report Section */}
            {showReportSection && (
              <View style={[
                styles.reportSection,
                isSmallScreen && styles.reportSectionSmall
              ]}>
                <View style={styles.reportHeader}>
                  <VectorIcon name="alert-circle" size={20} color={COLORS.error} />
                  <Text style={[
                    styles.reportHeaderText,
                    isSmallScreen && styles.reportHeaderTextSmall
                  ]}>
                    {rating === 1 
                      ? t('callComponents.reportIssue') || 'Report Issue'
                      : t('callComponents.reportUser') || 'Report User'}
                  </Text>
                </View>

                {rating === 1 && (
                  <View style={styles.reportWarning}>
                    <Text style={[
                      styles.reportWarningText,
                      isSmallScreen && styles.reportWarningTextSmall
                    ]}>
                      {t('callComponents.badExperienceMessage') || "We're sorry you had a bad experience. Please help us understand what went wrong."}
                    </Text>
                  </View>
                )}

                {/* Report Reason Picker */}
                <View style={styles.reportField}>
                  <Text style={[
                    styles.reportLabel,
                    isSmallScreen && styles.reportLabelSmall
                  ]}>
                    {t('callComponents.reasonForReporting') || 'Reason for reporting'} <Text style={styles.required}>*</Text>
                  </Text>
                  <View style={styles.pickerContainer}>
                    {reportReasons.map((reason) => (
                      <TouchableOpacity
                        key={reason.value}
                        style={[
                          styles.reasonOption,
                          reportReason === reason.value && styles.reasonOptionSelected,
                          isSmallScreen && styles.reasonOptionSmall
                        ]}
                        onPress={() => setReportReason(reason.value)}
                        activeOpacity={0.7}
                      >
                        <View style={[
                          styles.radioButton,
                          reportReason === reason.value && styles.radioButtonSelected
                        ]}>
                          {reportReason === reason.value && (
                            <View style={styles.radioButtonInner} />
                          )}
                        </View>
                        <Text style={[
                          styles.reasonText,
                          reportReason === reason.value && styles.reasonTextSelected,
                          isSmallScreen && styles.reasonTextSmall
                        ]}>
                          {reason.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {/* Report Description */}
                <View style={styles.reportField}>
                  <Text style={[
                    styles.reportLabel,
                    isSmallScreen && styles.reportLabelSmall
                  ]}>
                    {t('callComponents.description') || 'Description'} <Text style={styles.required}>*</Text>
                  </Text>
                  <TextInput
                    style={[
                      styles.reportInput,
                      isSmallScreen && styles.reportInputSmall
                    ]}
                    placeholder={t('callComponents.provideDetails') || 'Please provide details about the issue...'}
                    placeholderTextColor={COLORS.textSecondary}
                    multiline
                    numberOfLines={3}
                    value={reportDescription}
                    onChangeText={setReportDescription}
                    textAlignVertical="top"
                    maxLength={1000}
                  />
                  <Text style={styles.charCount}>
                    {reportDescription.length}/1000
                  </Text>
                </View>

                {/* Block Option */}
                <TouchableOpacity
                  style={[
                    styles.blockOption,
                    isSmallScreen && styles.blockOptionSmall
                  ]}
                  onPress={() => setShouldBlock(!shouldBlock)}
                  activeOpacity={0.7}
                >
                  <View style={[
                    styles.checkbox,
                    shouldBlock && styles.checkboxChecked
                  ]}>
                    {shouldBlock && (
                      <VectorIcon name="checkmark" size={16} color={COLORS.textLight} />
                    )}
                  </View>
                  <View style={styles.blockOptionContent}>
                    <View style={styles.blockOptionHeader}>
                      <VectorIcon name="ban" size={16} color={COLORS.error} />
                      <Text style={[
                        styles.blockOptionTitle,
                        isSmallScreen && styles.blockOptionTitleSmall
                      ]}>
                        {t('callComponents.alsoBlockUser') || 'Also block this user'}
                      </Text>
                    </View>
                    <Text style={[
                      styles.blockOptionDescription,
                      isSmallScreen && styles.blockOptionDescriptionSmall
                    ]}>
                      {t('callComponents.blockDescription') || "They won't be able to contact you or see your profile"}
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* Cancel Report */}
                {rating !== 1 && (
                  <TouchableOpacity
                    onPress={() => {
                      setShowReportSection(false);
                      setReportReason('');
                      setReportDescription('');
                      setShouldBlock(false);
                    }}
                    style={styles.cancelReportButton}
                  >
                    <Text style={styles.cancelReportText}>
                      {t('callComponents.cancelReport') || 'Cancel report'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Buttons */}
            <View style={[
              styles.buttonContainer,
              isSmallScreen && styles.buttonContainerSmall
            ]}>
              <TouchableOpacity
                style={[
                  styles.submitButton,
                  showReportSection && styles.submitButtonReport,
                  rating === 0 && styles.submitButtonDisabled,
                  isSmallScreen && styles.submitButtonSmall,
                ]}
                onPress={handleSubmit}
                disabled={rating === 0}
                activeOpacity={0.8}
              >
                <VectorIcon 
                  name={showReportSection ? "flag" : "checkmark-circle"} 
                  size={isSmallScreen ? 18 : 20} 
                  color={COLORS.textLight} 
                />
                <Text style={[
                  styles.submitButtonText,
                  isSmallScreen && styles.submitButtonTextSmall
                ]}>
                  {showReportSection 
                    ? (shouldBlock 
                        ? t('callComponents.submitReportAndBlock') || 'Submit Report & Block'
                        : t('callComponents.submitReport') || 'Submit Report')
                    : t('callComponents.submitReview')}
                </Text>
              </TouchableOpacity>

              {rating === 0 && (
                <Text style={[
                  styles.warningText,
                  isSmallScreen && styles.warningTextSmall
                ]}>
                  {t('callComponents.pleaseRateToSubmit')}
                </Text>
              )}
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    width: width - 40,
    maxWidth: 450,
    maxHeight: '80%',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  modalContainerSmall: {
    width: width - 32,
    maxHeight: '85%',
  },
  scrollContent: {
    padding: 24,
  },
  scrollContentSmall: {
    padding: 16,
  },
  header: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  headerSmall: {
    marginBottom: SPACING.lg,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: `${COLORS.warning}15`,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  iconContainerSmall: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginBottom: SPACING.sm,
  },
  title: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: SPACING.xs,
    textAlign: 'center',
  },
  titleSmall: {
    fontSize: FONT_SIZES.xl,
  },
  subtitle: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  subtitleSmall: {
    fontSize: FONT_SIZES.sm,
    lineHeight: 20,
  },
  ratingContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
    gap: 8,
  },
  ratingContainerSmall: {
    gap: 4,
    marginBottom: SPACING.sm,
  },
  starButton: {
    padding: 4,
  },
  ratingText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.warning,
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },
  ratingTextSmall: {
    fontSize: FONT_SIZES.md,
    marginBottom: SPACING.md,
  },
  reviewContainer: {
    marginBottom: SPACING.xl,
  },
  reviewContainerSmall: {
    marginBottom: SPACING.lg,
  },
  reviewLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: SPACING.sm,
  },
  reviewLabelSmall: {
    fontSize: FONT_SIZES.sm,
  },
  reviewInput: {
    backgroundColor: COLORS.background,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    fontSize: FONT_SIZES.md,
    color: COLORS.text,
    minHeight: 100,
  },
  reviewInputSmall: {
    padding: SPACING.sm,
    fontSize: FONT_SIZES.sm,
    minHeight: 80,
  },
  buttonContainer: {
    gap: SPACING.md,
  },
  buttonContainerSmall: {
    gap: SPACING.sm,
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: BORDER_RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitButtonSmall: {
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  submitButtonDisabled: {
    backgroundColor: COLORS.border,
    opacity: 0.5,
  },
  submitButtonText: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },
  submitButtonTextSmall: {
    fontSize: FONT_SIZES.sm,
  },
  skipButton: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  skipButtonSmall: {
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  skipButtonText: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },
  skipButtonTextSmall: {
    fontSize: FONT_SIZES.sm,
  },
  warningText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.error,
    textAlign: 'center',
    marginTop: SPACING.sm,
    fontWeight: '500',
  },
  warningTextSmall: {
    fontSize: FONT_SIZES.xs,
  },
  // Report Section Styles
  reportToggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginTop: SPACING.md,
  },
  reportToggleButtonSmall: {
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  reportToggleText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.error,
    fontWeight: '600',
  },
  reportToggleTextSmall: {
    fontSize: FONT_SIZES.sm,
  },
  reportSection: {
    marginTop: SPACING.md,
    padding: SPACING.md,
    backgroundColor: `${COLORS.error}10`,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: `${COLORS.error}30`,
  },
  reportSectionSmall: {
    padding: SPACING.sm,
  },
  reportHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: SPACING.md,
  },
  reportHeaderText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLORS.error,
  },
  reportHeaderTextSmall: {
    fontSize: FONT_SIZES.md,
  },
  reportWarning: {
    backgroundColor: `${COLORS.warning}20`,
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.sm,
    borderWidth: 1,
    borderColor: `${COLORS.warning}40`,
    marginBottom: SPACING.md,
  },
  reportWarningText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.text,
    lineHeight: 20,
  },
  reportWarningTextSmall: {
    fontSize: FONT_SIZES.xs,
    lineHeight: 18,
  },
  reportField: {
    marginBottom: SPACING.md,
  },
  reportLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: SPACING.sm,
  },
  reportLabelSmall: {
    fontSize: FONT_SIZES.sm,
  },
  required: {
    color: COLORS.error,
  },
  pickerContainer: {
    gap: SPACING.xs,
  },
  reasonOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: SPACING.sm,
    backgroundColor: COLORS.background,
    borderRadius: BORDER_RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  reasonOptionSmall: {
    padding: SPACING.xs,
  },
  reasonOptionSelected: {
    backgroundColor: `${COLORS.error}15`,
    borderColor: COLORS.error,
  },
  radioButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioButtonSelected: {
    borderColor: COLORS.error,
  },
  radioButtonInner: {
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
  reasonTextSmall: {
    fontSize: FONT_SIZES.sm,
  },
  reasonTextSelected: {
    fontWeight: '600',
    color: COLORS.error,
  },
  reportInput: {
    backgroundColor: COLORS.background,
    borderRadius: BORDER_RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.sm,
    fontSize: FONT_SIZES.md,
    color: COLORS.text,
    minHeight: 80,
  },
  reportInputSmall: {
    padding: SPACING.xs,
    fontSize: FONT_SIZES.sm,
    minHeight: 70,
  },
  charCount: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    marginTop: 4,
    textAlign: 'right',
  },
  blockOption: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: SPACING.md,
    backgroundColor: `${COLORS.error}15`,
    borderRadius: BORDER_RADIUS.sm,
    borderWidth: 1,
    borderColor: `${COLORS.error}30`,
  },
  blockOptionSmall: {
    padding: SPACING.sm,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkboxChecked: {
    backgroundColor: COLORS.error,
    borderColor: COLORS.error,
  },
  blockOptionContent: {
    flex: 1,
  },
  blockOptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  blockOptionTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
  },
  blockOptionTitleSmall: {
    fontSize: FONT_SIZES.sm,
  },
  blockOptionDescription: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  blockOptionDescriptionSmall: {
    fontSize: FONT_SIZES.xs,
    lineHeight: 16,
  },
  cancelReportButton: {
    paddingVertical: SPACING.sm,
    alignItems: 'center',
  },
  cancelReportText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textDecorationLine: 'underline',
  },
  submitButtonReport: {
    backgroundColor: COLORS.error,
  },
});

export default CallReviewModal;
