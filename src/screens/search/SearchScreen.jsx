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
  ScrollView,
  Dimensions,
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
import FilterModal from '../../components/search/FilterModal';
import { fixImageUrl } from '../../services/api';
import api from '../../services/api';
import { useTranslation } from 'react-i18next';
import * as NavigationService from '../../services/navigationService';

const SearchScreen = ({ route, navigation }) => {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { category, quickChat } = route.params || {};

  // Get screen dimensions for responsive design
  const [screenDimensions, setScreenDimensions] = useState(Dimensions.get('window'));

  // Get parent navigation to navigate outside of tabs
  // Try both methods for compatibility
  const parentNavigation = navigation.getParent?.() || navigation.dangerouslyGetParent?.();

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

  // DEBUG: Log auth state changes
  useEffect(() => {
    console.log('🔍 AUTH STATE CHANGED:', {
      isGuest,
      isAuthenticated,
      isUserLoggedIn,
      hasGuest: !!guest,
      hasUser: !!user,
      guestName: guest?.name,
      userName: user?.fullName || user?.name,
    });
  }, [isGuest, isAuthenticated, guest, user, isUserLoggedIn]);

  // Handle screen dimension changes for responsive design
  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      setScreenDimensions(window);
    });

    return () => subscription?.remove();
  }, []);

  // Calculate responsive values
  const isSmallScreen = screenDimensions.width < 375;
  const isMediumScreen = screenDimensions.width >= 375 && screenDimensions.width < 414;
  const isLargeScreen = screenDimensions.width >= 414;

  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('fees'); // Default to fees like web
  const [recommendedFilter, setRecommendedFilter] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [socket, setSocket] = useState(null);
  const [statusUpdateTimeouts, setStatusUpdateTimeouts] = useState(new Map());
  const [blockStatuses, setBlockStatuses] = useState({}); // Track block status for each provider

  // Ref to always have latest pagination without adding it to useCallback deps
  const paginationRef = React.useRef(pagination);
  React.useEffect(() => { paginationRef.current = pagination; }, [pagination]);

  // Call modal state
  const [showCallModal, setShowCallModal] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState(null);
  const [selectedCallType, setSelectedCallType] = useState(null);

  // Filter modal state
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [activeFilters, setActiveFilters] = useState({
    language: '',
    location: '',
    skill: '',
    profession: '',
  });

  // Check block statuses for all providers - with debouncing to prevent repeated calls
  const checkBlockStatuses = useCallback(async () => {
    try {
      const tokens = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
      if (!tokens) return;

      const { accessToken } = JSON.parse(tokens);
      const statuses = {};

      // Batch check block status - limit to 5 concurrent requests to avoid overwhelming the server
      const batchSize = 5;
      for (let i = 0; i < providers.length; i += batchSize) {
        const batch = providers.slice(i, i + batchSize);
        
        await Promise.all(
          batch.map(async (provider) => {
            const providerId = provider._id;
            if (!providerId) return;

            try {
              const response = await fetch(
                `${API_CONFIG.BASE_URL}/users/block/check/${providerId}`,
                {
                  method: 'GET',
                  headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                  },
                },
              );

              const data = await response.json();
              if (data.success && data.data) {
                statuses[providerId] = {
                  isBlocked: data.data.isBlocked,
                  isBlockedByMe: data.data.isBlockedByMe,
                  isBlockedByThem: data.data.isBlockedByThem,
                };
              }
            } catch (error) {
              console.error(`Error checking block status for ${providerId}:`, error);
            }
          }),
        );
      }

      setBlockStatuses(statuses);
    } catch (error) {
      console.error('Error checking block statuses:', error);
    }
  }, [providers]);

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

  // Check block statuses when providers change - debounced to prevent repeated calls
  useEffect(() => {
    if (providers.length > 0 && isUserLoggedIn) {
      const timeoutId = setTimeout(() => {
        checkBlockStatuses();
      }, 300); // Debounce by 300ms
      
      return () => clearTimeout(timeoutId);
    }
  }, [providers, isUserLoggedIn, checkBlockStatuses]);

  // Refresh providers when screen comes into focus (after rating, etc.)
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      console.log('🔄 Search screen focused - refreshing providers');
      fetchProviders();
    });

    return unsubscribe;
  }, [navigation, fetchProviders]);

  // Fetch providers when category or quickChat changes - but not on initial mount
  const isInitialMount = React.useRef(true);
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    
    if (category || quickChat) {
      fetchProviders();
    }
  }, [category, quickChat, fetchProviders]);

  // Debounced search like web version
  useEffect(() => {
    const searchTimeout = setTimeout(() => {
      fetchProviders();
    }, 500); // Debounce search

    return () => clearTimeout(searchTimeout);
  }, [searchQuery, sortBy, activeFilters, recommendedFilter, fetchProviders]);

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

  // Fetch providers from API - memoized to prevent duplicate calls
  const fetchProviders = useCallback(
    async (loadMore = false) => {
      try {
        const searchFilters = {
          page: loadMore ? (paginationRef.current?.page || 1) + 1 : 1,
          limit: 10, // Show 10 providers per page
        };

        // Add search query
        if (searchQuery.trim()) {
          searchFilters.q = searchQuery.trim();
        }

        // Add active filters
        if (activeFilters.language) {
          searchFilters.language = activeFilters.language;
        }
        if (activeFilters.location) {
          searchFilters.city = activeFilters.location;
        }
        if (activeFilters.skill) {
          searchFilters.skill = activeFilters.skill;
        }
        if (activeFilters.profession) {
          searchFilters.profession = activeFilters.profession;
        }

        // Add recommended filter
        if (recommendedFilter) {
          searchFilters.recommended = true;
        }

        await dispatch(searchProviders(searchFilters));
      } catch (error) {
        console.error('Error searching providers:', error);
        Alert.alert(t('common.error'), t('errors.searchFailed'));
      }
    },
    [dispatch, searchQuery, activeFilters, recommendedFilter],
  );

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchProviders();
    setRefreshing(false);
  }, [fetchProviders]);

  const handleConsultationPress = useCallback(
    async (provider, mode) => {
      // DEBUG: Log auth state
      console.log('=== CONSULTATION PRESS DEBUG ===');
      console.log('Mode:', mode);
      console.log('Provider:', provider.fullName || provider.name);
      console.log('isGuest:', isGuest);
      console.log('isAuthenticated:', isAuthenticated);
      console.log('isUserLoggedIn:', isUserLoggedIn);
      console.log('guest object:', guest ? 'Present' : 'Null');
      console.log('user object:', user ? 'Present' : 'Null');
      console.log('================================');
      
      // Check if user is logged in (either regular user or guest)
      if (!isUserLoggedIn) {
        console.log('❌ User not logged in - showing login alert');
        Alert.alert(
          t('auth.loginRequired'),
          t('auth.loginRequiredMessage'),
          [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('auth.login'), onPress: () => navigation.navigate('Auth') },
          ],
        );
        return;
      }
      
      console.log('✅ User is logged in, proceeding...');

      // Handle different consultation types like web version
      if (mode === 'chat') {
        // Chat: Navigate directly to chat without availability check (like web version)
        // Chat should work even when provider is offline - messages will be delivered when they come online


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
            t('provider.providerUnavailable'),
            `${provider.fullName || provider.name} ${t('provider.currentlyUnavailable', { status: provider.consultationStatus })}`,
          );
          return;
        }

        // Get provider rate for the selected mode (like web app)
        const providerRate =
          provider.rates?.perMinute?.audioVideo ??
          provider.rates?.perMinute?.[mode] ??
          provider.rates?.[mode] ??
          0;

       

        // Check wallet balance for paid calls (like web app)
        if (providerRate > 0) {
          try {
            let userWallet = 0;
            
            // Get wallet balance based on user type
            if (isGuest) {
              const guestWalletResponse = await api.get('/guest-wallet/balance');
              userWallet = guestWalletResponse.data?.data?.balance || 0;
              console.log('💰 Guest wallet balance:', userWallet);
            } else {
              const walletResponse = await api.get('/wallet/balance');
              userWallet = walletResponse.data?.data?.walletBalance || 0;
              console.log('💰 User wallet balance:', userWallet);
            }

            // Check first-time status for potential free trial
            let isFirstTime = false;
            try {
              const freeTrialResponse = await api.get(`/free-trial/check-eligibility`);
              isFirstTime = freeTrialResponse.data?.data?.isEligibleForFreeTrial || false;
              console.log('🎁 Free trial eligible:', isFirstTime);
            } catch (error) {
              console.log('Could not check free trial eligibility');
            }

            // If not first time and insufficient funds, navigate to wallet
            if (!isFirstTime && userWallet < providerRate) {
              console.log('⚠️ Insufficient balance - showing alert');
              console.log('💰 Current balance:', userWallet);
              console.log('💰 Required amount:', providerRate);
              console.log('👤 Is guest:', isGuest);
              
              Alert.alert(
                'Insufficient Balance',
                `You need at least ₹${providerRate} to start this consultation. Your current balance is ₹${userWallet}. Please add money to your wallet.`,
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Add Money',
                    onPress: () => {
                      console.log('💰 Add Money button pressed');
                      console.log('🔍 Navigation state:', {
                        hasNavigation: !!navigation,
                        hasParentNavigation: !!parentNavigation,
                        isGuest,
                        targetScreen: isGuest ? 'GuestWallet' : 'Wallet'
                      });
                      
                      const targetScreen = isGuest ? 'GuestWallet' : 'Wallet';
                      
                      try {
                        // Try direct navigation first (works if screen is in same stack)
                        console.log(`🎯 Attempting direct navigation to ${targetScreen}`);
                        navigation.navigate(targetScreen);
                        console.log('✅ Direct navigation succeeded');
                      } catch (directError) {
                        console.log('⚠️ Direct navigation failed:', directError.message);
                        
                        try {
                          // Try parent navigation (works if screen is in parent stack)
                          if (parentNavigation) {
                            console.log(`🎯 Attempting parent navigation to ${targetScreen}`);
                            parentNavigation.navigate(targetScreen);
                            console.log('✅ Parent navigation succeeded');
                          } else {
                            throw new Error('No parent navigation available');
                          }
                        } catch (parentError) {
                          console.log('⚠️ Parent navigation failed:', parentError.message);
                          
                          try {
                            // Try navigation service as last resort
                            console.log(`🎯 Attempting navigation service to ${targetScreen}`);
                            NavigationService.navigate(targetScreen);
                            console.log('✅ Navigation service succeeded');
                          } catch (serviceError) {
                            console.error('❌ All navigation methods failed:', serviceError.message);
                            Alert.alert(
                              'Navigation Error',
                              'Could not navigate to wallet. Please go to Profile tab and select Wallet from there.',
                              [{ text: 'OK' }]
                            );
                          }
                        }
                      }
                    },
                  },
                ],
              );
              return;
            }
            
            console.log('✅ Wallet balance sufficient or free trial eligible');
          } catch (error) {
            console.error('❌ Error checking wallet balance:', error);
            Alert.alert(
              'Error',
              'Could not check wallet balance. Please try again.',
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
    [isUserLoggedIn, navigation, parentNavigation, currentUser, isGuest],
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
      
      // Get block status for this provider
      const providerId = provider._id;
      const blockStatus = blockStatuses[providerId] || {};
      const isBlocked = blockStatus.isBlocked || false;
      const isBlockedByMe = blockStatus.isBlockedByMe || false;
      const isBlockedByThem = blockStatus.isBlockedByThem || false;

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
          activeOpacity={0.7}
        >
          {/* Card Header with Avatar and Main Info */}
          <View style={styles.cardHeader}>
            {/* Avatar Section */}
            <View style={styles.avatarSection}>
              <View style={styles.avatarContainer}>
                {(() => {
                  const validImageUrl = getValidImageUrl(provider.profilePhoto);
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
                
                {/* Status Indicator */}
                {!isBlocked && (
                  <View
                    style={[
                      styles.statusIndicator,
                      isAvailable ? styles.statusAvailable : styles.statusOffline,
                    ]}
                  />
                )}
              </View>
              
              {/* Badges Below Avatar */}
              <View style={styles.badgesContainer}>
                {provider.isVerified && (
                  <View style={styles.verifiedBadge}>
                    <VectorIcon name="checkmark-circle" size={16} color="#10B981" />
                  </View>
                )}
              </View>
            </View>

            {/* Info Section */}
            <View style={styles.infoSection}>
              {/* Name */}
              <View style={styles.nameContainer}>
                <Text style={styles.providerName} numberOfLines={1}>
                  {provider.fullName || provider.name}
                </Text>
                {/* Only show status chip for blocked or busy */}
                {isBlocked ? (
                  <View style={styles.statusChip}>
                    <Text style={styles.statusChipTextBlocked}>Blocked</Text>
                  </View>
                ) : !isAvailable ? (
                  <View style={[styles.statusChip, styles.statusChipBusy]}>
                    <Text style={[styles.statusChipText, styles.statusChipTextBusy]}>
                      Busy
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Profession */}
              {provider.profession && (
                <View style={styles.professionContainer}>
                  <VectorIcon name="briefcase" size={14} color="#6B7280" />
                  <Text style={styles.profession} numberOfLines={1}>
                    {provider.profession}
                  </Text>
                </View>
              )}

              {/* Recommended Badge */}
              {provider.isRecommended && (
                <View style={styles.inlineRecommendedBadge}>
                  <Text style={styles.inlineRecommendedText}>⭐ Recommended</Text>
                </View>
              )}

              {/* Location */}
              {(provider.place || provider.location) && (
                <View style={styles.infoRow}>
                  <VectorIcon name="location" size={14} color="#6B7280" />
                  <Text style={styles.infoText} numberOfLines={1}>
                    {provider.place
                      ? `${provider.place.city || ''}, ${provider.place.state || ''}`
                          .trim()
                          .replace(/^,|,$/, '') || 'India'
                      : provider.location || 'India'}
                  </Text>
                </View>
              )}

              {/* Languages */}
              {provider.languagesKnown && provider.languagesKnown.length > 0 && (
                <View style={styles.infoRow}>
                  <VectorIcon name="language" size={14} color="#6B7280" />
                  <Text style={styles.infoText} numberOfLines={1}>
                    {provider.languagesKnown.slice(0, 3).join(', ')}
                    {provider.languagesKnown.length > 3 && ` +${provider.languagesKnown.length - 3} more`}
                  </Text>
                </View>
              )}

              {/* Rating */}
              <View style={styles.ratingContainer}>
                <View style={styles.starsContainer}>
                  {[...Array(5)].map((_, index) => (
                    <VectorIcon
                      key={index}
                      name="star"
                      size={14}
                      color={index < Math.floor(getRatingValue()) ? '#FCD34D' : '#E5E7EB'}
                      filled={index < Math.floor(getRatingValue())}
                    />
                  ))}
                </View>
                <Text style={styles.ratingValue}>{getRatingValue().toFixed(1)}</Text>
                <Text style={styles.reviewCount}>({getReviewCount()})</Text>
              </View>
            </View>
          </View>

          {/* Bio Section - Without Label */}
          {provider.bio && (
            <View style={styles.bioSection}>
              <Text style={styles.bioText} numberOfLines={3}>
                {provider.bio}
              </Text>
            </View>
          )}

          {/* Pricing & Actions Combined */}
          <View style={styles.bottomSection}>
            {/* Pricing Info */}
            <View style={styles.pricingInfo}>
              <View style={styles.priceTag}>
                <VectorIcon name="chatbubble" size={12} color="#10B981" />
                <Text style={styles.priceText}>{t('search.free')}</Text>
              </View>
              {(provider.consultationModes?.audio ||
                provider.consultationModes?.video) && (
                <View style={styles.priceTag}>
                  <VectorIcon name="call" size={12} color={COLORS.primary} />
                  <Text style={styles.priceText}>
                    ₹
                    {provider.rates?.perMinute?.audioVideo ??
                      provider.rates?.perMinute?.audio ??
                      provider.rates?.audio ??
                      provider.rates?.video ??
                      50}
                    /{t('search.perMinute')}
                  </Text>
                </View>
              )}
            </View>

            {/* Quick Actions */}
            {isBlocked ? (
              <View style={styles.blockedBanner}>
                <VectorIcon name="ban" size={14} color="#FF6B6B" />
                <Text style={styles.blockedText}>
                  {isBlockedByMe
                    ? t('search.blockedByYou')
                    : t('search.blockedByThem')}
                </Text>
              </View>
            ) : (
              <View style={styles.quickActionsRow}>
                {provider.consultationModes?.chat && (
                  <TouchableOpacity
                    style={[styles.quickActionBtn, styles.chatBtn]}
                    onPress={() => handleConsultationPress(provider, 'chat')}
                  >
                    <VectorIcon name="chatbubble" size={14} color="#FFFFFF" />
                    <Text style={styles.actionBtnText}>{t('search.chat')}</Text>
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
                    <VectorIcon name="mic" size={14} color="#FFFFFF" />
                    <Text
                      style={[
                        styles.actionBtnText,
                        !isAvailable && styles.disabledText,
                      ]}
                    >
                      {t('search.audio')}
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
                    <VectorIcon name="videocam" size={14} color="#FFFFFF" />
                    <Text
                      style={[
                        styles.actionBtnText,
                        !isAvailable && styles.disabledText,
                      ]}
                    >
                      {t('search.video')}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        </TouchableOpacity>
      );
    },
    [handleConsultationPress, blockStatuses, t],
  );

  const handleClearSearch = () => {
    setSearchQuery('');
    fetchProviders();
  };

  const handleApplyFilters = (filters) => {
    setActiveFilters(filters);
  };

  const handleClearFilters = () => {
    setActiveFilters({
      language: '',
      location: '',
      skill: '',
      profession: '',
    });
  };

  const hasActiveFilters = Object.values(activeFilters).some(value => value.trim() !== '');

  const renderHeader = () => (
    <View style={[
      styles.header,
      isSmallScreen && styles.headerSmall,
      isMediumScreen && styles.headerMedium,
    ]}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Search')}
      >
        <VectorIcon name="arrow-back" size={24} color={COLORS.textPrimary} />
      </TouchableOpacity>

      <Text style={[
        styles.headerTitle,
        isSmallScreen && styles.headerTitleSmall,
      ]} numberOfLines={1}>
        {t('search.searchProviders')}
      </Text>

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
    <View style={[
      styles.searchSection,
      isSmallScreen && styles.searchSectionSmall,
    ]}>
      {/* Search Bar with integrated Filter Button */}
      <View style={[
        styles.searchContainer,
        isSmallScreen && styles.searchContainerSmall,
      ]}>
        <View style={styles.searchBar}>
          <VectorIcon
            name="search"
            size={20}
            color={COLORS.primary}
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            placeholder={t('search.search')}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            placeholderTextColor={COLORS.textSecondary}
          />
          
          {/* Clear Button */}
          {searchQuery.length > 0 && (
            <TouchableOpacity
              style={styles.clearButton}
              onPress={() => setSearchQuery('')}
            >
              <VectorIcon name="close" size={18} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}
          
          {/* Divider */}
          <View style={styles.searchDivider} />
          
          {/* Filter Button inside search box */}
          <TouchableOpacity
            style={styles.filterButtonInside}
            onPress={() => setShowFilterModal(true)}
            activeOpacity={0.7}
          >
            <VectorIcon 
              name="filter-cog-outline" 
              size={22} 
              color={hasActiveFilters ? COLORS.primary : COLORS.textSecondary} 
            />
            {hasActiveFilters && <View style={styles.filterIndicatorInside} />}
          </TouchableOpacity>
        </View>
      </View>

      {/* Sort Options - Clean Horizontal Tabs */}
      <View style={styles.sortRow}>
        <Text style={[
          styles.sortLabel,
          isSmallScreen && styles.sortLabelSmall,
        ]}>
          {t('search.sortBy')}
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sortScrollContent}
        >
          {[
            { value: 'fees', label: t('search.feesLowToHigh'), icon: 'trending-down' },
            { value: 'rating', label: t('search.rating'), icon: 'star' },
            { value: 'name', label: t('common.name'), icon: 'person' },
            { value: 'language', label: t('profile.languages'), icon: 'language' },
            { value: 'place', label: t('search.location'), icon: 'location' },
          ].map((option, index) => (
            <TouchableOpacity
              key={option.value}
              onPress={() => setSortBy(option.value)}
              style={[
                styles.sortTab,
                sortBy === option.value && styles.sortTabActive,
                index === 0 && styles.sortTabFirst,
                isSmallScreen && styles.sortTabSmall,
              ]}
              activeOpacity={0.7}
            >
              <VectorIcon
                name={option.icon}
                size={isSmallScreen ? 14 : 16}
                color={sortBy === option.value ? COLORS.primary : COLORS.textSecondary}
              />
              <Text
                style={[
                  styles.sortTabText,
                  sortBy === option.value && styles.sortTabTextActive,
                  isSmallScreen && styles.sortTabTextSmall,
                ]}
              >
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
          {/* Recommended Filter Tab */}
          <TouchableOpacity
            onPress={() => setRecommendedFilter(r => !r)}
            style={[
              styles.sortTab,
              recommendedFilter && styles.sortTabRecommended,
              isSmallScreen && styles.sortTabSmall,
            ]}
            activeOpacity={0.7}
          >
            <VectorIcon
              name="star"
              size={isSmallScreen ? 14 : 16}
              color={recommendedFilter ? '#D97706' : COLORS.textSecondary}
              filled={recommendedFilter}
            />
            <Text
              style={[
                styles.sortTabText,
                recommendedFilter && styles.sortTabTextRecommended,
                isSmallScreen && styles.sortTabTextSmall,
              ]}
            >
              Recommended
            </Text>
          </TouchableOpacity>
        </ScrollView>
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
    <View style={[
      styles.resultsHeader,
      isSmallScreen && styles.resultsHeaderSmall,
    ]}>
      <Text style={[
        styles.resultsCount,
        isSmallScreen && styles.resultsCountSmall,
      ]}>
        {loading
          ? t('search.searching')
          : t('search.showingResults', { count: sortedProviders.length, total: pagination?.total || 0 })}
      </Text>
    </View>
  );

  const renderProvidersList = () => {
    if (loading && (sortedProviders?.length || 0) === 0) {
      return (
        <View style={styles.loadingContainer}>
          <LoadingSpinner text={t('search.loadingAdvisors')} />
        </View>
      );
    }

    if ((sortedProviders?.length || 0) === 0) {
      return (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}>
            <VectorIcon name="search" size={48} color={COLORS.textSecondary} />
          </View>
          <Text style={styles.emptyStateTitle}>{t('search.noAdvisorsFound')}</Text>
          <Text style={styles.emptyStateSubtitle}>
            {t('search.adjustSearchTerms')}
          </Text>
          <Button
            title={t('search.clearSearch')}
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
        contentContainerStyle={styles.listContainer}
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
                <LoadingSpinner text={t('search.loadingMore')} />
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
                  <Text style={styles.loadMoreText}>{t('search.loadMoreAdvisors')}</Text>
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

      {/* Filter Modal */}
      <FilterModal
        visible={showFilterModal}
        onClose={() => setShowFilterModal(false)}
        onApplyFilters={handleApplyFilters}
        initialFilters={activeFilters}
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
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surface,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    minHeight: 56,
  },
  headerSmall: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    minHeight: 48,
  },
  headerMedium: {
    paddingVertical: SPACING.xs + 2,
    minHeight: 52,
  },
  backButton: {
    padding: SPACING.sm,
    marginRight: SPACING.xs,
  },
  headerTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    flex: 1,
  },
  headerTitleSmall: {
    fontSize: FONT_SIZES.lg,
  },
  statusToggle: {
    marginLeft: SPACING.sm,
  },

  // Search Section
  searchSection: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  searchSectionSmall: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xs,
  },
  searchContainer: {
    marginBottom: SPACING.md,
  },
  searchContainerSmall: {
    marginBottom: SPACING.sm,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.xl,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    minHeight: 52,
  },
  searchIcon: {
    marginRight: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    paddingVertical: SPACING.sm,
  },
  clearButton: {
    padding: SPACING.xs,
    marginLeft: SPACING.xs,
  },
  searchDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#E5E7EB',
    marginHorizontal: SPACING.sm,
  },
  filterButtonInside: {
    padding: SPACING.sm,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterIndicatorInside: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },

  // Sort Row - Clean Horizontal Tabs
  sortRow: {
    marginBottom: SPACING.xs,
  },
  sortLabel: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
    paddingLeft: SPACING.xs,
  },
  sortLabelSmall: {
    fontSize: FONT_SIZES.xs - 1,
    marginBottom: 4,
  },
  sortScrollContent: {
    paddingRight: SPACING.md,
    gap: 6,
  },
  sortTab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    gap: 4,
    marginRight: 6,
    minHeight: 32,
  },
  sortTabSmall: {
    paddingHorizontal: SPACING.xs,
    paddingVertical: 4,
    gap: 3,
    minHeight: 28,
  },
  sortTabFirst: {
    marginLeft: 0,
  },
  sortTabActive: {
    backgroundColor: COLORS.primary + '10',
    borderColor: COLORS.primary,
    borderWidth: 2,
  },
  sortTabRecommended: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FCD34D',
    borderWidth: 2,
  },
  sortTabTextRecommended: {
    color: '#D97706',
    fontWeight: '700',
  },
  sortTabText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  sortTabTextSmall: {
    fontSize: FONT_SIZES.xs - 1,
  },
  sortTabTextActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },

  // Results
  resultsHeader: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xs,
    backgroundColor: '#F8FAFC',
  },
  resultsHeaderSmall: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
  },
  resultsCount: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    fontWeight: '500',
  },
  resultsCountSmall: {
    fontSize: FONT_SIZES.xs,
  },

  // Content
  content: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  providerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.md,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },

  // Card Header
  cardHeader: {
    flexDirection: 'row',
    padding: SPACING.md,
    paddingBottom: SPACING.sm,
  },

  // Avatar Section
  avatarSection: {
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  avatarContainer: {
    position: 'relative',
    width: 90,
    height: 90,
  },
  avatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#F9FAFB',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  avatarPlaceholder: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#E0E7FF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  avatarText: {
    fontSize: 36,
    fontWeight: '700',
    color: '#6366F1',
  },
  statusIndicator: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  statusAvailable: {
    backgroundColor: '#10B981',
  },
  statusOffline: {
    backgroundColor: '#9CA3AF',
  },
  badgesContainer: {
    marginTop: 6,
    alignItems: 'center',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  // Info Section
  infoSection: {
    flex: 1,
    justifyContent: 'flex-start',
  },
  nameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  providerName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    flex: 1,
  },
  statusChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusChipAvailable: {
    backgroundColor: '#D1FAE5',
  },
  statusChipBusy: {
    backgroundColor: '#FEE2E2',
  },
  statusChipText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statusChipTextAvailable: {
    color: '#065F46',
  },
  statusChipTextBusy: {
    color: '#991B1B',
  },
  statusChipTextBlocked: {
    color: '#991B1B',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  professionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  profession: {
    fontSize: 15,
    fontWeight: '600',
    color: '#4B5563',
    flex: 1,
  },
  inlineRecommendedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  inlineRecommendedText: {
    fontSize: 11,
    color: '#92400E',
    fontWeight: '700',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 6,
  },
  infoText: {
    fontSize: 13,
    color: '#6B7280',
    flex: 1,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 6,
  },
  starsContainer: {
    flexDirection: 'row',
    gap: 2,
  },
  ratingValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  reviewCount: {
    fontSize: 12,
    color: '#9CA3AF',
  },

  // Bio Section
  bioSection: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.sm,
    backgroundColor: '#F9FAFB',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  bioText: {
    fontSize: 13,
    color: '#4B5563',
    lineHeight: 19,
  },

  // Status Badge Colors (kept for compatibility)
  available: {
    backgroundColor: '#10B981',
  },
  unavailable: {
    backgroundColor: '#EF4444',
  },
  blocked: {
    backgroundColor: '#FF6B6B',
  },

  // Bottom Section
  bottomSection: {
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: SPACING.sm,
  },
  pricingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
    gap: SPACING.sm,
  },
  priceTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.sm,
    gap: 4,
  },
  priceText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },

  // Quick Actions
  quickActionsRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  quickActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.xs,
    paddingHorizontal: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
    flex: 1,
    gap: 4,
    minHeight: 34,
  },
  chatBtn: {
    backgroundColor: '#10B981',
  },
  audioBtn: {
    backgroundColor: '#7C3AED',
  },
  videoBtn: {
    backgroundColor: '#DC2626',
  },
  disabledBtn: {
    backgroundColor: '#9CA3AF',
    opacity: 0.5,
  },
  actionBtnText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  disabledText: {
    color: '#D1D5DB',
  },

  // Blocked Banner
  blockedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.sm,
    backgroundColor: '#FEE2E2',
    borderRadius: BORDER_RADIUS.md,
    gap: SPACING.xs,
  },
  blockedText: {
    fontSize: FONT_SIZES.xs,
    color: '#DC2626',
    fontWeight: '600',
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
  listContainer: {
    paddingBottom: 80, // Add padding to prevent overlap with tab bar
  },
});

export default SearchScreen;
