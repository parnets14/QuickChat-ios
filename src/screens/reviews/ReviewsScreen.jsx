import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import {
  COLORS,
  SPACING,
} from '../../config/constants';
import { selectUser, selectTokens } from '../../store/slices/authSlice';
import VectorIcon from '../../components/common/VectorIcon';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { API_BASE_URL } from '../../config/api';
import { useTranslation } from 'react-i18next';
import { applyStatusBarConfig } from '../../utils/statusBar';

const ReviewsScreen = ({ navigation }) => {
  const { t } = useTranslation();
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
    applyStatusBarConfig('primary');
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

      // First, try to get reviews from the API endpoint
      const userId = user?.id || user?._id;
      const response = await fetch(
        `${API_BASE_URL}/reviews/provider/${userId}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        },
      );

      const result = await response.json();

      // If API has reviews, use them
      if (result.success && result.data && result.data.length > 0) {
        const apiReviews = result.data.map(review => ({
          id: review._id,
          clientName: review.user?.fullName || 'Anonymous',
          rating: review.rating,
          comment: review.comment || '',
          date: review.createdAt,
          consultationType: review.consultation?.type || 'unknown',
          consultationId: review.consultation?._id,
        }));

        setReviews(apiReviews);

        // Calculate stats from API data
        const totalReviews = apiReviews.length;
        const averageRating =
          apiReviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews;
        const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
        apiReviews.forEach(r => distribution[r.rating]++);

        setReviewStats({
          totalReviews,
          averageRating,
          ratingDistribution: distribution,
        });
      }
      // Otherwise, use embedded reviews from user profile
      else if (user?.rating?.reviews && user.rating.reviews.length > 0) {
        const profileReviews = user.rating.reviews.map((review, index) => ({
          id: review._id || `profile-${index}`,
          clientName: review.userName || 'Anonymous',
          rating: review.stars,
          comment: review.review || '',
          date: review.createdAt,
          consultationType: 'unknown', // Not available in profile reviews
          consultationId: review.consultationId,
        }));

        setReviews(profileReviews);

        // Use stats from user profile
        setReviewStats({
          totalReviews: user.rating.count || profileReviews.length,
          averageRating: user.rating.average || 0,
          ratingDistribution: {
            5: profileReviews.filter(r => r.rating === 5).length,
            4: profileReviews.filter(r => r.rating === 4).length,
            3: profileReviews.filter(r => r.rating === 3).length,
            2: profileReviews.filter(r => r.rating === 2).length,
            1: profileReviews.filter(r => r.rating === 1).length,
          },
        });
      } else {
        // No reviews found
        setReviews([]);
        setReviewStats({
          totalReviews: 0,
          averageRating: 0,
          ratingDistribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
        });
      }
    } catch (error) {
      console.error('Error fetching reviews:', error);
      // Set empty state on error
      setReviews([]);
      setReviewStats({
        totalReviews: 0,
        averageRating: 0,
        ratingDistribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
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
        <VectorIcon name="arrow-back" size={24} color="#FFFFFF" />
      </TouchableOpacity>
      <View style={styles.headerContent}>
        <Text style={styles.headerTitle}>{t('reviews.title')}</Text>
        <Text style={styles.headerSubtitle}>
          {t('reviews.subtitle')}
        </Text>
      </View>
    </View>
  );

  const renderReviewStats = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('reviews.overallRating')}</Text>

      <View style={styles.statsContainer}>
        <View style={styles.averageRatingContainer}>
          <Text style={styles.averageRating}>
            {reviewStats.averageRating.toFixed(1)}
          </Text>
          <View style={styles.starsContainer}>
            {renderStars(Math.round(reviewStats.averageRating))}
          </View>
          <Text style={styles.totalReviews}>
            {t('reviews.basedOn', { count: reviewStats.totalReviews })}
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
      <Text style={styles.sectionTitle}>{t('reviews.clientReviews')}</Text>

      {reviews.length === 0 ? (
        <View style={styles.emptyState}>
          <VectorIcon name="star" size={48} color={COLORS.textSecondary} />
          <Text style={styles.emptyStateTitle}>{t('reviews.noReviewsYet')}</Text>
          <Text style={styles.emptyStateText}>
            {t('reviews.noReviewsMessage')}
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
        <LoadingSpinner text={t('reviews.loadingReviews')} />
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
    backgroundColor: COLORS.primary,
    padding: SPACING.lg,
    paddingTop: SPACING.xl,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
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
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: SPACING.xs,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#FFFFFF',
    opacity: 0.9,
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
    marginHorizontal: SPACING.md,
    borderRadius: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
  },

  // Review Stats
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.lg,
  },
  averageRatingContainer: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    padding: SPACING.lg,
    borderRadius: 16,
  },
  averageRating: {
    fontSize: 42,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginBottom: SPACING.sm,
  },
  starsContainer: {
    flexDirection: 'row',
    marginBottom: SPACING.sm,
    gap: 2,
  },
  totalReviews: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    fontWeight: '500',
  },
  ratingDistribution: {
    flex: 1,
    gap: SPACING.sm,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  ratingNumber: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    width: 12,
  },
  ratingBar: {
    flex: 1,
    height: 10,
    backgroundColor: '#E5E7EB',
    borderRadius: 5,
    overflow: 'hidden',
  },
  ratingBarFill: {
    height: '100%',
    backgroundColor: '#FFD700',
    borderRadius: 5,
  },
  ratingCount: {
    fontSize: 13,
    color: COLORS.textSecondary,
    width: 24,
    textAlign: 'right',
    fontWeight: '500',
  },

  // Reviews List
  reviewsList: {
    gap: SPACING.md,
  },
  reviewItem: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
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
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  clientInitial: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  clientDetails: {
    flex: 1,
  },
  clientName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  reviewDate: {
    fontSize: 13,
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
    backgroundColor: COLORS.primary + '20',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  consultationTypeText: {
    fontSize: 11,
    color: COLORS.primary,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  reviewComment: {
    fontSize: 15,
    color: COLORS.textPrimary,
    lineHeight: 22,
    fontStyle: 'italic',
    backgroundColor: '#F8F9FA',
    padding: SPACING.md,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.primary,
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    padding: SPACING.xl * 2,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  emptyStateText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: SPACING.md,
  },
});

export default ReviewsScreen;
