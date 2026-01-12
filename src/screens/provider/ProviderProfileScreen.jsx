import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Image,
  FlatList,
  Modal,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
  CONSULTATION_TYPES,
} from '../../config/constants';
import {
  getProviderProfile,
  getProviderRatings,
} from '../../store/actions/providerActions';
import {
  checkAffordability,
  createConsultation,
  getConsultations,
} from '../../store/actions/consultationActions';
import {
  selectCurrentProvider,
  selectRatings,
  selectProviderLoading,
  selectAverageRating,
  selectTotalReviews,
} from '../../store/slices/providerSlice';
import {
  selectAffordabilityCheck,
  selectConsultationLoading,
} from '../../store/slices/consultationSlice';
import { selectIsGuest, selectUser } from '../../store/slices/authSlice';

// Import components
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import VectorIcon from '../../components/common/VectorIcon';
import { fixImageUrl } from '../../services/api';

const ProviderProfileScreen = ({ route, navigation }) => {
  const dispatch = useDispatch();
  const { providerId } = route.params || {};

  // Selectors
  const provider = useSelector(selectCurrentProvider);
  const ratings = useSelector(selectRatings);
  const loading = useSelector(selectProviderLoading);
  const averageRating = useSelector(selectAverageRating);
  const totalReviews = useSelector(selectTotalReviews);
  const affordabilityCheck = useSelector(selectAffordabilityCheck);
  const consultationLoading = useSelector(selectConsultationLoading);
  const isGuest = useSelector(selectIsGuest);
  const user = useSelector(selectUser);

  const [showConsultationModal, setShowConsultationModal] = useState(false);
  const [selectedConsultationType, setSelectedConsultationType] =
    useState(null);
  const [showAlert, setShowAlert] = useState(false);
  const [alertConfig, setAlertConfig] = useState({});
  const [error, setError] = useState(null);

  // Use provider from Redux store or fallback to navigation params
  const currentProvider = provider || route.params?.provider;

  // Helper function to get valid image URL using the API service utility
  const getValidImageUrl = imageUrl => {
    return fixImageUrl(imageUrl);
  };

  useEffect(() => {
    if (!providerId) {
      setError('Provider ID is missing');
      return;
    }

    // Log navigation params for debugging
    console.log('🔍 ProviderProfileScreen navigation params:', {
      providerId,
      provider: route.params?.provider,
      showCallOptions: route.params?.showCallOptions,
      preferredCallType: route.params?.preferredCallType,
    });

    loadProviderData();
  }, [providerId]);

  const loadProviderData = async () => {
    try {
      setError(null);

      // If we have provider data from navigation params, use it immediately
      if (route.params?.provider) {
        console.log('🔍 Using provider data from navigation params');
        // We can still load fresh data in the background
      }

      console.log('🔍 Loading provider profile for ID:', providerId);
      await Promise.all([
        dispatch(getProviderProfile(providerId)),
        dispatch(getProviderRatings({ providerId, page: 1, limit: 10 })),
      ]);
      console.log('✅ Provider data loaded successfully');
    } catch (error) {
      console.error('❌ Error loading provider data:', error);
      setError('Failed to load provider data');
    }
  };

  const handleConsultationPress = async type => {
    if (!currentProvider) return;

    // Check if provider is available - BUT ONLY FOR AUDIO/VIDEO CALLS
    // Chat should always work (asynchronous messaging)
    if (
      type !== CONSULTATION_TYPES.CHAT &&
      currentProvider.consultationStatus !== 'available'
    ) {
      Alert.alert(
        'Provider Unavailable',
        `${currentProvider.fullName} is currently ${currentProvider.consultationStatus}. Audio and video calls are unavailable, but you can still send messages.`,
      );
      return;
    }

    // Check authentication
    if (!user) {
      Alert.alert(
        'Authentication Required',
        'Please log in or continue as guest to send consultation requests.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Login', onPress: () => navigation.navigate('Auth') },
        ],
      );
      return;
    }

    setSelectedConsultationType(type);

    if (type === CONSULTATION_TYPES.CHAT) {
      // Chat: Check if there's an existing consultation with this provider
      try {
        // First try to find existing consultations with this provider
        const consultationsResponse = await dispatch(
          getConsultations({
            page: 1,
            limit: 50,
            status: null,
          }),
        ).unwrap();

        const existingConsultation = consultationsResponse.consultations?.find(
          c =>
            (c.provider._id === currentProvider._id ||
              c.provider.id === currentProvider._id) &&
            c.status !== 'completed' &&
            c.status !== 'cancelled',
        );

        if (existingConsultation) {
          // Navigate to existing chat
          navigation.navigate('ChatRoom', {
            conversationId: existingConsultation._id,
            consultationId: existingConsultation._id,
            providerId: currentProvider._id,
            name: currentProvider.fullName,
            isOnline: currentProvider.isOnline,
            consultationType: 'chat',
          });
        } else {
          // Create a new chat consultation
          const newConsultation = await dispatch(
            createConsultation({
              providerId: currentProvider._id,
              type: 'chat',
              paymentCompleted: true, // Chat is free, so consider it "paid"
            }),
          ).unwrap();

          // Navigate to the new chat
          navigation.navigate('ChatRoom', {
            conversationId: newConsultation._id,
            consultationId: newConsultation._id,
            providerId: currentProvider._id,
            name: currentProvider.fullName,
            isOnline: currentProvider.isOnline,
            consultationType: 'chat',
          });
        }
      } catch (error) {
        console.error('Error starting chat:', error);
        // Fallback: navigate to chat screen anyway
        navigation.navigate('ChatRoom', {
          conversationId: `chat_${currentProvider._id}`,
          consultationId: null,
          providerId: currentProvider._id,
          name: currentProvider.fullName,
          isOnline: currentProvider.isOnline,
          consultationType: 'chat',
        });
      }
    } else {
      // Audio/Video: Check affordability first
      try {
        await dispatch(
          checkAffordability({
            providerId: currentProvider._id,
            consultationType: type,
          }),
        ).unwrap();
        setShowConsultationModal(true);
      } catch (error) {
        setAlertConfig({
          type: 'error',
          title: 'Affordability Check Failed',
          message: error || 'Unable to check wallet balance. Please try again.',
        });
        setShowAlert(true);
      }
    }
  };

  const handleStartConsultation = async type => {
    if (!currentProvider) return;

    try {
      const consultation = await dispatch(
        createConsultation({
          providerId: currentProvider._id,
          type,
          paymentCompleted: type === CONSULTATION_TYPES.CHAT,
        }),
      ).unwrap();

      setShowConsultationModal(false);

      // Navigate to consultation room
      navigation.navigate('ConsultationRoom', {
        consultationId: consultation._id,
      });
    } catch (error) {
      setAlertConfig({
        type: 'error',
        title: 'Consultation Failed',
        message: error || 'Unable to start consultation. Please try again.',
      });
      setShowAlert(true);
    }
  };

  const renderHeader = () => {
    return (
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <VectorIcon name="arrow-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Provider Details</Text>

        <TouchableOpacity style={styles.shareButton}>
          <VectorIcon name="share" size={20} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>
    );
  };

  const renderProviderInfo = () => {
    if (!currentProvider) return null;

    return (
      <View style={styles.providerInfo}>
        <View style={styles.avatarContainer}>
          {(() => {
            const validImageUrl = getValidImageUrl(
              currentProvider.profilePhoto,
            );
            return validImageUrl ? (
              <Image
                source={{ uri: validImageUrl }}
                style={styles.avatar}
                onError={error => {
                  console.log('Profile image failed to load:', validImageUrl);
                }}
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <VectorIcon
                  name="person"
                  size={48}
                  color={COLORS.textSecondary}
                />
              </View>
            );
          })()}
          {currentProvider.isVerified && (
            <View style={styles.verifiedBadge}>
              <VectorIcon name="checkmark" size={16} color={COLORS.surface} />
            </View>
          )}
        </View>

        <View style={styles.providerDetails}>
          <Text style={styles.providerName}>{currentProvider.fullName}</Text>
          <Text style={styles.providerProfession}>
            {currentProvider.profession}
          </Text>

          <View style={styles.ratingContainer}>
            <View style={styles.starsContainer}>
              {[...Array(5)].map((_, index) => (
                <VectorIcon
                  key={index}
                  name="star"
                  size={16}
                  color={
                    index < Math.floor(averageRating || 0)
                      ? '#FFD700'
                      : '#E5E7EB'
                  }
                  filled={index < Math.floor(averageRating || 0)}
                />
              ))}
            </View>
            <Text style={styles.ratingText}>
              {(averageRating || 0).toFixed(1)} ({totalReviews || 0} reviews)
            </Text>
          </View>

          {/* Location */}
          {currentProvider.place && (
            <View style={styles.locationContainer}>
              <VectorIcon
                name="location"
                size={16}
                color={COLORS.textSecondary}
              />
              <Text style={styles.locationText}>
                {currentProvider.place.city && currentProvider.place.state
                  ? `${currentProvider.place.city}, ${currentProvider.place.state}`
                  : currentProvider.place.city ||
                    currentProvider.place.state ||
                    'India'}
              </Text>
            </View>
          )}

          {/* Status Badge */}
          <View
            style={[
              styles.statusBadge,
              currentProvider.consultationStatus === 'available'
                ? styles.available
                : styles.unavailable,
            ]}
          >
            <View
              style={[
                styles.statusDot,
                currentProvider.consultationStatus === 'available'
                  ? styles.availableDot
                  : styles.unavailableDot,
              ]}
            />
            <Text
              style={[
                styles.statusText,
                currentProvider.consultationStatus === 'available'
                  ? styles.availableText
                  : styles.unavailableText,
              ]}
            >
              {currentProvider.consultationStatus === 'available'
                ? 'Available'
                : currentProvider.consultationStatus || 'Offline'}
            </Text>
          </View>

          {currentProvider.bio && (
            <View style={styles.bioContainer}>
              <Text style={styles.sectionTitle}>About</Text>
              <Text style={styles.bio}>{currentProvider.bio}</Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  const renderSkills = () => {
    if (!currentProvider?.skills || (currentProvider.skills?.length || 0) === 0)
      return null;

    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Skills & Expertise</Text>
        <View style={styles.skillsContainer}>
          {(currentProvider.skills || []).map((skill, index) => (
            <View key={index} style={styles.skillTag}>
              <Text style={styles.skillText}>{skill}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderLanguages = () => {
    if (
      !currentProvider?.languagesKnown ||
      (currentProvider.languagesKnown?.length || 0) === 0
    )
      return null;

    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Languages</Text>
        <View style={styles.languagesContainer}>
          {(currentProvider.languagesKnown || []).map((language, index) => (
            <View key={index} style={styles.languageTag}>
              <Text style={styles.languageText}>{language}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderRates = () => {
    if (!currentProvider?.rates) return null;

    const rates = currentProvider.rates;

    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Pricing Details</Text>
        <View style={styles.ratesContainer}>
          {/* Chat Pricing */}
          {currentProvider.consultationModes?.chat && (
            <View style={styles.rateCard}>
              <View style={styles.rateHeader}>
                <View
                  style={[
                    styles.rateIconContainer,
                    { backgroundColor: '#2563EB' },
                  ]}
                >
                  <VectorIcon name="chatbubble" size={20} color="#FFFFFF" />
                </View>
                <View style={styles.rateInfo}>
                  <Text style={styles.rateType}>Chat Consultation</Text>
                  <Text style={styles.rateDescription}>
                    Text-based conversation
                  </Text>
                </View>
              </View>
              <View style={styles.ratePricing}>
                <Text style={styles.rateFree}>FREE</Text>
                <Text style={styles.rateSubtext}>Always free</Text>
              </View>
            </View>
          )}

          {/* Audio/Video Pricing */}
          {(currentProvider.consultationModes?.audio ||
            currentProvider.consultationModes?.video) && (
            <View style={styles.rateCard}>
              <View style={styles.rateHeader}>
                <View
                  style={[
                    styles.rateIconContainer,
                    { backgroundColor: '#7C3AED' },
                  ]}
                >
                  <VectorIcon name="mic" size={16} color="#FFFFFF" />
                  <VectorIcon name="videocam" size={16} color="#FFFFFF" />
                </View>
                <View style={styles.rateInfo}>
                  <Text style={styles.rateType}>Audio & Video Calls</Text>
                  <Text style={styles.rateDescription}>
                    Real-time voice and video consultation
                  </Text>
                </View>
              </View>
              <View style={styles.ratePricing}>
                <Text style={styles.rateAmount}>
                  ₹
                  {rates.perMinute?.audioVideo ??
                    rates.perMinute?.audio ??
                    rates.perMinute?.video ??
                    rates.audio ??
                    rates.video ??
                    50}
                </Text>
                <Text style={styles.rateSubtext}>per minute</Text>
              </View>
            </View>
          )}
        </View>
      </View>
    );
  };

  const renderReviews = () => {
    if (!ratings || (ratings?.length || 0) === 0) return null;

    return (
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Reviews ({totalReviews})</Text>
          <TouchableOpacity>
            <Text style={styles.seeAllText}>See All</Text>
          </TouchableOpacity>
        </View>

        <FlatList
          data={(ratings || []).slice(0, 3)}
          renderItem={({ item }) => (
            <View style={styles.reviewItem}>
              <View style={styles.reviewHeader}>
                <Text style={styles.reviewerName}>
                  {item.isAnonymous
                    ? 'Anonymous'
                    : item.user?.fullName || 'User'}
                </Text>
                <View style={styles.reviewStars}>
                  {[...Array(5)].map((_, index) => (
                    <Text key={index} style={styles.reviewStar}>
                      {index < item.stars ? '⭐' : '☆'}
                    </Text>
                  ))}
                </View>
              </View>
              {item.review && (
                <Text style={styles.reviewText}>{item.review}</Text>
              )}
              <Text style={styles.reviewDate}>
                {new Date(item.createdAt).toLocaleDateString()}
              </Text>
            </View>
          )}
          keyExtractor={item => item._id}
          scrollEnabled={false}
        />
      </View>
    );
  };

  const renderConsultationButtons = () => {
    if (!currentProvider) return null;

    const rates = currentProvider.rates || {};
    const isAvailable = currentProvider.consultationStatus === 'available';

    // Ensure consultation modes exist - default to all modes available
    const consultationModes = currentProvider.consultationModes || {
      chat: true,
      audio: true,
      video: true,
    };

    console.log('🔍 Rendering consultation buttons:', {
      provider: currentProvider.fullName,
      isAvailable,
      consultationModes,
      rates,
    });

    return (
      <View style={styles.consultationButtons}>
        <Text style={styles.consultationTitle}>Start Consultation</Text>

        <View style={styles.buttonGrid}>
          {/* Chat Button - Always enabled (even when offline) */}
          <TouchableOpacity
            style={[styles.consultationCard]}
            onPress={() => handleConsultationPress(CONSULTATION_TYPES.CHAT)}
            disabled={false} // Chat is always enabled
          >
            <VectorIcon
              name="chatbubble"
              size={16}
              color="#2563EB" // Always blue for chat
            />
            <Text style={[styles.consultationCardTitle]}>Chat</Text>
            <Text style={[styles.consultationCardPrice]}>FREE</Text>
          </TouchableOpacity>

          {/* Audio Button - Disabled when offline */}
          <TouchableOpacity
            style={[
              styles.consultationCard,
              !isAvailable && styles.disabledCard,
            ]}
            onPress={() => handleConsultationPress(CONSULTATION_TYPES.AUDIO)}
            disabled={!isAvailable}
          >
            <VectorIcon
              name="mic"
              size={16}
              color={isAvailable ? '#7C3AED' : '#9CA3AF'}
            />
            <Text
              style={[
                styles.consultationCardTitle,
                !isAvailable && styles.disabledText,
              ]}
            >
              Audio
            </Text>
            <Text
              style={[
                styles.consultationCardPrice,
                !isAvailable && styles.disabledText,
              ]}
            >
              ₹
              {rates.perMinute?.audioVideo ??
                rates.perMinute?.audio ??
                rates.audio ??
                3}
              /min
            </Text>
          </TouchableOpacity>

          {/* Video Button - Disabled when offline */}
          <TouchableOpacity
            style={[
              styles.consultationCard,
              !isAvailable && styles.disabledCard,
            ]}
            onPress={() => handleConsultationPress(CONSULTATION_TYPES.VIDEO)}
            disabled={!isAvailable}
          >
            <VectorIcon
              name="videocam"
              size={16}
              color={isAvailable ? '#DC2626' : '#9CA3AF'}
            />
            <Text
              style={[
                styles.consultationCardTitle,
                !isAvailable && styles.disabledText,
              ]}
            >
              Video
            </Text>
            <Text
              style={[
                styles.consultationCardPrice,
                !isAvailable && styles.disabledText,
              ]}
            >
              ₹
              {rates.perMinute?.audioVideo ??
                rates.perMinute?.video ??
                rates.video ??
                3}
              /min
            </Text>
          </TouchableOpacity>
        </View>

        {!isAvailable && (
          <View style={styles.unavailableNotice}>
            <VectorIcon name="info" size={12} color={COLORS.warning} />
            <Text style={styles.unavailableText}>
              Provider is currently {currentProvider.consultationStatus}. Audio
              and video calls are unavailable, but you can still send messages.
            </Text>
          </View>
        )}

        {isAvailable && (
          <View style={styles.tipContainer}>
            <VectorIcon name="info" size={12} color={COLORS.primary} />
            <Text style={styles.tipText}>
              Start with a free chat to get to know {currentProvider.fullName}{' '}
              before booking a paid consultation.
            </Text>
          </View>
        )}
      </View>
    );
  };

  const renderConsultationModal = () => {
    if (!affordabilityCheck) return null;

    return (
      <Modal
        visible={showConsultationModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowConsultationModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Consultation Details</Text>

            <View style={styles.modalInfo}>
              <Text style={styles.modalLabel}>Provider:</Text>
              <Text style={styles.modalValue}>{currentProvider?.fullName}</Text>
            </View>

            <View style={styles.modalInfo}>
              <Text style={styles.modalLabel}>Type:</Text>
              <Text style={styles.modalValue}>
                {selectedConsultationType === CONSULTATION_TYPES.AUDIO
                  ? 'Audio Call'
                  : 'Video Call'}
              </Text>
            </View>

            <View style={styles.modalInfo}>
              <Text style={styles.modalLabel}>Rate:</Text>
              <Text style={styles.modalValue}>
                ₹{affordabilityCheck.ratePerMinute}/min
              </Text>
            </View>

            <View style={styles.modalInfo}>
              <Text style={styles.modalLabel}>Your Balance:</Text>
              <Text style={styles.modalValue}>
                ₹{affordabilityCheck.userWallet}
              </Text>
            </View>

            <View style={styles.modalInfo}>
              <Text style={styles.modalLabel}>Max Talk Time:</Text>
              <Text style={styles.modalValue}>
                {affordabilityCheck.maxTalkTimeMinutes} minutes
              </Text>
            </View>

            {!affordabilityCheck.canAfford && (
              <View style={styles.warningContainer}>
                <Text style={styles.warningText}>
                  Insufficient balance. Please add funds to your wallet.
                </Text>
              </View>
            )}

            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                onPress={() => setShowConsultationModal(false)}
                variant="outline"
                style={styles.modalButton}
              />

              <Button
                title="Start Consultation"
                onPress={() =>
                  handleStartConsultation(selectedConsultationType)
                }
                disabled={!affordabilityCheck.canAfford}
                loading={consultationLoading}
                style={styles.modalButton}
              />
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  if (loading && !currentProvider) {
    return <LoadingSpinner overlay text="Loading provider profile..." />;
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar
          barStyle="dark-content"
          backgroundColor={COLORS.background}
        />

        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <VectorIcon
              name="arrow-back"
              size={24}
              color={COLORS.textPrimary}
            />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Provider Details</Text>

          <View style={styles.shareButton} />
        </View>

        <View style={styles.errorContainer}>
          <VectorIcon name="alert-circle" size={48} color={COLORS.error} />
          <Text style={styles.errorTitle}>Error Loading Profile</Text>
          <Text style={styles.errorMessage}>{error}</Text>
          <Button
            title="Try Again"
            onPress={loadProviderData}
            style={styles.retryButton}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (!currentProvider) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar
          barStyle="dark-content"
          backgroundColor={COLORS.background}
        />

        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <VectorIcon
              name="arrow-back"
              size={24}
              color={COLORS.textPrimary}
            />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Provider Details</Text>

          <View style={styles.shareButton} />
        </View>

        <View style={styles.errorContainer}>
          <VectorIcon name="person" size={48} color={COLORS.textSecondary} />
          <Text style={styles.errorTitle}>Provider Not Found</Text>
          <Text style={styles.errorMessage}>
            The provider you're looking for could not be found.
          </Text>
          <Button
            title="Go Back"
            onPress={() => navigation.goBack()}
            style={styles.retryButton}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />

      {renderHeader()}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderProviderInfo()}
        {renderSkills()}
        {renderLanguages()}
        {renderRates()}
        {renderReviews()}
      </ScrollView>

      {renderConsultationButtons()}
      {renderConsultationModal()}

      {/* Alert */}
      {showAlert && (
        <Modal
          visible={showAlert}
          transparent
          animationType="fade"
          onRequestClose={() => setShowAlert(false)}
        >
          <View style={styles.alertOverlay}>
            <View style={styles.alertContent}>
              <Text style={styles.alertTitle}>{alertConfig.title}</Text>
              <Text style={styles.alertMessage}>{alertConfig.message}</Text>
              <TouchableOpacity
                style={styles.alertButton}
                onPress={() => setShowAlert(false)}
              >
                <Text style={styles.alertButtonText}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.surface,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  backButton: {
    padding: SPACING.sm,
  },
  headerTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  shareButton: {
    padding: SPACING.sm,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: SPACING.xl,
  },
  providerInfo: {
    backgroundColor: COLORS.surface,
    padding: SPACING.lg,
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'relative',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#F3F4F6',
  },
  avatarPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: 30,
    right: 5,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.success,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: COLORS.surface,
  },
  providerDetails: {
    alignItems: 'center',
    width: '100%',
  },
  providerName: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
    textAlign: 'center',
  },
  providerProfession: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  starsContainer: {
    flexDirection: 'row',
    marginRight: SPACING.sm,
    alignItems: 'center',
  },
  ratingText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  locationText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginLeft: SPACING.xs,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    marginBottom: SPACING.md,
  },
  available: {
    backgroundColor: COLORS.success + '20',
  },
  unavailable: {
    backgroundColor: COLORS.error + '20',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: SPACING.sm,
  },
  availableDot: {
    backgroundColor: COLORS.success,
  },
  unavailableDot: {
    backgroundColor: COLORS.error,
  },
  statusText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '500',
  },
  availableText: {
    color: COLORS.success,
  },
  unavailableText: {
    color: COLORS.error,
  },
  bioContainer: {
    backgroundColor: '#F9FAFB',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    width: '100%',
  },
  bio: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  section: {
    backgroundColor: COLORS.surface,
    marginTop: SPACING.md,
    padding: SPACING.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  seeAllText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '600',
  },
  skillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  skillTag: {
    backgroundColor: COLORS.primary + '15',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    marginRight: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  skillText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '500',
  },
  languagesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  languageTag: {
    backgroundColor: COLORS.secondary + '15',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    marginRight: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  languageText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.secondary,
    fontWeight: '500',
  },
  ratesContainer: {
    gap: SPACING.md,
  },
  rateCard: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  rateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  rateIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
    flexDirection: 'row',
    gap: 2,
  },
  rateInfo: {
    flex: 1,
  },
  rateType: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  rateDescription: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  ratePricing: {
    alignItems: 'flex-end',
  },
  rateFree: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.success,
  },
  rateAmount: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  rateSubtext: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  reviewItem: {
    backgroundColor: COLORS.background,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    marginBottom: SPACING.sm,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  reviewerName: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  reviewStars: {
    flexDirection: 'row',
  },
  reviewStar: {
    fontSize: 12,
    marginLeft: 1,
  },
  reviewText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: SPACING.sm,
  },
  reviewDate: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  consultationButtons: {
    backgroundColor: COLORS.surface,
    padding: SPACING.sm,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  consultationTitle: {
    fontSize: FONT_SIZES.sm,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: SPACING.sm,
  },
  buttonGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: SPACING.xs,
  },
  consultationCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.sm,
    alignItems: 'center',
    minWidth: 70,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  disabledCard: {
    backgroundColor: '#F3F4F6',
    opacity: 0.6,
  },
  consultationCardTitle: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: SPACING.xs,
    textAlign: 'center',
  },
  consultationCardPrice: {
    fontSize: 10,
    color: COLORS.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
  disabledText: {
    color: '#9CA3AF',
  },
  unavailableNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.warning + '20',
    padding: SPACING.xs,
    borderRadius: BORDER_RADIUS.md,
    marginTop: SPACING.xs,
  },
  unavailableText: {
    fontSize: 10,
    color: COLORS.warning,
    marginLeft: SPACING.xs,
    flex: 1,
  },
  tipContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.primary + '10',
    padding: SPACING.xs,
    borderRadius: BORDER_RADIUS.md,
    marginTop: SPACING.xs,
  },
  tipText: {
    fontSize: 10,
    color: COLORS.primary,
    marginLeft: SPACING.xs,
    flex: 1,
    lineHeight: 14,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },
  modalInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  modalLabel: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
  },
  modalValue: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  warningContainer: {
    backgroundColor: COLORS.warning + '20',
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    marginVertical: SPACING.md,
  },
  warningText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.warning,
    textAlign: 'center',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: SPACING.lg,
  },
  modalButton: {
    flex: 1,
    marginHorizontal: SPACING.xs,
  },

  // Alert styles
  alertOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  alertContent: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    width: '100%',
    maxWidth: 300,
    alignItems: 'center',
  },
  alertTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  alertMessage: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.lg,
    lineHeight: 20,
  },
  alertButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
  },
  alertButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.surface,
  },

  // Error styles
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  errorTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.lg,
    lineHeight: 20,
  },
  retryButton: {
    minWidth: 150,
  },
});

export default ProviderProfileScreen;
