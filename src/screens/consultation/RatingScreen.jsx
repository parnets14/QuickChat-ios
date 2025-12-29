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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import Icon from '../../components/common/Icon';
import { COLORS, SPACING, FONT_SIZES } from '../../config/constants';
import { submitRating } from '../../store/actions/consultationActions';
import Button from '../../components/common/Button';

const RatingScreen = ({ route, navigation }) => {
  const { consultationId, providerName, providerPhoto } = route.params;
  const dispatch = useDispatch();
  
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const ratingTags = [
    'Helpful', 'Professional', 'Knowledgeable', 'Patient',
    'Clear Communication', 'Problem Solved', 'Friendly',
    'Quick Response', 'Good Advice', 'Experienced'
  ];
  
  const ratingDescriptions = {
    1: 'Poor',
    2: 'Fair',
    3: 'Good',
    4: 'Very Good',
    5: 'Excellent'
  };
  
  const handleTagPress = (tag) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(prev => prev.filter(t => t !== tag));
    } else {
      setSelectedTags(prev => [...prev, tag]);
    }
  };
  
  const handleSubmit = async () => {
    if (rating === 0) {
      Alert.alert('Rating Required', 'Please select a rating before submitting.');
      return;
    }
    
    setLoading(true);
    
    try {
      await dispatch(submitRating({
        consultationId,
        rating: {
          stars: rating,
          review: review.trim(),
          tags: selectedTags,
          isAnonymous,
        }
      })).unwrap();
      
      Alert.alert(
        'Thank You!',
        'Your rating has been submitted successfully.',
        [
          {
            text: 'OK',
            onPress: () => navigation.navigate('ConsultationsScreen')
          }
        ]
      );
    } catch (error) {
      Alert.alert('Error', error || 'Failed to submit rating. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  
  const handleSkip = () => {
    Alert.alert(
      'Skip Rating',
      'Are you sure you want to skip rating this consultation?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Skip',
          onPress: () => navigation.navigate('ConsultationsScreen')
        }
      ]
    );
  };
  
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.surface} />
      
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="arrow-back" size={24} color={COLORS.textPrimary} />
          </TouchableOpacity>
          
          <Text style={styles.headerTitle}>Rate Your Experience</Text>
          
          <TouchableOpacity
            style={styles.skipButton}
            onPress={handleSkip}
          >
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        </View>
        
        {/* Provider Info */}
        <View style={styles.providerSection}>
          <View style={styles.providerAvatar}>
            <Text style={styles.providerInitial}>
              {providerName?.charAt(0).toUpperCase() || 'P'}
            </Text>
          </View>
          <Text style={styles.providerName}>
            {providerName || 'Provider'}
          </Text>
          <Text style={styles.sectionSubtitle}>
            How was your consultation experience?
          </Text>
        </View>
        
        {/* Star Rating */}
        <View style={styles.ratingSection}>
          <Text style={styles.sectionTitle}>Your Rating</Text>
          
          <View style={styles.starsContainer}>
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity
                key={star}
                style={styles.starButton}
                onPress={() => setRating(star)}
              >
                <Icon
                  name="star"
                  size={40}
                  color={star <= rating ? "#F59E0B" : "#E5E7EB"}
                />
              </TouchableOpacity>
            ))}
          </View>
          
          {rating > 0 && (
            <Text style={styles.ratingDescription}>
              {ratingDescriptions[rating]}
            </Text>
          )}
        </View>
        
        {/* Review Text */}
        <View style={styles.reviewSection}>
          <Text style={styles.sectionTitle}>
            Write a Review <Text style={styles.optional}>(Optional)</Text>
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
          />
          
          <Text style={styles.characterCount}>
            {review.length}/500 characters
          </Text>
        </View>
        
        {/* Tags Section */}
        {rating >= 4 && (
          <View style={styles.tagsSection}>
            <Text style={styles.sectionTitle}>What did you like?</Text>
            
            <View style={styles.tagsContainer}>
              {ratingTags.map((tag) => (
                <TouchableOpacity
                  key={tag}
                  style={[
                    styles.tagButton,
                    selectedTags.includes(tag) && styles.selectedTag
                  ]}
                  onPress={() => handleTagPress(tag)}
                >
                  <Text style={[
                    styles.tagText,
                    selectedTags.includes(tag) && styles.selectedTagText
                  ]}>
                    {tag}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
        
        {/* Anonymous Option */}
        <View style={styles.anonymousSection}>
          <TouchableOpacity
            style={styles.anonymousOption}
            onPress={() => setIsAnonymous(!isAnonymous)}
          >
            <Icon
              name={isAnonymous ? "check-box" : "check-box-outline-blank"}
              size={24}
              color={COLORS.primary}
            />
            <View style={styles.anonymousTextContainer}>
              <Text style={styles.anonymousText}>Submit anonymously</Text>
              <Text style={styles.anonymousSubtext}>
                Your name won't be shown with this review
              </Text>
            </View>
          </TouchableOpacity>
        </View>
        
        {/* Submit Button */}
        <View style={styles.submitSection}>
          <Button
            title={loading ? "Submitting..." : "Submit Rating"}
            onPress={handleSubmit}
            disabled={rating === 0 || loading}
            style={[
              styles.submitButton,
              (rating === 0 || loading) && styles.disabledButton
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
    backgroundColor: COLORS.background,
  },
  content: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    padding: SPACING.xs,
  },
  headerTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  skipButton: {
    padding: SPACING.xs,
  },
  skipText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
  },
  providerSection: {
    alignItems: 'center',
    paddingVertical: SPACING.xl,
    backgroundColor: COLORS.surface,
  },
  providerAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  providerInitial: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    color: COLORS.surface,
  },
  providerName: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  sectionSubtitle: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  ratingSection: {
    alignItems: 'center',
    paddingVertical: SPACING.xl,
    backgroundColor: COLORS.surface,
    marginTop: SPACING.sm,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
  },
  starsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  starButton: {
    padding: SPACING.xs,
    marginHorizontal: SPACING.xs,
  },
  ratingDescription: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '500',
    color: COLORS.primary,
  },
  reviewSection: {
    padding: SPACING.lg,
    backgroundColor: COLORS.surface,
    marginTop: SPACING.sm,
  },
  optional: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: 'normal',
  },
  reviewInput: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: SPACING.md,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    minHeight: 100,
    marginBottom: SPACING.xs,
  },
  characterCount: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'right',
  },
  tagsSection: {
    padding: SPACING.lg,
    backgroundColor: COLORS.surface,
    marginTop: SPACING.sm,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: SPACING.sm,
  },
  tagButton: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: COLORS.background,
    marginRight: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  selectedTag: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  tagText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  selectedTagText: {
    color: COLORS.surface,
  },
  anonymousSection: {
    padding: SPACING.lg,
    backgroundColor: COLORS.surface,
    marginTop: SPACING.sm,
  },
  anonymousOption: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  anonymousTextContainer: {
    flex: 1,
    marginLeft: SPACING.sm,
  },
  anonymousText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  anonymousSubtext: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  submitSection: {
    padding: SPACING.lg,
    backgroundColor: COLORS.surface,
    marginTop: SPACING.sm,
    marginBottom: SPACING.xl,
  },
  submitButton: {
    backgroundColor: COLORS.primary,
  },
  disabledButton: {
    backgroundColor: COLORS.textSecondary,
  },
});

export default RatingScreen;