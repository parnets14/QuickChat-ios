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
  isProvider = false,
}) => {
  const { t } = useTranslation();
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState('');
  const [hoveredStar, setHoveredStar] = useState(0);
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

  const handleSubmit = () => {
    if (rating === 0) {
      return; // Don't submit without rating
    }
    onSubmit({ rating, review });
    // Reset form
    setRating(0);
    setReview('');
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

            {/* Buttons */}
            <View style={[
              styles.buttonContainer,
              isSmallScreen && styles.buttonContainerSmall
            ]}>
              <TouchableOpacity
                style={[
                  styles.submitButton,
                  rating === 0 && styles.submitButtonDisabled,
                  isSmallScreen && styles.submitButtonSmall,
                ]}
                onPress={handleSubmit}
                disabled={rating === 0}
                activeOpacity={0.8}
              >
                <VectorIcon 
                  name="checkmark-circle" 
                  size={isSmallScreen ? 18 : 20} 
                  color={COLORS.textLight} 
                />
                <Text style={[
                  styles.submitButtonText,
                  isSmallScreen && styles.submitButtonTextSmall
                ]}>{t('callComponents.submitReview')}</Text>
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
});

export default CallReviewModal;
