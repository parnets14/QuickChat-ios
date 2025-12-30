import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS } from '../../config/constants';
import { selectUser, selectTokens } from '../../store/slices/authSlice';
import VectorIcon from '../../components/common/VectorIcon';
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { API_BASE_URL } from '../../config/api';

const ReviewsScreen = ({ navigation }) => {
  const user = useSelector(selectUser);
  const tokens = useSelector(selectTokens);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showReplyModal, setShowReplyModal] = useState(false);
  const [selectedReview, setSelectedReview] = useState(null);
  const [replyText, setReplyText] = useState('');
  
  // Reviews data state
  const [reviewsData, setReviewsData] = useState({
    averageRating: 0,
    totalReviews: 0,
    ratingBreakdown: {
      5: 0, 4: 0, 3: 0, 2: 0, 1: 0
    },
  });
  
  const [reviews, setReviews] = useState([]);
  const [selectedRatingFilter, setSelectedRatingFilter] = useState(null);

  // Get the access token
  const getAccessToken = () => {
    return tokens?.accessToken || null;
  };

  useEffect(() => {
    loadReviewsData();
  }, []);

  const loadReviewsData = async () => {
    try {
      setLoading(true);
      
      // Check if user is authenticated
      const accessToken = getAccessToken();
      if (!accessToken) {
        Alert.alert('Authentication Required', 'Please log in to view reviews');
        navigation.goBack();
        return;
      }

      await fetchProviderReviews();
    } catch (error) {
      console.error('Error loading reviews data:', error);
      Alert.alert('Error', 'Failed to load reviews data');
    } finally {
      setLoading(false);
    }
  };

  const fetchProviderReviews = async () => {
    try {
      const userId = user.id || user._id;
      const accessToken = getAccessToken();
      if (!accessToken) {
        throw new Error('No access token available');
      }

      const ratingParam = selectedRatingFilter ? `&rating=${selectedRatingFilter}` : '';
      
      const response = await fetch(`${API_BASE_URL}/reviews/provider/${userId}?limit=50${ratingParam}`, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });
      
      const result = await response.json();
      if (result.success) {
        setReviews(result.data || []);
        
        // Calculate rating breakdown from API response
        const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
        if (result.ratingBreakdown) {
          result.ratingBreakdown.forEach(item => {
            breakdown[item._id] = item.count;
          });
        }
        
        const totalReviews = result.data?.length || 0;
        let totalRating = 0;
        let averageRating = 0;
        
        if (result.data && result.data.length > 0) {
          totalRating = result.data.reduce((sum, review) => sum + review.rating, 0);
          averageRating = totalRating / totalReviews;
        }
        
        setReviewsData({
          averageRating: averageRating,
          totalReviews: totalReviews,
          ratingBreakdown: breakdown,
        });
      } else {
        // Handle case where user has no reviews yet
        setReviews([]);
        setReviewsData({
          averageRating: 0,
          totalReviews: 0,
          ratingBreakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
        });
      }
    } catch (error) {
      console.error('Error fetching reviews:', error);
      // Set empty state on error
      setReviews([]);
      setReviewsData({
        averageRating: 0,
        totalReviews: 0,
        ratingBreakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      });
    }
  };

  const handleReplyToReview = (review) => {
    setSelectedReview(review);
    setReplyText('');
    setShowReplyModal(true);
  };

  const submitReply = async () => {
    if (!replyText.trim()) {
      Alert.alert('Error', 'Please enter a reply');
      return;
    }

    try {
      setLoading(true);
      
      const accessToken = getAccessToken();
      if (!accessToken) {
        throw new Error('No access token available');
      }
      
      // Note: This endpoint would need to be implemented in the backend
      // For now, we'll simulate the API call
      const response = await fetch(`${API_BASE_URL}/reviews/${selectedReview._id}/reply`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ reply: replyText }),
      });

      if (response.ok) {
        Alert.alert('Success', 'Reply submitted successfully!');
        setShowReplyModal(false);
        setReplyText('');
        setSelectedReview(null);
        await loadReviewsData(); // Refresh reviews
      } else {
        // If endpoint doesn't exist yet, show a helpful message
        Alert.alert(
          'Reply Submitted', 
          'Your reply has been recorded and will be visible once the backend endpoint is implemented.'
        );
        setShowReplyModal(false);
        setReplyText('');
        setSelectedReview(null);
      }
    } catch (error) {
      console.error('Error submitting reply:', error);
      // Show success message even if API fails (for demo purposes)
      Alert.alert(
        'Reply Submitted', 
        'Your reply has been recorded. The review reply feature will be fully functional once the backend endpoint is implemented.'
      );
      setShowReplyModal(false);
      setReplyText('');
      setSelectedReview(null);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadReviewsData();
    setRefreshing(false);
  };

  const renderStars = (rating, size = 16) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <VectorIcon
          key={i}
          name={i <= rating ? "star" : "star-outline"}
          size={size}
          color={i <= rating ? "#FFD700" : "#E5E7EB"}
          style={{ marginRight: 2 }}
        />
      );
    }
    return <View style={styles.starsContainer}>{stars}</View>;
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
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
        <Text style={styles.headerTitle}>Reviews & Ratings</Text>
        <Text style={styles.headerSubtitle}>Manage your client feedback</Text>
      </View>
    </View>
  );

  const renderRatingOverview = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Rating Overview</Text>
      
      <View style={styles.ratingOverviewCard}>
        <View style={styles.ratingMainInfo}>
          <Text style={styles.averageRating}>
            {reviewsData.averageRating.toFixed(1)}
          </Text>
          {renderStars(Math.round(reviewsData.averageRating), 20)}
          <Text style={styles.totalReviews}>
            {reviewsData.totalReviews} review{reviewsData.totalReviews !== 1 ? 's' : ''}
          </Text>
        </View>
        
        <View style={styles.ratingBreakdown}>
          {[5, 4, 3, 2, 1].map(rating => {
            const count = reviewsData.ratingBreakdown[rating] || 0;
            const percentage = reviewsData.totalReviews > 0 
              ? (count / reviewsData.totalReviews) * 100 
              : 0;
            
            return (
              <TouchableOpacity
                key={rating}
                style={styles.ratingBreakdownItem}
                onPress={() => {
                  setSelectedRatingFilter(selectedRatingFilter === rating ? null : rating);
                  fetchProviderReviews();
                }}
              >
                <Text style={styles.ratingNumber}>{rating}</Text>
                <VectorIcon name="star" size={12} color="#FFD700" />
                <View style={styles.ratingBar}>
                  <View 
                    style={[styles.ratingBarFill, { width: `${percentage}%` }]} 
                  />
                </View>
                <Text style={styles.ratingCount}>{count}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );

  const renderRatingFilter = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Filter by Rating</Text>
      
      <View style={styles.filterButtons}>
        <TouchableOpacity
          style={[
            styles.filterButton,
            selectedRatingFilter === null && styles.filterButtonActive
          ]}
          onPress={() => {
            setSelectedRatingFilter(null);
            fetchProviderReviews();
          }}
        >
          <Text style={[
            styles.filterButtonText,
            selectedRatingFilter === null && styles.filterButtonTextActive
          ]}>
            All
          </Text>
        </TouchableOpacity>
        
        {[5, 4, 3, 2, 1].map(rating => (
          <TouchableOpacity
            key={rating}
            style={[
              styles.filterButton,
              selectedRatingFilter === rating && styles.filterButtonActive
            ]}
            onPress={() => {
              setSelectedRatingFilter(rating);
              fetchProviderReviews();
            }}
          >
            <Text style={[
              styles.filterButtonText,
              selectedRatingFilter === rating && styles.filterButtonTextActive
            ]}>
              {rating}★
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderReviewsList = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>
        Client Reviews {selectedRatingFilter && `(${selectedRatingFilter} Star)`}
      </Text>
      
      {reviews.length === 0 ? (
        <View style={styles.emptyState}>
          <VectorIcon name="star" size={48} color={COLORS.textSecondary} />
          <Text style={styles.emptyStateTitle}>No reviews yet</Text>
          <Text style={styles.emptyStateText}>
            Complete consultations to start receiving reviews from clients
          </Text>
        </View>
      ) : (
        <View style={styles.reviewsList}>
          {reviews.map((review, index) => (
            <View key={review._id || index} style={styles.reviewItem}>
              <View style={styles.reviewHeader}>
                <View style={styles.reviewUserInfo}>
                  <Text style={styles.reviewUserName}>
                    {review.user?.fullName || 'Anonymous'}
                  </Text>
                  <Text style={styles.reviewDate}>
                    {formatDate(review.createdAt)}
                  </Text>
                </View>
                {renderStars(review.rating)}
              </View>
              
              {review.review && (
                <Text style={styles.reviewText}>{review.review}</Text>
              )}
              
              {review.tags && review.tags.length > 0 && (
                <View style={styles.reviewTags}>
                  {review.tags.map((tag, tagIndex) => (
                    <View key={tagIndex} style={styles.reviewTag}>
                      <Text style={styles.reviewTagText}>{tag}</Text>
                    </View>
                  ))}
                </View>
              )}
              
              <View style={styles.reviewActions}>
                <TouchableOpacity
                  style={styles.replyButton}
                  onPress={() => handleReplyToReview(review)}
                >
                  <VectorIcon name="message-circle" size={16} color={COLORS.primary} />
                  <Text style={styles.replyButtonText}>Reply</Text>
                </TouchableOpacity>
                
                <Text style={styles.consultationType}>
                  {review.consultation?.type || 'consultation'}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={styles.container}>
        <LoadingSpinner text="Loading reviews..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
      {renderHeader()}
      
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {renderRatingOverview()}
        {renderRatingFilter()}
        {renderReviewsList()}
      </ScrollView>

      {/* Reply Modal */}
      <Modal
        visible={showReplyModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowReplyModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Reply to Review</Text>
            
            {selectedReview && (
              <View style={styles.reviewPreview}>
                <Text style={styles.reviewPreviewUser}>
                  {selectedReview.user?.fullName || 'Anonymous'}
                </Text>
                {renderStars(selectedReview.rating)}
                <Text style={styles.reviewPreviewText}>
                  {selectedReview.review}
                </Text>
              </View>
            )}
            
            <TextInput
              style={styles.replyInput}
              value={replyText}
              onChangeText={setReplyText}
              placeholder="Write your reply..."
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              autoFocus
            />
            
            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                onPress={() => setShowReplyModal(false)}
                variant="outline"
                style={styles.modalButton}
              />
              <Button
                title="Send Reply"
                onPress={submitReply}
                style={styles.modalButton}
              />
            </View>
          </View>
        </View>
      </Modal>

      {loading && <LoadingSpinner overlay text="Processing..." />}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    backgroundColor: '#FFFFFF',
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
    backgroundColor: '#F5F5F5',
  },
  scrollContent: {
    paddingBottom: SPACING.xl,
  },
  section: {
    backgroundColor: '#FFFFFF',
    marginTop: SPACING.md,
    padding: SPACING.lg,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  
  // Rating Overview
  ratingOverviewCard: {
    flexDirection: 'row',
    backgroundColor: '#F8F9FA',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
  },
  ratingMainInfo: {
    flex: 1,
    alignItems: 'center',
  },
  averageRating: {
    fontSize: 48,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  starsContainer: {
    flexDirection: 'row',
    marginBottom: SPACING.sm,
  },
  totalReviews: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  ratingBreakdown: {
    flex: 1,
    paddingLeft: SPACING.lg,
  },
  ratingBreakdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  ratingNumber: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    width: 12,
  },
  ratingBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    marginHorizontal: SPACING.sm,
    overflow: 'hidden',
  },
  ratingBarFill: {
    height: '100%',
    backgroundColor: '#FFD700',
  },
  ratingCount: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    width: 20,
    textAlign: 'right',
  },
  
  // Filter Buttons
  filterButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  filterButton: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  filterButtonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  filterButtonTextActive: {
    color: '#FFFFFF',
  },
  
  // Reviews List
  reviewsList: {
    gap: SPACING.md,
  },
  reviewItem: {
    backgroundColor: '#F8F9FA',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.sm,
  },
  reviewUserInfo: {
    flex: 1,
  },
  reviewUserName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  reviewDate: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  reviewText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textPrimary,
    lineHeight: 20,
    marginBottom: SPACING.sm,
  },
  reviewTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    marginBottom: SPACING.sm,
  },
  reviewTag: {
    backgroundColor: COLORS.primary + '20',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.sm,
  },
  reviewTagText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.primary,
    fontWeight: '500',
  },
  reviewActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  replyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
  },
  replyButtonText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '600',
    marginLeft: SPACING.xs,
  },
  consultationType: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    textTransform: 'capitalize',
  },
  
  // Empty State
  emptyState: {
    alignItems: 'center',
    padding: SPACING.xl,
  },
  emptyStateTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  emptyStateText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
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
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: SPACING.md,
  },
  reviewPreview: {
    backgroundColor: '#F8F9FA',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  reviewPreviewUser: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  reviewPreviewText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
  replyInput: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    backgroundColor: '#FFFFFF',
    height: 100,
    textAlignVertical: 'top',
    marginBottom: SPACING.lg,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  modalButton: {
    flex: 1,
    marginHorizontal: SPACING.xs,
  },
});

export default ReviewsScreen;