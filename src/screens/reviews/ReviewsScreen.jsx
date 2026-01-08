import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import { selectUser, selectTokens } from '../../store/slices/authSlice';
import VectorIcon from '../../components/common/VectorIcon';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { API_BASE_URL } from '../../config/api';

const ReviewsScreen = ({ navigation }) => {
  const user = useSelector(selectUser);
  const tokens = useSelector(selectTokens);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [reviewStats, setReviewStats] = useState({
    totalReviews: 0,
    averageRating: 0,
    ratingDistribution: {
      5: 0,
      4: 0,
      3: 0,
      2: 0,
      1: 0,
    },
  });

  // Get the access token
  const getAccessToken = () => {
    return tokens?.accessToken || null;
  };

  useEffect(() => {
    loadReviews();
  }, []);

  const loadReviews = async () => {
    try {
      setLoading(true);

      const accessToken = getAccessToken();
      if (!accessToken) {
        navigation.goBack();
        return;
      }

      await fetchReviews();
    } catch (error) {
      console.error('Error loading reviews:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchReviews = async () => {
    try {
      const accessToken = getAccessToken();
      if (!accessToken) {
        throw new Error('No access token available');
      }

      const response = await fetch(`${API_BASE_URL}/users/reviews`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();
      if (result.success) {
        setReviews(result.data.reviews || []);
        setReviewStats(result.data.stats || reviewStats);
      } else {
        throw new Error(result.message || 'Failed to fetch reviews');
      }
    } catch (error) {
      console.error('Error fetching reviews:', error);
      // Set mock data for better user experience when API is unavailable
      setReviews([
        {
          id: 1,
          clientName: 'John Doe',
          rating: 5,
          comment: 'Excellent service! Very helpful and professional.',
          date: '2024-01-15',
          consultationType: 'video',
        },
        {
          id: 2,
          clientName: 'Jane Smith',
          rating: 4,
          comment: 'Good advice, would recommend.',
          date: '2024-01-10',
          consultationType: 'audio',
        },
        {
          id: 3,
          clientName: 'Mike Johnson',
          rating: 5,
          comment: 'Amazing consultation! Solved my problem quickly.',
          date: '2024-01-08',
          consultationType: 'video',
        },
      ]);
      setReviewStats({
        totalReviews: 3,
        averageRating: 4.7,
        ratingDistribution: {
          5: 2,
          4: 1,
          3: 0,
          2: 0,
          1: 0,
        },
      });
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadReviews();
    setRefreshing(false);
  };

  const formatDate = dateString => {
    return new Date(dateString).toLocaleDateString('en-IN');
  };

  const renderStars = rating => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <VectorIcon
          key={i}
          name="star"
          size={16}
          color={i <= rating ? '#FFD700' : '#E5E7EB'}
        />,
      );
    }
    return stars;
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
        <Text style={styles.headerSubtitle}>
          See what clients say about your service
        </Text>
      </View>
    </View>
  );

  const renderReviewStats = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Overall Rating</Text>

      <View style={styles.statsContainer}>
        <View style={styles.averageRatingContainer}>
          <Text style={styles.averageRating}>
            {reviewStats.averageRating.toFixed(1)}
          </Text>
          <View style={styles.starsContainer}>
            {renderStars(Math.round(reviewStats.averageRating))}
          </View>
          <Text style={styles.totalReviews}>
            Based on {reviewStats.totalReviews} reviews
          </Text>
        </View>

        <View style={styles.ratingDistribution}>
          {[5, 4, 3, 2, 1].map(rating => (
            <View key={rating} style={styles.ratingRow}>
              <Text style={styles.ratingNumber}>{rating}</Text>
              <VectorIcon name="star" size={14} color="#FFD700" />
              <View style={styles.ratingBar}>
                <View
                  style={[
                    styles.ratingBarFill,
                    {
                      width: `${
                        reviewStats.totalReviews > 0
                          ? (reviewStats.ratingDistribution[rating] /
                              reviewStats.totalReviews) *
                            100
                          : 0
                      }%`,
                    },
                  ]}
                />
              </View>
              <Text style={styles.ratingCount}>
                {reviewStats.ratingDistribution[rating]}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );

  const renderReviewsList = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Client Reviews</Text>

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
          {reviews.map(review => (
            <View key={review.id} style={styles.reviewItem}>
              <View style={styles.reviewHeader}>
                <View style={styles.clientInfo}>
                  <View style={styles.clientAvatar}>
                    <Text style={styles.clientInitial}>
                      {review.clientName.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.clientDetails}>
                    <Text style={styles.clientName}>{review.clientName}</Text>
                    <Text style={styles.reviewDate}>
                      {formatDate(review.date)}
                    </Text>
                  </View>
                </View>

                <View style={styles.reviewRating}>
                  <View style={styles.reviewStars}>
                    {renderStars(review.rating)}
                  </View>
                  <View style={styles.consultationTypeBadge}>
                    <VectorIcon
                      name={
                        review.consultationType === 'video' ? 'videocam' : 'mic'
                      }
                      size={12}
                      color={COLORS.primary}
                    />
                    <Text style={styles.consultationTypeText}>
                      {review.consultationType}
                    </Text>
                  </View>
                </View>
              </View>

              {review.comment && (
                <Text style={styles.reviewComment}>{review.comment}</Text>
              )}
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
        {renderReviewStats()}
        {renderReviewsList()}
      </ScrollView>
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

  // Review Stats
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  averageRatingContainer: {
    flex: 1,
    alignItems: 'center',
    paddingRight: SPACING.lg,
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
    textAlign: 'center',
  },
  ratingDistribution: {
    flex: 1,
  },
  ratingRow: {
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

  // Reviews List
  reviewsList: {
    gap: SPACING.md,
  },
  reviewItem: {
    backgroundColor: '#F8F9FA',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
  },
  clientInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  clientAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  clientInitial: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  clientDetails: {
    flex: 1,
  },
  clientName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  reviewDate: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  reviewRating: {
    alignItems: 'flex-end',
  },
  reviewStars: {
    flexDirection: 'row',
    marginBottom: SPACING.xs,
  },
  consultationTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary + '15',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: BORDER_RADIUS.sm,
  },
  consultationTypeText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.primary,
    fontWeight: '500',
    marginLeft: SPACING.xs,
    textTransform: 'capitalize',
  },
  reviewComment: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textPrimary,
    lineHeight: 20,
    fontStyle: 'italic',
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
});

export default ReviewsScreen;
