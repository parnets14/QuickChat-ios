import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import VectorIcon from '../../components/common/VectorIcon';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import { submitRating } from '../../store/actions/consultationActions';
import Button from '../../components/common/Button';

const RatingScreen = ({ route, navigation }) => {
  const { consultationId, providerName, providerPhoto, consultationType } =
    route.params;
  const dispatch = useDispatch();

  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [review, setReview] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [loading, setLoading] = useState(false);

  // Match web app predefined tags exactly
  const predefinedTags = [
    { id: 'helpful', label: 'Helpful', icon: 'thumb-up' },
    { id: 'professional', label: 'Professional', icon: 'account-tie' },
    { id: 'punctual', label: 'Punctual', icon: 'clock' },
    { id: 'knowledgeable', label: 'Knowledgeable', icon: 'star' },
    { id: 'friendly', label: 'Friendly', icon: 'heart' },
    { id: 'patient', label: 'Patient', icon: 'account-heart' },
  ];

  const getRatingText = stars => {
    switch (stars) {
      case 1:
        return 'Poor';
      case 2:
        return 'Fair';
      case 3:
        return 'Good';
      case 4:
        return 'Very Good';
      case 5:
        return 'Excellent';
      default:
        return 'Rate your experience';
    }
  };

  const toggleTag = tagId => {
    setSelectedTags(prev =>
      prev.includes(tagId) ? prev.filter(id => id !== tagId) : [...prev, tagId],
    );
  };

  const handleSubmit = async () => {
    if (rating === 0) {
      Alert.alert(
        'Rating Required',
        'Please select a rating before submitting.',
      );
      return;
    }

    setLoading(true);

    try {
      await dispatch(
        submitRating({
          consultationId,
          rating: {
            stars: rating,
            review: review.trim(),
            tags: selectedTags,
            isAnonymous,
          },
        }),
      ).unwrap();

      Alert.alert(
        'Thank You!',
        'Your rating has been submitted successfully.',
        [
          {
            text: 'OK',
            onPress: () => {
              // Navigate back to main tab navigator and then to Search screen
              navigation.reset({
                index: 0,
                routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
              });
            },
          },
        ],
      );
    } catch (error) {
      Alert.alert(
        'Error',
        error || 'Failed to submit rating. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.surface} />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header - Match web design */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>Rate Your Experience</Text>
            <Text style={styles.headerSubtitle}>
              How was your {consultationType || 'consultation'}?
            </Text>
          </View>
        </View>

        {/* Provider Info - Match web design exactly */}
        <View style={styles.providerSection}>
          <View style={styles.providerAvatar}>
            <Text style={styles.providerInitial}>
              {providerName?.charAt(0).toUpperCase() || 'P'}
            </Text>
          </View>
          <Text style={styles.providerName}>{providerName || 'Provider'}</Text>
          <Text style={styles.providerService}>
            {consultationType || 'consultation'}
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
              What did you like? <Text style={styles.optional}>(Optional)</Text>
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
              Write a review <Text style={styles.optional}>(Optional)</Text>
            </Text>

            <TextInput
              style={styles.reviewInput}
              placeholder="Share your experience to help others..."
              value={review}
              onChangeText={setReview}
              multiline
              numberOfLines={4}
              maxLength={500}
              textAlignVertical="top"
              placeholderTextColor={COLORS.textSecondary}
            />

            <Text style={styles.characterCount}>
              {review.length}/500 characters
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
              <Text style={styles.anonymousText}>Submit anonymously</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Submit Button - Match web design exactly */}
        <View style={styles.submitSection}>
          <Button
            title={
              loading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="small" color={COLORS.surface} />
                  <Text style={styles.loadingText}>Submitting...</Text>
                </View>
              ) : (
                <View style={styles.submitContainer}>
                  <VectorIcon name="send" size={16} color={COLORS.surface} />
                  <Text style={styles.submitText}>
                    {rating === 0 ? 'Please Rate to Continue' : 'Submit Rating'}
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
        </View>
      </ScrollView>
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
    backgroundColor: '#3B82F6', // Blue gradient start color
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
    backgroundColor: '#2563EB', // Blue color like web
    borderRadius: BORDER_RADIUS.md,
    paddingVertical: SPACING.sm,
  },
  disabledButton: {
    backgroundColor: '#D1D5DB',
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
});

export default RatingScreen;
