import React, { useEffect, useState, useRef } from 'react';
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
  Share,
  Platform,
  PanResponder,
  Animated,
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
  clearCurrentProvider,
} from '../../store/slices/providerSlice';
import {
  selectAffordabilityCheck,
  selectConsultationLoading,
} from '../../store/slices/consultationSlice';
import { 
  selectIsGuest, 
  selectUser,
  selectGuest,
} from '../../store/slices/authSlice';
import { applyStatusBarConfig } from '../../utils/statusBar';

// Import components
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import VectorIcon from '../../components/common/VectorIcon';
import CallRequestModal from '../../components/call/CallRequestModal';
import { fixImageUrl } from '../../services/api';
import api from '../../services/api';
import { useTranslation } from 'react-i18next';

const ProviderProfileScreen = ({ route, navigation }) => {
  const { t } = useTranslation();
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
  const guest = useSelector(selectGuest);

  const [showConsultationModal, setShowConsultationModal] = useState(false);
  const [selectedConsultationType, setSelectedConsultationType] =
    useState(null);
  const [consultationExpanded, setConsultationExpanded] = useState(true);
  const [showAlert, setShowAlert] = useState(false);

  // Animated bottom sheet
  const COLLAPSED_HEIGHT = 56;   // just the handle + title row
  const EXPANDED_HEIGHT = 200;   // handle + title + cards + tip
  const sheetHeight = useRef(new Animated.Value(EXPANDED_HEIGHT)).current;
  const lastHeight = useRef(EXPANDED_HEIGHT);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gs) => Math.abs(gs.dy) > 3,
      onPanResponderMove: (_, gs) => {
        // follow finger in real-time, clamped between collapsed and expanded
        const next = Math.max(COLLAPSED_HEIGHT, Math.min(EXPANDED_HEIGHT, lastHeight.current - gs.dy));
        sheetHeight.setValue(next);
      },
      onPanResponderRelease: (_, gs) => {
        const current = lastHeight.current - gs.dy;
        const mid = (COLLAPSED_HEIGHT + EXPANDED_HEIGHT) / 2;
        const toExpanded = current > mid;
        const toValue = toExpanded ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT;
        lastHeight.current = toValue;
        setConsultationExpanded(toExpanded);
        Animated.spring(sheetHeight, {
          toValue,
          useNativeDriver: false,
          bounciness: 4,
        }).start();
      },
    })
  ).current;
  const [alertConfig, setAlertConfig] = useState({});
  const [error, setError] = useState(null);

  // Call modal state (like SearchScreen)
  const [showCallModal, setShowCallModal] = useState(false);
  const [selectedCallType, setSelectedCallType] = useState(null);

  // Use provider from Redux store or fallback to navigation params
  // Prioritize route params for immediate display, then Redux (which gets updated after API fetch)
  const currentProvider = provider || route.params?.provider;

  // Helper function to get valid image URL using the API service utility
  const getValidImageUrl = imageUrl => {
    return fixImageUrl(imageUrl);
  };

  useEffect(() => {
    applyStatusBarConfig('primary');
    
    if (!providerId) {
      setError('Provider ID is missing');
      return;
    }

    // Guest users don't have a profile in the DB — skip API calls
    if (providerId.startsWith('guest_')) {
      return;
    }

    // Clear stale Redux provider so we don't show wrong profile briefly
    dispatch(clearCurrentProvider());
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

      // Skip API calls for guest IDs
      if (providerId.startsWith('guest_')) return;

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
    console.log('📞 ========== CONSULTATION PRESS ==========');
    console.log('📞 Type:', type);
    console.log('📞 Provider:', currentProvider?.fullName);
    console.log('📞 Is Guest:', isGuest);
    console.log('📞 Has User:', !!user);
    console.log('📞 Has Guest:', !!guest);
    
    if (!currentProvider) {
      console.log('❌ No provider data');
      return;
    }

    // Check authentication - allow both regular users and guests
    if (!user && !guest) {
      console.log('❌ Not authenticated - showing login alert');
      Alert.alert(
        t('providerProfile.authRequired'),
        t('providerProfile.authRequiredMessage'),
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('common.login'), onPress: () => navigation.navigate('Auth') },
        ],
      );
      return;
    }
    
    console.log('✅ User authenticated, proceeding...');

    if (type === CONSULTATION_TYPES.CHAT) {
      // Chat: Navigate directly to chat (like SearchScreen)
      navigation.navigate('ChatRoom', {
        providerId: currentProvider._id,
        providerName: currentProvider.fullName || currentProvider.name,
        name: currentProvider.fullName || currentProvider.name,
        isOnline: currentProvider.consultationStatus === 'available',
        consultationType: 'chat',
        isDirectChat: true,
      });
    } else if (type === CONSULTATION_TYPES.AUDIO || type === CONSULTATION_TYPES.VIDEO) {
      // Audio/Video: Check if provider is available
      if (currentProvider.consultationStatus !== 'available') {
        Alert.alert(
          t('providerProfile.providerUnavailable'),
          t('providerProfile.providerUnavailableMessage', {
            name: currentProvider.fullName,
            status: currentProvider.consultationStatus
          }),
        );
        return;
      }

      // Get provider rate for the selected mode
      const providerRate =
        currentProvider.rates?.perMinute?.audioVideo ??
        currentProvider.rates?.perMinute?.[type] ??
        currentProvider.rates?.[type] ??
        0;

      // STRICT WALLET CHECK for paid calls - Show balance and talk time
      if (providerRate > 0) {
        try {
          let userWallet = 0;
          if (isGuest) {
            const guestWalletResponse = await api.get('/guest-wallet/balance');
            userWallet = guestWalletResponse.data?.data?.balance || 0;
          } else {
            const walletResponse = await api.get('/wallet/balance');
            userWallet = walletResponse.data?.data?.walletBalance || 0;
          }

          console.log('💰 WALLET CHECK:', {
            userWallet,
            providerRate,
            canAfford: userWallet >= providerRate,
          });

          // 🚨 STRICT VALIDATION - Reject if balance < 1 minute rate
          if (userWallet < providerRate) {
            const shortfall = providerRate - userWallet;

            Alert.alert(
              t('providerProfile.insufficientBalance'),
              t('providerProfile.insufficientBalanceMessage', {
                required: providerRate,
                balance: userWallet.toFixed(2),
                shortfall: shortfall.toFixed(2)
              }),
              [
                { text: t('common.cancel'), style: 'cancel' },
                {
                  text: t('providerProfile.addMoney'),
                  onPress: () => {
                    if (isGuest) {
                      navigation.navigate('GuestWallet');
                    } else {
                      navigation.navigate('Wallet');
                    }
                  },
                },
              ],
            );
            return;
          }

          // ✅ Show how many minutes user can talk
          const maxMinutes = Math.floor(userWallet / providerRate);
          console.log(`✅ Wallet check passed! User can talk for ${maxMinutes} minutes`);

          // Show confirmation with talk time
          Alert.alert(
            t('providerProfile.startCall', {
              type: type === CONSULTATION_TYPES.AUDIO ? t('providerProfile.audio') : t('providerProfile.video')
            }),
            t('providerProfile.startCallMessage', {
              balance: userWallet.toFixed(2),
              rate: providerRate,
              minutes: maxMinutes
            }),
            [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('providerProfile.startCallButton'),
                onPress: () => {
                  // Show call modal
                  setSelectedCallType(type);
                  setShowCallModal(true);
                },
              },
            ],
          );
          return; // Wait for user confirmation
        } catch (error) {
          console.error('Error checking wallet balance:', error);
          Alert.alert(
            t('common.error'),
            t('providerProfile.walletCheckError'),
          );
          return;
        }
      }

      // Show call modal for free calls
      setSelectedCallType(type);
      setShowCallModal(true);
    }
  };

  const handleCallStarted = consultationParams => {
    // Close modal
    setShowCallModal(false);
    setSelectedCallType(null);

    // Navigate to consultation room
    navigation.navigate('ConsultationRoom', consultationParams);
  };

  const handleCloseCallModal = () => {
    setShowCallModal(false);
    setSelectedCallType(null);
  };

  const handleShareProfile = async () => {
    if (!currentProvider) return;

    try {
      const shareMessage = `Check out ${currentProvider.fullName} on QuickChat!\n\n` +
        `${currentProvider.profession}\n` +
        `⭐ ${(averageRating || 0).toFixed(1)} (${totalReviews || 0} reviews)\n\n` +
        `${currentProvider.bio ? currentProvider.bio.substring(0, 100) + '...\n\n' : ''}` +
        `💬 Chat for FREE\n` +
        `📞 Audio/Video calls available\n\n` +
        `Download QuickChat to connect!`;

      const result = await Share.share(
        {
          message: shareMessage,
          title: `${currentProvider.fullName} - QuickChat Provider`,
        },
        {
          dialogTitle: 'Share Provider Profile',
          subject: `${currentProvider.fullName} on QuickChat`, // For email sharing
        }
      );

      if (result.action === Share.sharedAction) {
        if (result.activityType) {
          console.log('✅ Shared via:', result.activityType);
        } else {
          console.log('✅ Profile shared successfully');
        }
      } else if (result.action === Share.dismissedAction) {
        console.log('❌ Share dismissed');
      }
    } catch (error) {
      console.error('❌ Error sharing profile:', error);
      Alert.alert(t('providerProfile.shareFailed'), t('providerProfile.shareFailedMessage'));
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
          <VectorIcon name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>{t('providerProfile.title')}</Text>

        <TouchableOpacity 
          style={styles.shareButton}
          onPress={handleShareProfile}
        >
          <VectorIcon name="share" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    );
  };

  const renderProviderInfo = () => {
    if (!currentProvider) return null;

    const isAvailable = currentProvider.consultationStatus === 'available';

    return (
      <View style={styles.providerInfoCard}>
        {/* Cover Image Background */}
        <View style={styles.coverBackground}>
          <View style={styles.coverGradient} />
        </View>

        {/* Avatar and Basic Info */}
        <View style={styles.avatarSection}>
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
                  <Text style={styles.avatarPlaceholderText}>
                    {(currentProvider.fullName || 'P').charAt(0).toUpperCase()}
                  </Text>
                </View>
              );
            })()}
            {currentProvider.isVerified && (
              <View style={styles.verifiedBadge}>
                <VectorIcon name="checkmark" size={14} color={COLORS.surface} />
              </View>
            )}
          </View>

          {/* Status Badge - Floating */}
          <View
            style={[
              styles.statusBadgeFloating,
              isAvailable ? styles.available : styles.unavailable,
            ]}
          >
            <View
              style={[
                styles.statusDot,
                isAvailable ? styles.availableDot : styles.unavailableDot,
              ]}
            />
            <Text
              style={[
                styles.statusText,
                isAvailable ? styles.availableText : styles.unavailableText,
              ]}
            >
              {isAvailable ? t('providerProfile.availableNow') : currentProvider.consultationStatus || t('providerProfile.offline')}
            </Text>
          </View>
        </View>

        {/* Provider Details */}
        <View style={styles.providerDetails}>
          <Text style={styles.providerName}>{currentProvider.fullName}</Text>
          <Text style={styles.providerProfession}>
            {currentProvider.profession}
          </Text>

          {/* Rating and Reviews */}
          <View style={styles.ratingRow}>
            <View style={styles.ratingContainer}>
              <View style={styles.starsContainer}>
                {[...Array(5)].map((_, index) => {
                  const displayRating = averageRating || currentProvider?.rating?.average || 0;
                  return (
                    <VectorIcon
                      key={index}
                      name="star"
                      size={14}
                      color={index < Math.floor(displayRating) ? '#FFD700' : '#E5E7EB'}
                      filled={index < Math.floor(displayRating)}
                    />
                  );
                })}
              </View>
              <Text style={styles.ratingText}>
                {(averageRating || currentProvider?.rating?.average || 0).toFixed(1)}
              </Text>
              <Text style={styles.reviewCount}>({totalReviews || currentProvider?.rating?.count || 0})</Text>
            </View>

            {/* Location */}
            {currentProvider.place && (
              <View style={styles.locationContainer}>
                <VectorIcon
                  name="location"
                  size={14}
                  color={COLORS.textSecondary}
                />
                <Text style={styles.locationText} numberOfLines={1}>
                  {currentProvider.place.city && currentProvider.place.state
                    ? `${currentProvider.place.city}, ${currentProvider.place.state}`
                    : currentProvider.place.city ||
                      currentProvider.place.state ||
                      'India'}
                </Text>
              </View>
            )}
          </View>

          {/* Bio */}
          {currentProvider.bio && (
            <View style={styles.bioContainer}>
              <Text style={styles.bioLabel}>
                <VectorIcon name="information-circle" size={14} color={COLORS.primary} /> {t('providerProfile.about')}
              </Text>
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
        <View style={styles.sectionHeaderRow}>
          <VectorIcon name="bulb" size={20} color={COLORS.primary} />
          <Text style={styles.sectionTitle}>{t('providerProfile.skillsExpertise')}</Text>
        </View>
        <View style={styles.skillsContainer}>
          {(currentProvider.skills || []).map((skill, index) => (
            <View key={index} style={styles.skillTag}>
              <VectorIcon name="checkmark-circle" size={12} color={COLORS.primary} />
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
        <View style={styles.sectionHeaderRow}>
          <VectorIcon name="chatbubbles" size={20} color={COLORS.secondary} />
          <Text style={styles.sectionTitle}>{t('providerProfile.languages')}</Text>
        </View>
        <View style={styles.languagesContainer}>
          {(currentProvider.languagesKnown || []).map((language, index) => (
            <View key={index} style={styles.languageTag}>
              <VectorIcon name="globe" size={12} color={COLORS.secondary} />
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
        <View style={styles.sectionHeaderRow}>
          <VectorIcon name="wallet" size={20} color={COLORS.success} />
          <Text style={styles.sectionTitle}>{t('providerProfile.pricingDetails')}</Text>
        </View>
        <View style={styles.ratesContainer}>
          {/* Chat Pricing */}
          {currentProvider.consultationModes?.chat && (
            <View style={[styles.rateCard, { borderLeftColor: COLORS.primary, borderLeftWidth: 4 }]}>
              <View style={styles.rateHeader}>
                <View
                  style={[
                    styles.rateIconContainer,
                    { backgroundColor: '#DBEAFE' },
                  ]}
                >
                  <VectorIcon name="chatbubble" size={20} color={COLORS.primary} />
                </View>
                <View style={styles.rateInfo}>
                  <Text style={styles.rateType}>{t('providerProfile.chatConsultation')}</Text>
                  <Text style={styles.rateDescription}>
                    {t('providerProfile.textBasedMessaging')}
                  </Text>
                </View>
              </View>
              <View style={styles.ratePricing}>
                <View style={styles.freeTagLarge}>
                  <Text style={styles.freeTagText}>{t('common.free')}</Text>
                </View>
                <Text style={styles.rateSubtext}>{t('providerProfile.alwaysFreeChat')}</Text>
              </View>
            </View>
          )}

          {/* Audio/Video Pricing */}
          {(currentProvider.consultationModes?.audio ||
            currentProvider.consultationModes?.video) && (
            <View style={[styles.rateCard, { borderLeftColor: COLORS.secondary, borderLeftWidth: 4 }]}>
              <View style={styles.rateHeader}>
                <View
                  style={[
                    styles.rateIconContainer,
                    { backgroundColor: '#EDE9FE' },
                  ]}
                >
                  <VectorIcon name="mic" size={16} color={COLORS.secondary} />
                  <VectorIcon name="videocam" size={16} color={COLORS.secondary} />
                </View>
                <View style={styles.rateInfo}>
                  <Text style={styles.rateType}>{t('providerProfile.audioVideoCalls')}</Text>
                  <Text style={styles.rateDescription}>
                    {t('providerProfile.realTimeConsultation')}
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
                <Text style={styles.rateSubtext}>{t('providerProfile.perMinute')}</Text>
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
          <Text style={styles.sectionTitle}>{t('providerProfile.reviews', { count: totalReviews })}</Text>
          <TouchableOpacity>
            <Text style={styles.seeAllText}>{t('common.seeAll')}</Text>
          </TouchableOpacity>
        </View>

        <FlatList
          data={(ratings || []).slice(0, 3)}
          renderItem={({ item }) => (
            <View style={styles.reviewItem}>
              <View style={styles.reviewHeader}>
                <Text style={styles.reviewerName}>
                  {item.isAnonymous
                    ? t('providerProfile.anonymous')
                    : item.user?.fullName || t('providerProfile.user')}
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

    const handleTitlePress = () => {
      const toExpanded = !consultationExpanded;
      const toValue = toExpanded ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT;
      lastHeight.current = toValue;
      setConsultationExpanded(toExpanded);
      Animated.spring(sheetHeight, {
        toValue,
        useNativeDriver: false,
        bounciness: 4,
      }).start();
    };

    return (
      <Animated.View style={[styles.consultationButtons, { height: sheetHeight, overflow: 'hidden' }]}>
        <View style={styles.dragHandle} {...panResponder.panHandlers} />
        <TouchableOpacity
          style={styles.consultationTitleRow}
          onPress={handleTitlePress}
          activeOpacity={0.7}
          {...panResponder.panHandlers}
        >
          <Text style={styles.consultationTitle}>{t('providerProfile.startConsultation')}</Text>
          <VectorIcon
            name={consultationExpanded ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={COLORS.textPrimary}
          />
        </TouchableOpacity>

        <View style={styles.buttonGrid}>
          {/* Chat Button - Always enabled */}
          <TouchableOpacity
            style={[styles.consultationCard, styles.chatCard]}
            onPress={() => handleConsultationPress(CONSULTATION_TYPES.CHAT)}
          >
            <View style={styles.consultationIconBg}>
              <VectorIcon name="chatbubble" size={13} color={COLORS.primary} />
            </View>
            <Text style={styles.consultationCardTitle}>{t('providerProfile.chat')}</Text>
            <View style={styles.freeTag}>
              <Text style={styles.freeTagText}> {t('providerProfile.free')}</Text>
            </View>
          </TouchableOpacity>

          {/* Audio Button */}
          <TouchableOpacity
            style={[
              styles.consultationCard,
              styles.audioCard,
              !isAvailable && styles.disabledCard,
            ]}
            onPress={() => handleConsultationPress(CONSULTATION_TYPES.AUDIO)}
            disabled={!isAvailable}
          >
            <View style={[styles.consultationIconBg, !isAvailable && styles.disabledIconBg]}>
              <VectorIcon
                name="mic"
                size={13}
                color={isAvailable ? COLORS.secondary : '#9CA3AF'}
              />
            </View>
            <Text style={[styles.consultationCardTitle, !isAvailable && styles.disabledText]}>
              {t('providerProfile.audio')}
            </Text>
            <Text style={[styles.consultationCardPrice, !isAvailable && styles.disabledText]}>
              ₹{rates.perMinute?.audioVideo ?? rates.perMinute?.audio ?? rates.audio ?? 3}
              {t('providerProfile.perMin')}
            </Text>
          </TouchableOpacity>

          {/* Video Button */}
          <TouchableOpacity
            style={[
              styles.consultationCard,
              styles.videoCard,
              !isAvailable && styles.disabledCard,
            ]}
            onPress={() => handleConsultationPress(CONSULTATION_TYPES.VIDEO)}
            disabled={!isAvailable}
          >
            <View style={[styles.consultationIconBg, !isAvailable && styles.disabledIconBg]}>
              <VectorIcon
                name="videocam"
                size={13}
                color={isAvailable ? COLORS.error : '#9CA3AF'}
              />
            </View>
            <Text style={[styles.consultationCardTitle, !isAvailable && styles.disabledText]}>
              {t('providerProfile.video')}
            </Text>
            <Text style={[styles.consultationCardPrice, !isAvailable && styles.disabledText]}>
              ₹{rates.perMinute?.audioVideo ?? rates.perMinute?.video ?? rates.video ?? 3}
              {t('providerProfile.perMin')}
            </Text>
          </TouchableOpacity>
        </View>

        {!isAvailable && (
          <View style={styles.unavailableNotice}>
            <VectorIcon name="information-circle" size={16} color={COLORS.warning} />
            <Text style={styles.unavailableText}>
              {t('providerProfile.unavailableNotice', { status: currentProvider.consultationStatus })}
            </Text>
          </View>
        )}

        {isAvailable && (
          <View style={styles.tipContainer}>
            <VectorIcon name="bulb" size={16} color={COLORS.primary} />
            <Text style={styles.tipText}>
              {t('providerProfile.tipText', { name: currentProvider.fullName.split(' ')[0] })}
            </Text>
          </View>
        )}
      </Animated.View>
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
    return <LoadingSpinner overlay text={t('providerProfile.loading')} />;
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

          <Text style={styles.headerTitle}>{t('providerProfile.providerDetails')}</Text>

          <View style={styles.shareButton} />
        </View>

        <View style={styles.errorContainer}>
          <VectorIcon name="alert-circle" size={48} color={COLORS.error} />
          <Text style={styles.errorTitle}>{t('providerProfile.errorLoadingProfile')}</Text>
          <Text style={styles.errorMessage}>{error}</Text>
          <Button
            title={t('common.tryAgain')}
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

          <Text style={styles.headerTitle}>{t('providerProfile.providerDetails')}</Text>

          <View style={styles.shareButton} />
        </View>

        <View style={styles.errorContainer}>
          <VectorIcon name="person" size={48} color={COLORS.textSecondary} />
          <Text style={styles.errorTitle}>{t('providerProfile.providerNotFound')}</Text>
          <Text style={styles.errorMessage}>
            {t('providerProfile.providerNotFoundMessage')}
          </Text>
          <Button
            title={t('common.goBack')}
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

      {/* Call Request Modal (like SearchScreen) */}
      <CallRequestModal
        visible={showCallModal}
        provider={currentProvider}
        callType={selectedCallType}
        onClose={handleCloseCallModal}
        onCallStarted={handleCallStarted}
      />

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
                <Text style={styles.alertButtonText}>{t('common.ok')}</Text>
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
    backgroundColor: '#F5F5F5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.primary,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  backButton: {
    padding: SPACING.sm,
  },
  headerTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  shareButton: {
    padding: SPACING.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: BORDER_RADIUS.md,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: SPACING.xl,
  },
  // Enhanced Provider Info Card
  providerInfoCard: {
    backgroundColor: COLORS.surface,
    marginBottom: SPACING.md,
    overflow: 'hidden',
  },
  coverBackground: {
    height: 60,
    backgroundColor: COLORS.primary,
    position: 'relative',
  },
  coverGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
  },
  avatarSection: {
    alignItems: 'center',
    marginTop: -30,
    marginBottom: SPACING.md,
  },
  avatarContainer: {
    position: 'relative',
    alignItems: 'center',
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#F3F4F6',
    borderWidth: 4,
    borderColor: COLORS.surface,
  },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: COLORS.surface,
  },
  avatarPlaceholderText: {
    fontSize: 36,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.success,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: COLORS.surface,
  },
  statusBadgeFloating: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.xl,
    marginTop: SPACING.sm,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  providerDetails: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
  },
  providerName: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: SPACING.xs,
  },
  providerProfession: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.md,
  },
  ratingRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: SPACING.md,
    gap: SPACING.md,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  starsContainer: {
    flexDirection: 'row',
    marginRight: SPACING.xs,
    alignItems: 'center',
    gap: 2,
  },
  ratingText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginRight: SPACING.xs,
  },
  reviewCount: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    alignSelf: 'center',
  },
  available: {
    backgroundColor: '#D1FAE5',
  },
  unavailable: {
    backgroundColor: '#FEE2E2',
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
    backgroundColor: '#EF4444',
  },
  statusText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
  },
  availableText: {
    color: COLORS.success,
  },
  unavailableText: {
    color: '#EF4444',
  },
  bioContainer: {
    backgroundColor: '#F9FAFB',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    marginTop: SPACING.md,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.primary,
  },
  bioLabel: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  bio: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  section: {
    backgroundColor: COLORS.surface,
    marginBottom: SPACING.md,
    padding: SPACING.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  seeAllText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '600',
  },
  skillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  skillTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary + '15',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    gap: 4,
  },
  skillText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '500',
  },
  languagesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  languageTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.secondary + '15',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    gap: 4,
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
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
    flexDirection: 'row',
    gap: 4,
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
  freeTagLarge: {
    backgroundColor: COLORS.success,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.md,
    marginBottom: SPACING.xs,
  },
  freeTagText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  rateAmount: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  rateSubtext: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    marginTop: 2,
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
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.sm,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    borderTopLeftRadius: BORDER_RADIUS.xl,
    borderTopRightRadius: BORDER_RADIUS.xl,
  },
  consultationTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  consultationTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 4,
    marginBottom: SPACING.sm,
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
    alignSelf: 'center',
    marginBottom: 8,
  },
  buttonGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  consultationCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.lg,
    paddingVertical: 6,
    paddingHorizontal: 4,
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  chatCard: {
    borderColor: '#DBEAFE',
    backgroundColor: '#F0F9FF',
  },
  audioCard: {
    borderColor: '#EDE9FE',
    backgroundColor: '#FAF5FF',
  },
  videoCard: {
    borderColor: '#FEE2E2',
    backgroundColor: '#FEF2F2',
  },
  disabledCard: {
    backgroundColor: '#F3F4F6',
    opacity: 0.6,
    borderColor: '#E5E7EB',
  },
  consultationIconBg: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 3,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  disabledIconBg: {
    backgroundColor: '#F9FAFB',
  },
  consultationCardTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 1,
    textAlign: 'center',
  },
  consultationCardPrice: {
    fontSize: 9,
    color: COLORS.textSecondary,
    fontWeight: '500',
    textAlign: 'center',
  },
  freeTag: {
    backgroundColor: COLORS.success,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: BORDER_RADIUS.sm,
  },
  disabledText: {
    color: '#9CA3AF',
  },
  unavailableNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
    marginTop: SPACING.sm,
    gap: SPACING.sm,
  },
  unavailableText: {
    fontSize: FONT_SIZES.xs,
    color: '#92400E',
    flex: 1,
    lineHeight: 16,
  },
  tipContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.primary + '10',
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
    marginTop: SPACING.sm,
    gap: SPACING.sm,
  },
  tipText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.primary,
    flex: 1,
    lineHeight: 16,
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
