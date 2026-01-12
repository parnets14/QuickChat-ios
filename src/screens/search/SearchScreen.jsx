import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  FlatList,
  TextInput,
  RefreshControl,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import AsyncStorage from '@react-native-async-storage/async-storage';
import io from 'socket.io-client';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
  STORAGE_KEYS,
  API_CONFIG,
} from '../../config/constants';
import {
  searchProviders,
  getCategories,
} from '../../store/actions/providerActions';
import {
  selectProviders,
  selectProviderLoading,
  selectPagination,
  updateProviderStatus,
} from '../../store/slices/providerSlice';
import {
  selectUser,
  selectGuest,
  selectIsAuthenticated,
  selectIsGuest,
} from '../../store/slices/authSlice';

// Import components
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Button from '../../components/common/Button';
import VectorIcon from '../../components/common/VectorIcon';
import StatusToggle from '../../components/common/StatusToggle';
import CallRequestModal from '../../components/call/CallRequestModal';
import { fixImageUrl } from '../../services/api';
import api from '../../services/api';

const SearchScreen = ({ route, navigation }) => {
  const dispatch = useDispatch();
  const { category, quickChat } = route.params || {};

  // Selectors
  const providers = useSelector(selectProviders);
  const loading = useSelector(selectProviderLoading);
  const pagination = useSelector(selectPagination);
  const user = useSelector(selectUser);
  const guest = useSelector(selectGuest);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isGuest = useSelector(selectIsGuest);

  // Use guest data for guest users, user data for regular users
  const currentUser = isGuest ? guest : user;
  const isUserLoggedIn = isAuthenticated || isGuest; // Both regular users and guests can access features

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('fees'); // Default to fees like web
  const [refreshing, setRefreshing] = useState(false);
  const [socket, setSocket] = useState(null);
  const [statusUpdateTimeouts, setStatusUpdateTimeouts] = useState(new Map());

  // Call modal state
  const [showCallModal, setShowCallModal] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState(null);
  const [selectedCallType, setSelectedCallType] = useState(null);

  // Fetch providers on component mount and setup socket listeners
  useEffect(() => {
    loadInitialData();

    // Setup socket connection for real-time status updates (like web version)
    const setupSocketConnection = async () => {
      try {
        const tokens = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
        let token = null;

        if (tokens) {
          const { accessToken } = JSON.parse(tokens);
          token = accessToken;
        }

        if (token) {
          // Use imported socket.io-client
          const socketInstance = io(
            API_CONFIG.SOCKET_URL || API_CONFIG.BASE_URL.replace('/api', ''),
            {
              auth: { token },
              transports: ['websocket', 'polling'],
            },
          );

          socketInstance.on('connect', () => {
            console.log('🔄 Search screen socket connected for status updates');
          });

          // Listen for provider status changes (like web version)
          socketInstance.on('providerStatusChanged', data => {
            console.log('🔄 Provider status changed in search screen:', data);

            // Use debounced status update to prevent flashing
            updateProviderStatusDebounced(data.providerId, data.status);
          });

          // Also listen for user online/offline events
          socketInstance.on('user:online', ({ userId }) => {
            console.log('👤 User came online in search screen:', userId);
            updateProviderStatusDebounced(userId, 'available');
          });

          socketInstance.on('user:offline', ({ userId }) => {
            console.log('👤 User went offline in search screen:', userId);
            updateProviderStatusDebounced(userId, 'offline');
          });

          socketInstance.on('disconnect', () => {
            console.log('🔄 Search screen socket disconnected');
          });

          setSocket(socketInstance);

          // Return cleanup function
          return () => {
            if (socketInstance && socketInstance.connected) {
              console.log('🧹 Cleaning up search screen socket connection');
              socketInstance.disconnect();
            }
          };
        }
      } catch (error) {
        console.error('❌ Error setting up socket connection:', error);
        return null;
      }
    };

    let cleanup = null;
    setupSocketConnection().then(cleanupFn => {
      cleanup = cleanupFn;
    });

    return () => {
      if (cleanup && typeof cleanup === 'function') {
        cleanup();
      }
      if (socket && socket.connected) {
        socket.disconnect();
      }

      // Clear all pending status update timeouts
      statusUpdateTimeouts.forEach(timeoutId => {
        clearTimeout(timeoutId);
      });
      setStatusUpdateTimeouts(new Map());
    };
  }, []);

  useEffect(() => {
    if (category || quickChat) {
      fetchProviders();
    }
  }, [category, quickChat]);

  // Debounced search like web version
  useEffect(() => {
    const searchTimeout = setTimeout(() => {
      fetchProviders();
    }, 500); // Debounce search

    return () => clearTimeout(searchTimeout);
  }, [searchQuery, sortBy]);

  const loadInitialData = useCallback(async () => {
    try {
      console.log('🔄 Loading initial data...');
      await dispatch(getCategories());
      await fetchProviders();
      console.log('✅ Initial data loaded');
    } catch (error) {
      console.error('❌ Error loading initial data:', error);
    }
  }, [dispatch, fetchProviders]);

  // Debounced status update to prevent rapid online/offline flashing
  const updateProviderStatusDebounced = useCallback(
    (providerId, status) => {
      // Clear any existing timeout for this provider
      if (statusUpdateTimeouts.has(providerId)) {
        clearTimeout(statusUpdateTimeouts.get(providerId));
      }

      // For online status, update immediately
      if (status === 'available') {
        dispatch(updateProviderStatus({ providerId, status }));
        statusUpdateTimeouts.delete(providerId);
        return;
      }

      // For offline status, add a small delay to prevent flashing
      const timeoutId = setTimeout(() => {
        dispatch(updateProviderStatus({ providerId, status }));
        setStatusUpdateTimeouts(prev => {
          const newMap = new Map(prev);
          newMap.delete(providerId);
          return newMap;
        });
      }, 1000); // 1 second delay for offline status

      setStatusUpdateTimeouts(prev => {
        const newMap = new Map(prev);
        newMap.set(providerId, timeoutId);
        return newMap;
      });
    },
    [dispatch, statusUpdateTimeouts],
  );

  // Fetch providers from API
  const fetchProviders = useCallback(
    async (loadMore = false) => {
      try {
        const searchFilters = {
          page: loadMore ? (pagination?.page || 1) + 1 : 1,
          limit: 10, // Show 10 providers per page
        };

        // Add search query
        if (searchQuery.trim()) {
          searchFilters.q = searchQuery.trim();
        }

        const response = await dispatch(searchProviders(searchFilters));
      } catch (error) {
        console.error('Error searching providers:', error);
        Alert.alert('Error', 'Failed to search advisors. Please try again.');
      }
    },
    [dispatch, searchQuery], // Remove pagination and providers dependencies to prevent infinite loops
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchProviders();
    setRefreshing(false);
  }, [fetchProviders]);

  const handleConsultationPress = useCallback(
    async (provider, mode) => {
      // Check if user is logged in (either regular user or guest)
      if (!isUserLoggedIn) {
        Alert.alert(
          'Login Required',
          'Please log in or continue as guest to access consultation features.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Login', onPress: () => navigation.navigate('Auth') },
          ],
        );
        return;
      }

      // Handle different consultation types like web version
      if (mode === 'chat') {
        // Chat: Navigate directly to chat without availability check (like web version)
        // Chat should work even when provider is offline - messages will be delivered when they come online
        console.log('🔍 DEBUG - Starting direct chat with provider:', {
          providerId: provider._id,
          providerName: provider.fullName || provider.name,
          userIsProvider: currentUser?.isServiceProvider || false,
          userIsGuest: isGuest,
          userName: currentUser?.fullName || currentUser?.name || 'User',
        });

        navigation.navigate('ChatRoom', {
          providerId: provider._id,
          providerName: provider.fullName || provider.name,
          name: provider.fullName || provider.name,
          isOnline: provider.consultationStatus === 'available',
          consultationType: 'chat',
          isDirectChat: true, // Free direct chat
        });
      } else if (mode === 'audio' || mode === 'video') {
        // Audio/Video: Check if provider is available (calls need real-time interaction)
        if (provider.consultationStatus !== 'available') {
          Alert.alert(
            'Provider Unavailable',
            `${provider.fullName || provider.name} is currently ${
              provider.consultationStatus
            }. Audio and video calls are unavailable, but you can still send messages.`,
          );
          return;
        }

        // Get provider rate for the selected mode (like web app)
        const providerRate =
          provider.rates?.perMinute?.audioVideo ??
          provider.rates?.perMinute?.[mode] ??
          provider.rates?.[mode] ??
          0;

        console.log('💰 Provider rate for', mode, ':', providerRate);

        // Check wallet balance for paid calls (like web app)
        if (providerRate > 0) {
          try {
            console.log('💰 Checking wallet balance for paid call...');

            let userWallet = 0;
            if (isGuest) {
              const guestWalletResponse = await api.get(
                '/guest-wallet/balance',
              );
              userWallet = guestWalletResponse.data?.data?.balance || 0;
            } else {
              const walletResponse = await api.get('/wallet/balance');
              userWallet = walletResponse.data?.data?.walletBalance || 0;
            }

            // Check first-time status for potential free trial
            let isFirstTime = false;
            try {
              const freeTrialResponse = await api.get(
                `/free-trial/check-eligibility`,
              );
              isFirstTime =
                freeTrialResponse.data?.data?.isEligibleForFreeTrial || false;
            } catch (error) {
              console.log('Could not check free trial eligibility');
            }

            console.log('💰 Wallet and trial check:', {
              userWallet,
              providerRate,
              isFirstTime,
              canAfford: userWallet >= providerRate || isFirstTime,
            });

            // If not first time and insufficient funds, show error
            if (!isFirstTime && userWallet < providerRate) {
              Alert.alert(
                'Insufficient Balance',
                `You need at least ₹${providerRate} in your wallet to start this consultation. Please add money to your wallet first.`,
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Add Money',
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
          } catch (error) {
            console.error('Error checking wallet balance:', error);
            Alert.alert(
              'Error',
              'Failed to check wallet balance. Please try again.',
            );
            return;
          }
        }

        // Show call modal like web app
        setSelectedProvider(provider);
        setSelectedCallType(mode);
        setShowCallModal(true);
      }
    },
    [isUserLoggedIn, navigation, currentUser, isGuest],
  );

  // Sort providers like web version - memoized to prevent re-renders
  const sortedProviders = useMemo(() => {
    let sorted = [...providers];

    switch (sortBy) {
      case 'name':
        sorted.sort((a, b) =>
          (a.fullName || a.name || '').localeCompare(
            b.fullName || b.name || '',
          ),
        );
        break;
      case 'language':
        sorted.sort((a, b) => {
          const aLang = (a.languagesKnown && a.languagesKnown[0]) || '';
          const bLang = (b.languagesKnown && b.languagesKnown[0]) || '';
          return aLang.localeCompare(bLang);
        });
        break;
      case 'rating':
        sorted.sort(
          (a, b) => (b.rating?.average || 0) - (a.rating?.average || 0),
        );
        break;
      case 'fees':
        // Sort by lowest fees (like web)
        sorted.sort((a, b) => {
          const getMainRate = provider => {
            const rates = provider.rates || {};
            return (
              rates.perMinute?.audioVideo ??
              rates.audio ??
              rates.video ??
              rates.chat ??
              0
            );
          };
          return getMainRate(a) - getMainRate(b);
        });
        break;
      case 'place':
        // Sort by place alphabetically (like web)
        sorted.sort((a, b) => {
          const aPlace = a.place
            ? `${a.place.city || ''}, ${a.place.state || ''}`
                .trim()
                .replace(/^,|,$/, '')
            : a.location || 'India';
          const bPlace = b.place
            ? `${b.place.city || ''}, ${b.place.state || ''}`
                .trim()
                .replace(/^,|,$/, '')
            : b.location || 'India';
          return aPlace.localeCompare(bPlace);
        });
        break;
      default:
        break;
    }

    return sorted;
  }, [providers, sortBy]);

  // Memoized provider card for better performance
  const renderProviderCard = useCallback(
    ({ item: provider }) => {
      const isAvailable = provider.consultationStatus === 'available';

      // Helper function to get valid image URL
      const getValidImageUrl = imageUrl => {
        return fixImageUrl(imageUrl);
      };

      // Helper function to get rating value
      const getRatingValue = () => {
        if (typeof provider.rating === 'number') {
          return provider.rating;
        }
        if (provider.rating && typeof provider.rating.average === 'number') {
          return provider.rating.average;
        }
        return 4.5; // Default rating
      };

      // Helper function to get review count
      const getReviewCount = () => {
        if (provider.totalReviews) return provider.totalReviews;
        if (provider.rating && provider.rating.count)
          return provider.rating.count;
        return 0;
      };

      const renderStars = rating => {
        const stars = Math.floor(rating);
        return [...Array(5)].map((_, i) => (
          <VectorIcon
            key={i}
            name="star"
            size={12}
            color={i < stars ? '#FFD700' : '#E5E7EB'}
            filled={i < stars}
          />
        ));
      };

      return (
        <TouchableOpacity
          style={styles.providerCard}
          onPress={() => handleProviderPress(provider)}
          activeOpacity={0.95}
        >
          {/* Header Section */}
          <View style={styles.cardHeader}>
            <View style={styles.avatarContainer}>
              {(() => {
                const validImageUrl = getValidImageUrl(provider.profilePhoto);
                console.log('🖼️ Image URL for provider:', {
                  providerId: provider._id,
                  originalUrl: provider.profilePhoto,
                  fixedUrl: validImageUrl,
                });

                return validImageUrl ? (
                  <Image
                    source={{ uri: validImageUrl }}
                    style={styles.avatar}
                    onError={error => {
                      console.log('❌ Image failed to load:', {
                        url: validImageUrl,
                        error: error.nativeEvent.error,
                        provider: provider.fullName || provider.name,
                      });
                    }}
                    onLoad={() => {
                      console.log('✅ Image loaded successfully:', {
                        url: validImageUrl,
                        provider: provider.fullName || provider.name,
                      });
                    }}
                    onLoadStart={() => {
                      console.log('🔄 Image loading started:', validImageUrl);
                    }}
                  />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarText}>
                      {(provider.fullName || provider.name || 'P')
                        .charAt(0)
                        .toUpperCase()}
                    </Text>
                  </View>
                );
              })()}
              {provider.isVerified && (
                <View style={styles.verifiedBadge}>
                  <VectorIcon
                    name="checkmark"
                    size={10}
                    color={COLORS.surface}
                  />
                </View>
              )}
            </View>

            <View style={styles.providerInfo}>
              <Text style={styles.providerName} numberOfLines={1}>
                {provider.fullName || provider.name}
              </Text>
              <Text style={styles.profession} numberOfLines={1}>
                {provider.profession}
              </Text>

              {/* Rating */}
              <View style={styles.ratingContainer}>
                <View style={styles.starsContainer}>
                  {renderStars(getRatingValue())}
                </View>
                <Text style={styles.ratingText}>
                  {getRatingValue().toFixed(1)}
                </Text>
                <Text style={styles.reviewCount}>({getReviewCount()})</Text>
              </View>

              {/* Location */}
              {(provider.place || provider.location) && (
                <View style={styles.locationContainer}>
                  <VectorIcon
                    name="location"
                    size={12}
                    color={COLORS.textSecondary}
                  />
                  <Text style={styles.locationText} numberOfLines={1}>
                    {provider.place
                      ? `${provider.place.city || ''}, ${
                          provider.place.state || ''
                        }`
                          .trim()
                          .replace(/^,|,$/, '') || 'India'
                      : provider.location || 'India'}
                  </Text>
                </View>
              )}
            </View>

            {/* Status Badge */}
            <View style={styles.statusContainer}>
              <View
                style={[
                  styles.statusBadge,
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
                  {isAvailable
                    ? 'Available'
                    : provider.consultationStatus || 'Offline'}
                </Text>
              </View>
            </View>
          </View>

          {/* Bio Section */}
          {provider.bio && (
            <View style={styles.bioSection}>
              <Text style={styles.bioText} numberOfLines={2}>
                {provider.bio}
              </Text>
            </View>
          )}

          {/* Languages */}
          {provider.languagesKnown && provider.languagesKnown.length > 0 && (
            <View style={styles.languagesSection}>
              <Text style={styles.sectionLabel}>Languages</Text>
              <View style={styles.languagesContainer}>
                {provider.languagesKnown.slice(0, 3).map((language, index) => (
                  <View key={index} style={styles.languageTag}>
                    <Text style={styles.languageText}>{language}</Text>
                  </View>
                ))}
                {provider.languagesKnown.length > 3 && (
                  <View style={styles.languageTag}>
                    <Text style={styles.languageText}>
                      +{provider.languagesKnown.length - 3}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          )}

          {/* Pricing Section */}
          <View style={styles.pricingSection}>
            <Text style={styles.sectionLabel}>Pricing</Text>
            <View style={styles.pricingRow}>
              {/* Chat - Always Free */}
              <View style={styles.priceItem}>
                <VectorIcon name="chatbubble" size={14} color="#2563EB" />
                <Text style={styles.priceLabel}>Chat</Text>
                <Text style={styles.freePriceValue}>FREE</Text>
              </View>

              {/* Audio & Video */}
              {(provider.consultationModes?.audio ||
                provider.consultationModes?.video) && (
                <View style={styles.priceItem}>
                  <View style={styles.callIcons}>
                    <VectorIcon name="mic" size={12} color="#7C3AED" />
                    <VectorIcon name="videocam" size={12} color="#DC2626" />
                  </View>
                  <Text style={styles.priceLabel}>Audio & Video</Text>
                  <Text style={styles.paidPriceValue}>
                    ₹
                    {provider.rates?.perMinute?.audioVideo ??
                      provider.rates?.perMinute?.audio ??
                      provider.rates?.audio ??
                      provider.rates?.video ??
                      50}
                    /min
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Quick Actions */}
          <View style={styles.quickActionsSection}>
            <Text style={styles.sectionLabel}>Quick Start</Text>
            <View style={styles.quickActionsRow}>
              {provider.consultationModes?.chat && (
                <TouchableOpacity
                  style={[
                    styles.quickActionBtn,
                    styles.chatBtn,
                    // Chat is always available (messages work offline)
                  ]}
                  onPress={() => handleConsultationPress(provider, 'chat')}
                >
                  <VectorIcon name="chatbubble" size={16} color="#FFFFFF" />
                  <Text style={styles.actionBtnText}>Chat</Text>
                </TouchableOpacity>
              )}

              {provider.consultationModes?.audio && (
                <TouchableOpacity
                  style={[
                    styles.quickActionBtn,
                    styles.audioBtn,
                    !isAvailable && styles.disabledBtn,
                  ]}
                  onPress={() =>
                    isAvailable && handleConsultationPress(provider, 'audio')
                  }
                  disabled={!isAvailable}
                >
                  <VectorIcon name="mic" size={16} color="#FFFFFF" />
                  <Text
                    style={[
                      styles.actionBtnText,
                      !isAvailable && styles.disabledText,
                    ]}
                  >
                    Audio
                  </Text>
                </TouchableOpacity>
              )}

              {provider.consultationModes?.video && (
                <TouchableOpacity
                  style={[
                    styles.quickActionBtn,
                    styles.videoBtn,
                    !isAvailable && styles.disabledBtn,
                  ]}
                  onPress={() =>
                    isAvailable && handleConsultationPress(provider, 'video')
                  }
                  disabled={!isAvailable}
                >
                  <VectorIcon name="videocam" size={16} color="#FFFFFF" />
                  <Text
                    style={[
                      styles.actionBtnText,
                      !isAvailable && styles.disabledText,
                    ]}
                  >
                    Video
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </TouchableOpacity>
      );
    },
    [handleConsultationPress],
  ); // Add dependencies for useCallback

  const handleClearSearch = () => {
    setSearchQuery('');
    fetchProviders();
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.goBack()}
      >
        <VectorIcon name="arrow-back" size={24} color={COLORS.textPrimary} />
      </TouchableOpacity>

      <Text style={styles.headerTitle}>Find Advisors</Text>

      {/* Status Toggle for Service Providers - Only show for authenticated service providers */}
      {currentUser?.isServiceProvider && isUserLoggedIn && (
        <StatusToggle
          size="small"
          showLabel={false}
          style={styles.statusToggle}
        />
      )}
    </View>
  );

  const renderSearchSection = () => (
    <View style={styles.searchSection}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <VectorIcon
            name="search"
            size={20}
            color={COLORS.primary}
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search anything"
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            placeholderTextColor={COLORS.textSecondary}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              style={styles.clearButton}
              onPress={() => setSearchQuery('')}
            >
              <VectorIcon name="close" size={16} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Sort Options - Like Web */}
      <View style={styles.sortRow}>
        <View style={styles.sortHeader}>
          <Text style={styles.sortTitle}>Sort by:</Text>
        </View>
        <View style={styles.sortOptionsContainer}>
          {[
            { value: 'name', label: 'Name', icon: 'person' },
            { value: 'language', label: 'Language', icon: 'chatbubble' },
            { value: 'rating', label: 'Rating', icon: 'star' },
            { value: 'fees', label: 'Fees (Low to High)', icon: 'wallet' },
            { value: 'place', label: 'Place', icon: 'location' },
          ].map(option => (
            <TouchableOpacity
              key={option.value}
              onPress={() => setSortBy(option.value)}
              style={[
                styles.sortOption,
                sortBy === option.value && styles.sortOptionActive,
              ]}
            >
              <VectorIcon
                name={option.icon}
                size={14}
                color={
                  sortBy === option.value ? COLORS.surface : COLORS.primary
                }
              />
              <Text
                style={[
                  styles.sortOptionText,
                  sortBy === option.value && styles.sortOptionTextActive,
                ]}
              >
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );

  const handleProviderPress = provider => {
    console.log('🔍 Navigating to provider profile:', provider._id);
    navigation.navigate('ProviderProfile', {
      providerId: provider._id,
      provider: provider, // Pass the provider data as well for immediate display
    });
  };

  const renderResultsHeader = () => (
    <View style={styles.resultsHeader}>
      <Text style={styles.resultsCount}>
        {loading
          ? 'Searching...'
          : `Showing ${sortedProviders.length} of ${
              pagination?.total || 0
            } advisors`}
      </Text>
    </View>
  );

  const renderProvidersList = () => {
    if (loading && (sortedProviders?.length || 0) === 0) {
      return (
        <View style={styles.loadingContainer}>
          <LoadingSpinner text="Loading advisors..." />
        </View>
      );
    }

    if ((sortedProviders?.length || 0) === 0) {
      return (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}>
            <VectorIcon name="search" size={48} color={COLORS.textSecondary} />
          </View>
          <Text style={styles.emptyStateTitle}>No advisors found</Text>
          <Text style={styles.emptyStateSubtitle}>
            Try adjusting your search terms or browse different categories
          </Text>
          <Button
            title="Clear Search"
            onPress={handleClearSearch}
            style={styles.clearSearchButton}
          />
        </View>
      );
    }

    return (
      <FlatList
        data={sortedProviders}
        renderItem={renderProviderCard}
        keyExtractor={item => item._id}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
        onEndReached={() => {
          if (
            pagination?.hasMore &&
            !loading &&
            sortedProviders?.length >= 10
          ) {
            fetchProviders(true);
          }
        }}
        onEndReachedThreshold={0.3} // Increased from 0.1 for better lazy loading
        ListFooterComponent={() => {
          if (loading && (sortedProviders?.length || 0) > 0) {
            return (
              <View style={styles.loadMoreContainer}>
                <LoadingSpinner text="Loading more..." />
              </View>
            );
          }

          // Show "Load More" button if we have providers and there might be more
          const shouldShowLoadMore =
            !loading &&
            (sortedProviders?.length || 0) >= 10 &&
            pagination?.hasMore === true; // Only show if explicitly true

          if (shouldShowLoadMore) {
            return (
              <View style={styles.loadMoreContainer}>
                <TouchableOpacity
                  style={styles.loadMoreButton}
                  onPress={() => {
                    fetchProviders(true);
                  }}
                >
                  <Text style={styles.loadMoreText}>Load More Advisors</Text>
                  <VectorIcon
                    name="chevron-down"
                    size={16}
                    color={COLORS.primary}
                  />
                </TouchableOpacity>
              </View>
            );
          }

          return <View style={styles.listFooter} />;
        }}
        // Performance optimizations
        removeClippedSubviews={true}
        maxToRenderPerBatch={5} // Render 5 items per batch
        updateCellsBatchingPeriod={100} // Update every 100ms
        initialNumToRender={8} // Show 8 items initially
        windowSize={10} // Keep 10 items in memory
      />
    );
  };

  const handleCallStarted = consultationParams => {
    // Remove billing room flag since mobile app doesn't have billing room
    const { billingRoom, ...params } = consultationParams;

    // Navigate to regular consultation room
    navigation.navigate('ConsultationRoom', params);
  };

  const handleCloseCallModal = () => {
    setShowCallModal(false);
    setSelectedProvider(null);
    setSelectedCallType(null);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {renderHeader()}
      {renderSearchSection()}
      {renderResultsHeader()}

      <View style={styles.content}>{renderProvidersList()}</View>

      {/* Call Request Modal */}
      <CallRequestModal
        visible={showCallModal}
        provider={selectedProvider}
        callType={selectedCallType}
        onClose={handleCloseCallModal}
        onCallStarted={handleCallStarted}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm, // Reduced from SPACING.md
    backgroundColor: COLORS.surface,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  backButton: {
    padding: SPACING.sm,
  },
  headerTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  statusToggle: {
    marginLeft: SPACING.sm,
  },
  filterButton: {
    padding: SPACING.sm,
    position: 'relative',
  },
  filterIndicator: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
  },

  // Search Section
  searchSection: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md, // Reduced from SPACING.lg
  },
  searchContainer: {
    marginBottom: SPACING.sm, // Reduced from SPACING.md
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.xl,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm, // Reduced from SPACING.md
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  searchIcon: {
    marginRight: SPACING.md,
  },
  searchInput: {
    flex: 1,
    fontSize: FONT_SIZES.md, // Reduced from FONT_SIZES.lg
    color: COLORS.textPrimary,
    paddingVertical: SPACING.xs, // Reduced padding
  },
  clearButton: {
    padding: SPACING.sm,
    marginLeft: SPACING.sm,
  },

  // Sort Row
  sortRow: {
    marginTop: SPACING.sm, // Reduced from SPACING.md
  },
  sortHeader: {
    marginBottom: SPACING.sm,
  },
  sortTitle: {
    fontSize: FONT_SIZES.sm,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  sortScrollView: {
    flex: 1,
  },
  sortScrollContent: {
    paddingHorizontal: SPACING.lg,
    gap: SPACING.sm,
  },
  sortOptionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: SPACING.lg,
    gap: SPACING.sm,
    justifyContent: 'center',
  },
  sortOptions: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.lg,
    gap: SPACING.sm,
  },
  sortOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: SPACING.xs,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  sortOptionActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  sortOptionText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  sortOptionTextActive: {
    color: COLORS.surface,
  },

  // Results
  resultsHeader: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm, // Reduced from SPACING.md
    backgroundColor: '#F8FAFC',
  },
  resultsCount: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    fontWeight: '500',
  },

  // Content
  content: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  providerCard: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.md, // Reduced from SPACING.lg
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },

  // Avatar styles for inline cards
  avatarContainer: {
    position: 'relative',
    marginRight: SPACING.md,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: BORDER_RADIUS.xl,
    backgroundColor: '#F3F4F6',
  },
  avatarPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: BORDER_RADIUS.xl,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.success,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: COLORS.surface,
  },

  // Enhanced card styles
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
  },
  providerInfo: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  providerName: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  profession: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  starsContainer: {
    flexDirection: 'row',
    marginRight: SPACING.xs,
    alignItems: 'center',
  },
  ratingText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginRight: SPACING.xs,
  },
  reviewCount: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    marginLeft: SPACING.xs,
    flex: 1,
  },
  statusContainer: {
    alignItems: 'flex-end',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.lg,
  },
  available: {
    backgroundColor: '#10B981' + '20',
  },
  unavailable: {
    backgroundColor: '#EF4444' + '20',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: SPACING.xs,
  },
  availableDot: {
    backgroundColor: '#10B981',
  },
  unavailableDot: {
    backgroundColor: '#EF4444',
  },
  statusText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: 'bold',
  },
  availableText: {
    color: '#10B981',
  },
  unavailableText: {
    color: '#EF4444',
  },
  bioSection: {
    marginBottom: SPACING.md,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  bioText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  languagesSection: {
    marginBottom: SPACING.md,
  },
  sectionLabel: {
    fontSize: FONT_SIZES.xs,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
    letterSpacing: 0.5,
    marginBottom: SPACING.xs,
    textTransform: 'uppercase',
  },
  languagesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  languageTag: {
    backgroundColor: '#3B82F6' + '15',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.sm,
  },
  languageText: {
    fontSize: FONT_SIZES.xs,
    color: '#3B82F6',
    fontWeight: '600',
  },
  pricingSection: {
    marginBottom: SPACING.md,
  },
  pricingRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#F0F9FF',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
  },
  priceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  callIcons: {
    flexDirection: 'row',
    gap: 2,
  },
  priceLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    marginLeft: SPACING.sm,
  },
  freePriceValue: {
    fontSize: FONT_SIZES.sm,
    fontWeight: 'bold',
    color: '#10B981',
    marginLeft: SPACING.xs,
  },
  paidPriceValue: {
    fontSize: FONT_SIZES.sm,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginLeft: SPACING.xs,
  },
  quickActionsSection: {
    marginBottom: SPACING.sm,
  },
  quickActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: SPACING.sm,
  },
  quickActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    flex: 1,
    justifyContent: 'center',
    gap: SPACING.xs,
  },
  chatBtn: {
    backgroundColor: '#2563EB',
  },
  audioBtn: {
    backgroundColor: '#7C3AED',
  },
  videoBtn: {
    backgroundColor: '#DC2626',
  },
  disabledBtn: {
    backgroundColor: '#9CA3AF',
    opacity: 0.6,
  },
  actionBtnText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  disabledText: {
    color: '#9CA3AF',
  },

  // Loading & Empty States
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: SPACING.xxl,
  },
  loadMoreContainer: {
    paddingVertical: SPACING.lg,
    alignItems: 'center',
  },
  loadMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 2,
    borderColor: COLORS.primary,
    gap: SPACING.sm,
  },
  loadMoreText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.primary,
  },
  listFooter: {
    height: SPACING.xl,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xxl,
  },
  emptyIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  emptyStateTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  emptyStateSubtitle: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.xl,
    lineHeight: 22,
  },
  clearSearchButton: {
    marginTop: SPACING.md,
  },
});

export default SearchScreen;
