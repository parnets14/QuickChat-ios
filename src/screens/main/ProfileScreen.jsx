import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
  Alert,
  Animated,
  Dimensions,
  PanResponder,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigation } from '@react-navigation/native';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import {
  selectUser,
  selectGuest,
  selectTokens,
  selectIsGuest,
} from '../../store/slices/authSlice';
import { logout } from '../../store/actions/authActions';
import VectorIcon from '../../components/common/VectorIcon';
import StatusToggle from '../../components/common/StatusToggle';
import VerificationStatus from '../../components/common/VerificationStatus';
import { API_CONFIG } from '../../config/constants';
import { fixImageUrl, apiService } from '../../services/api';
import { useTranslation } from 'react-i18next';
import { applyStatusBarConfig } from '../../utils/statusBar';
import LottieView from 'lottie-react-native';

const { width, height } = Dimensions.get('window');

const ProfileScreen = () => {
  const { t } = useTranslation();
  const navigation = useNavigation();

  // ── Draggable bot FAB ──────────────────────────────────────────────────────
  const botPos = useRef(new Animated.ValueXY({ x: width - 92, y: height - 200 })).current;
  const botLastPos = useRef({ x: width - 92, y: height - 200 });
  const dragState = useRef({ isDragging: false, startTime: 0, startX: 0, startY: 0 });
  const navigationRef = useRef(null);

  useEffect(() => {
    navigationRef.current = navigation;
  }, [navigation]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gs) => {
        // Only claim move if clearly dragging (not a tap)
        return Math.abs(gs.dx) > 5 || Math.abs(gs.dy) > 5;
      },

      onPanResponderGrant: (e) => {
        dragState.current = {
          isDragging: false,
          startTime: Date.now(),
          startX: e.nativeEvent.pageX,
          startY: e.nativeEvent.pageY,
        };
        botPos.setOffset({ x: botLastPos.current.x, y: botLastPos.current.y });
        botPos.setValue({ x: 0, y: 0 });
      },

      onPanResponderMove: (e, gs) => {
        const dist = Math.sqrt(gs.dx * gs.dx + gs.dy * gs.dy);
        if (dist > 12) {
          dragState.current.isDragging = true;
        }
        if (dragState.current.isDragging) {
          botPos.x.setValue(gs.dx);
          botPos.y.setValue(gs.dy);
        }
      },

      onPanResponderRelease: (_, gs) => {
        const elapsed = Date.now() - dragState.current.startTime;
        const dist = Math.sqrt(gs.dx * gs.dx + gs.dy * gs.dy);
        const isTap = !dragState.current.isDragging && dist < 12 && elapsed < 500;

        if (isTap) {
          botPos.flattenOffset();
          botPos.setValue({ x: botLastPos.current.x, y: botLastPos.current.y });
          navigationRef.current?.navigate('SupportChat');
          return;
        }

        botPos.flattenOffset();

        if (dragState.current.isDragging) {
          const newX = Math.max(0, Math.min(width - 85, botLastPos.current.x + gs.dx));
          const newY = Math.max(60, Math.min(height - 180, botLastPos.current.y + gs.dy));
          botLastPos.current = { x: newX, y: newY };
          Animated.spring(botPos, {
            toValue: { x: newX, y: newY },
            useNativeDriver: false,
            tension: 60,
            friction: 8,
          }).start();
        } else {
          botPos.setValue({ x: botLastPos.current.x, y: botLastPos.current.y });
        }
      },

      onPanResponderTerminate: () => {
        botPos.flattenOffset();
        botPos.setValue({ x: botLastPos.current.x, y: botLastPos.current.y });
      },
    }),
  ).current;
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const guest = useSelector(selectGuest);
  const tokens = useSelector(selectTokens);
  const isGuest = useSelector(selectIsGuest);

  // Use guest data for guest users, user data for regular users
  const currentUser = isGuest ? guest : user;

  // DEBUG: Log user data to see what's actually in the Redux state
  console.log('🔍 PROFILE SCREEN DEBUG - User Data:', {
    user,
    guest,
    isGuest,
    currentUser,
    currentUserName: currentUser?.name,
    currentUserFullName: currentUser?.fullName,
  });

  const [refreshing, setRefreshing] = useState(false);
  const [dashboardData, setDashboardData] = useState(null);
  const [activeRole, setActiveRole] = useState('both'); // 'provider', 'user', 'both'
  const [loading, setLoading] = useState(true);
  const [verificationData, setVerificationData] = useState(null);
  const [verificationLoading, setVerificationLoading] = useState(false);

  // Loading animation values
  const loadingAnim1 = React.useRef(new Animated.Value(0)).current;
  const loadingAnim2 = React.useRef(new Animated.Value(0)).current;
  const loadingAnim3 = React.useRef(new Animated.Value(0)).current;

  // Profile data state
  const [profileData, setProfileData] = useState({
    fullName: '',
    profession: '',
    bio: '',
    skills: [],
    languagesKnown: [],
    profilePhoto: null,
    isProfileVisible: true,
    consultationModes: {
      chat: true,
      audio: false,
      video: false,
    },
  });

  // Get the access token
  const getAccessToken = () => {
    return tokens?.accessToken || null;
  };

  // Always call all hooks first, before any conditional logic
  useEffect(() => {
    console.log('🚀🚀🚀 PROFILE SCREEN LOADED - NEW VERSION 🚀🚀🚀');

    // Apply status bar configuration
    applyStatusBarConfig('primary');

    // Start loading animations
    const animateLoading = () => {
      Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(loadingAnim1, {
              toValue: 1,
              duration: 400,
              useNativeDriver: true,
            }),
            Animated.timing(loadingAnim2, {
              toValue: 1,
              duration: 400,
              delay: 150,
              useNativeDriver: true,
            }),
            Animated.timing(loadingAnim3, {
              toValue: 1,
              duration: 400,
              delay: 300,
              useNativeDriver: true,
            }),
          ]),
          Animated.parallel([
            Animated.timing(loadingAnim1, {
              toValue: 0,
              duration: 400,
              useNativeDriver: true,
            }),
            Animated.timing(loadingAnim2, {
              toValue: 0,
              duration: 400,
              delay: 150,
              useNativeDriver: true,
            }),
            Animated.timing(loadingAnim3, {
              toValue: 0,
              duration: 400,
              delay: 300,
              useNativeDriver: true,
            }),
          ]),
        ])
      ).start();
    };

    animateLoading();

    // Load fresh user data and dashboard data
    if (!isGuest) {
      loadFreshUserData();
      loadDashboardData();
      loadVerificationStatus();
    } else {
      // For guest users, use Redux data
      if (currentUser) {
        setProfileData(prev => ({
          ...prev,
          fullName: currentUser.fullName || currentUser.name || '',
          profession: currentUser.profession || '',
          bio: currentUser.bio || '',
          skills: currentUser.skills || [],
          languagesKnown: currentUser.languagesKnown || [],
          profilePhoto: currentUser.profilePhoto || null,
          isProfileVisible: currentUser.isProfileVisible !== false,
          consultationModes:
            currentUser.consultationModes || prev.consultationModes,
        }));
      }
      setLoading(false);
    }
  }, [isGuest]);

  const loadDashboardData = async () => {
    try {
      const accessToken = getAccessToken();
      if (!accessToken) {
        console.log('❌ No access token available');
        setLoading(false);
        return;
      }

      console.log(
        '📊 Loading dashboard data from:',
        `${API_CONFIG.BASE_URL}/users/dashboard`,
      );

      const response = await fetch(`${API_CONFIG.BASE_URL}/users/dashboard`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();
      console.log('📊 Dashboard API Response:', result);

      if (result.success) {
        console.log('✅ Dashboard data loaded:', result.data);
        setDashboardData(result.data);
      } else {
        console.log('⚠️ Dashboard API returned success: false');
        // Set empty fallback data (all zeros)
        setDashboardData({
          stats: {
            totalConsultations: 0,
            providerConsultationCount: 0,
            clientConsultationCount: 0,
            activeConsultations: 0,
            totalEarnings: 0,
            walletBalance: 0,
            totalSpent: 0,
            notifications: 0,
            profileViews: 0,
          },
          ratingSummary: {
            average: 0,
            count: 0,
          },
          performanceMetrics: {
            consultationRate: 0,
            clientSatisfaction: 0,
            responseTime: 0,
            profileCompletion: 0,
          },
          providerConsultations: [],
          clientConsultations: [],
          userActivity: [],
          recentTransactions: [],
        });
      }
    } catch (error) {
      console.error('❌ Error loading dashboard data:', error);
      // Set empty fallback data on network error (all zeros)
      setDashboardData({
        stats: {
          totalConsultations: 0,
          providerConsultationCount: 0,
          clientConsultationCount: 0,
          activeConsultations: 0,
          totalEarnings: 0,
          walletBalance: 0,
          totalSpent: 0,
          notifications: 0,
          profileViews: 0,
        },
        ratingSummary: {
          average: 0,
          count: 0,
        },
        performanceMetrics: {
          consultationRate: 0,
          clientSatisfaction: 0,
          responseTime: 0,
          profileCompletion: 0,
        },
        providerConsultations: [],
        clientConsultations: [],
        userActivity: [],
        recentTransactions: [],
      });
    } finally {
      setLoading(false);
    }
  };

  const loadFreshUserData = async () => {
    try {
      const accessToken = getAccessToken();
      if (!accessToken) {
        console.log('❌ No access token available for fresh user data');
        // Fallback to Redux data
        if (user) {
          setProfileData(prev => ({
            ...prev,
            fullName: user.fullName || '',
            profession: user.profession || '',
            bio: user.bio || '',
            skills: user.skills || [],
            languagesKnown: user.languagesKnown || [],
            profilePhoto: user.profilePhoto || null,
            isProfileVisible: user.isProfileVisible !== false,
            consultationModes: user.consultationModes || prev.consultationModes,
          }));
        }
        return;
      }

      console.log('🔄 Loading fresh user data from server...');

      const response = await fetch(`${API_CONFIG.BASE_URL}/auth/me`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();
      console.log('👤 Fresh user data response:', result);

      if (result.success && result.data) {
        const freshUser = result.data;
        console.log('✅ Fresh user data loaded:', {
          fullName: freshUser.fullName,
          profilePhoto: freshUser.profilePhoto,
          isServiceProvider: freshUser.isServiceProvider,
        });

        console.log('🔍 FRESH PROFILE PHOTO DEBUG:', {
          'freshUser.profilePhoto': freshUser.profilePhoto,
          'typeof freshUser.profilePhoto': typeof freshUser.profilePhoto,
          'starts with http': freshUser.profilePhoto?.startsWith('http'),
          'starts with file': freshUser.profilePhoto?.startsWith('file'),
        });

        setProfileData(prev => ({
          ...prev,
          fullName: freshUser.fullName || '',
          profession: freshUser.profession || '',
          bio: freshUser.bio || '',
          skills: freshUser.skills || [],
          languagesKnown: freshUser.languagesKnown || [],
          profilePhoto: freshUser.profilePhoto || null,
          isProfileVisible: freshUser.isProfileVisible !== false,
          consultationModes:
            freshUser.consultationModes || prev.consultationModes,
        }));
      } else {
        console.log('⚠️ Fresh user data API failed, using Redux data');
        // Fallback to Redux data
        if (user) {
          setProfileData(prev => ({
            ...prev,
            fullName: user.fullName || '',
            profession: user.profession || '',
            bio: user.bio || '',
            skills: user.skills || [],
            languagesKnown: user.languagesKnown || [],
            profilePhoto: user.profilePhoto || null,
            isProfileVisible: user.isProfileVisible !== false,
            consultationModes: user.consultationModes || prev.consultationModes,
          }));
        }
      }
    } catch (error) {
      console.error('❌ Error loading fresh user data:', error);
      // Fallback to Redux data
      if (user) {
        console.log('🔄 Using Redux fallback data');
        setProfileData(prev => ({
          ...prev,
          fullName: user.fullName || '',
          profession: user.profession || '',
          bio: user.bio || '',
          skills: user.skills || [],
          languagesKnown: user.languagesKnown || [],
          profilePhoto: user.profilePhoto || null,
          isProfileVisible: user.isProfileVisible !== false,
          consultationModes: user.consultationModes || prev.consultationModes,
        }));
      }
    }
  };

  const loadVerificationStatus = async () => {
    // Only load verification status for service providers
    if (!user?.isServiceProvider || isGuest) {
      return;
    }

    try {
      setVerificationLoading(true);
      console.log('🔍 Loading verification status...');

      const response = await apiService.getVerificationStatus();

      if (response.data.success) {
        console.log('✅ Verification status loaded:', response.data.data);
        setVerificationData(response.data.data);
      } else {
        console.log('⚠️ Verification status API returned success: false');
      }
    } catch (error) {
      console.error('❌ Error loading verification status:', error);
      // Set default pending status if API fails
      setVerificationData({
        status: 'pending',
        notes: '',
        verifiedAt: null,
        verifiedBy: null,
        isVerified: false,
        canAccessFeatures: false,
      });
    } finally {
      setVerificationLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    if (!isGuest) {
      await Promise.all([
        loadFreshUserData(),
        loadDashboardData(),
        loadVerificationStatus(),
      ]);
    }
    setRefreshing(false);
  };

  const formatCurrency = amount => {
    return `₹${(amount || 0).toLocaleString()}`;
  };

  const handleLogout = () => {
    Alert.alert(t('auth.logout'), t('settings.logoutConfirm'), [
      {
        text: t('common.cancel'),
        style: 'cancel',
      },
      {
        text: t('auth.logout'),
        style: 'destructive',
        onPress: () => {
          dispatch(logout());
        },
      },
    ]);
  };

  const handleRoleChange = role => {
    setActiveRole(role);
    // Add haptic feedback if available
    if (typeof Haptics !== 'undefined') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

 

  const renderRoleToggle = () => (
    <View style={styles.section}>
      <View style={styles.roleToggleCard}>
        <View style={styles.roleToggleHeader}>
          <Text style={styles.roleToggleTitle}>{t('dashboard.dashboardView')}</Text>
          <Text style={styles.roleToggleSubtitle}>
            {t('dashboard.switchActivities')}
          </Text>
        </View>

        <View style={styles.roleToggleButtons}>
          <TouchableOpacity
            style={[
              styles.roleButton,
              activeRole === 'provider' && styles.roleButtonActive,
              {
                backgroundColor:
                  activeRole === 'provider' ? COLORS.success + '20' : '#F5F5F5',
              },
            ]}
            onPress={() => handleRoleChange('provider')}
          >
            <VectorIcon
              name="briefcase"
              size={18}
              color={activeRole === 'provider' ? COLORS.success : '#9E9E9E'}
            />
            <Text
              style={[
                styles.roleButtonText,
                { color: activeRole === 'provider' ? COLORS.success : '#757575' },
              ]}
            >
              Provider
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.roleButton,
              activeRole === 'both' && styles.roleButtonActive,
              {
                backgroundColor: activeRole === 'both' ? COLORS.primary : '#F5F5F5',
              },
            ]}
            onPress={() => handleRoleChange('both')}
          >
            <VectorIcon
              name="add-circle"
              size={18}
              color={activeRole === 'both' ? '#FFFFFF' : '#9E9E9E'}
              filled
            />
            <Text
              style={[
                styles.roleButtonText,
                { color: activeRole === 'both' ? '#FFFFFF' : '#757575' },
              ]}
            >
              Both
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.roleButton,
              activeRole === 'user' && styles.roleButtonActive,
              {
                backgroundColor: activeRole === 'user' ? COLORS.primary + '20' : '#F5F5F5',
              },
            ]}
            onPress={() => handleRoleChange('user')}
          >
            <VectorIcon
              name="person"
              size={18}
              color={activeRole === 'user' ? COLORS.primary : '#9E9E9E'}
            />
            <Text
              style={[
                styles.roleButtonText,
                { color: activeRole === 'user' ? COLORS.primary : '#757575' },
              ]}
            >
              User
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const renderProfileSummary = () => {
    // Get dynamic data with proper fallbacks
    const totalConsultations = dashboardData?.stats?.totalConsultations ?? 0;
    const totalEarnings = dashboardData?.stats?.totalEarnings ?? 0;
    const walletBalance = dashboardData?.stats?.walletBalance ?? 0;
    const ratingAverage = dashboardData?.ratingSummary?.average ?? 0;
    const ratingCount = dashboardData?.ratingSummary?.count ?? 0;

    return (
      <View style={styles.section}>
        <View style={styles.profileSummaryCard}>
          {/* Profile Header */}
          <View style={styles.profileHeader}>
            <TouchableOpacity
              style={styles.photoContainer}
              onPress={() => navigation.navigate('DocumentManagement')}
              activeOpacity={0.8}
            >
              {(() => {
                const validImageUrl = fixImageUrl(profileData.profilePhoto);

                console.log('🔍 PROFILE PHOTO DEBUG:', {
                  originalUrl: profileData.profilePhoto,
                  fixedUrl: validImageUrl,
                  userFullName: profileData.fullName,
                  timestamp: new Date().toISOString(),
                });

                return validImageUrl ? (
                  <Image
                    source={{ uri: validImageUrl }}
                    style={styles.profilePhoto}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Text style={styles.photoPlaceholderText}>
                      {(profileData.fullName || 'U').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                );
              })()}

              {/* Enhanced Photo Edit Overlay */}
              <View style={styles.photoEditOverlay}>
                <VectorIcon name="camera" size={12} color="#FFFFFF" />
              </View>

              {/* Online Status Indicator */}
              <View style={styles.onlineIndicator} />
            </TouchableOpacity>

            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>
                {profileData.fullName || 'Your Name'}
              </Text>
              <Text style={styles.profileProfession}>
                {profileData.profession || 'Add your profession'}
              </Text>
              
              {/* Enhanced Rating Display */}
              {ratingCount > 0 && (
                <View style={styles.ratingContainer}>
                  <View style={styles.starsContainer}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <VectorIcon
                        key={star}
                        name="star"
                        size={14}
                        color={star <= Math.floor(ratingAverage) ? '#FFC107' : '#E0E0E0'}
                        filled
                      />
                    ))}
                  </View>
                  <Text style={styles.ratingText}>
                    {ratingAverage.toFixed(1)} ({ratingCount} reviews)
                  </Text>
                </View>
              )}

              {/* Status Badge */}
              {user?.isServiceProvider && (
                <View style={styles.providerBadge}>
                  <VectorIcon name="shield-checkmark" size={12} color="#4CAF50" />
                  <Text style={styles.providerBadgeText}>Verified Provider</Text>
                </View>
              )}
            </View>
          </View>

          {/* Enhanced Stats Row */}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <View style={styles.statIconContainer}>
                <VectorIcon name="people" size={16} color={COLORS.primary} />
              </View>
              <Text style={styles.statNumber}>{totalConsultations}</Text>
              <Text style={styles.statLabel}>Consultations</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statItem}>
              <View style={styles.statIconContainer}>
                <VectorIcon name="trending-up" size={16} color="#4CAF50" />
              </View>
              <Text style={styles.statNumber}>₹{totalEarnings.toFixed(0)}</Text>
              <Text style={styles.statLabel}>Earnings</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statItem}>
              <View style={styles.statIconContainer}>
                <VectorIcon name="wallet" size={16} color="#FF9800" />
              </View>
              <Text style={styles.statNumber}>₹{walletBalance.toFixed(0)}</Text>
              <Text style={styles.statLabel}>Wallet</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderEnhancedStatsGrid = () => {
    if (!dashboardData) return null;

    const stats = {
      totalEarnings: dashboardData?.stats?.totalEarnings ?? 0,
      providerConsultations:
        dashboardData?.stats?.providerConsultationCount ?? 0,
      clientConsultations: dashboardData?.stats?.clientConsultationCount ?? 0,
      totalConsultations: dashboardData?.stats?.totalConsultations ?? 0,
      rating: dashboardData?.ratingSummary?.average ?? 4.8,
      walletBalance: dashboardData?.stats?.walletBalance ?? 0,
      totalSpent: dashboardData?.stats?.totalSpent ?? 0,
      notifications: dashboardData?.stats?.notifications ?? 3,
      profileViews: dashboardData?.stats?.profileViews ?? 156,
    };

    const getStatsForRole = () => {
      const providerStats = [
        {
          icon: 'trending-up',
          label: 'Provider Earnings',
          value: stats.totalEarnings,
          display: formatCurrency(stats.totalEarnings),
          color: COLORS.primary,
          bgColor: '#EBF8FF',
          percentage: 75,
          badge: 'Provider',
        },
        {
          icon: 'people',
          label: 'Consultations Given',
          value: stats.providerConsultations,
          display: stats.providerConsultations.toString(),
          color: '#10B981',
          bgColor: '#F0FDF4',
          percentage: 85,
          badge: 'Provider',
        },
        {
          icon: 'star',
          label: 'Provider Rating',
          value: stats.rating,
          display: `${stats.rating.toFixed(1)} ⭐`,
          color: '#F59E0B',
          bgColor: '#FFFBEB',
          percentage: 96,
          badge: 'Provider',
        },
        {
          icon: 'eye',
          label: 'Profile Views',
          value: stats.profileViews,
          display: stats.profileViews.toString(),
          color: '#14B8A6',
          bgColor: '#F0FDFA',
          percentage: 70,
          badge: 'Provider',
        },
      ];

      const userStats = [
        {
          icon: 'wallet',
          label: 'Wallet Balance',
          value: stats.walletBalance,
          display: formatCurrency(stats.walletBalance),
          color: '#6366F1',
          bgColor: '#EEF2FF',
          percentage: 45,
          badge: 'User',
        },
        {
          icon: 'trending-up',
          label: 'Total Spent',
          value: stats.totalSpent,
          display: formatCurrency(stats.totalSpent),
          color: '#EC4899',
          bgColor: '#FDF2F8',
          percentage: 65,
          badge: 'User',
        },
        {
          icon: 'calendar',
          label: 'Consultations Taken',
          value: stats.clientConsultations,
          display: stats.clientConsultations.toString(),
          color: '#8B5CF6',
          bgColor: '#FAF5FF',
          percentage: 60,
          badge: 'User',
        },
        {
          icon: 'notifications',
          label: 'Notifications',
          value: stats.notifications,
          display: `${stats.notifications} New`,
          color: '#EF4444',
          bgColor: '#FEF2F2',
          percentage: 80,
          badge: 'User',
        },
      ];

      if (activeRole === 'provider') return providerStats;
      if (activeRole === 'user') return userStats;
      return [...providerStats, ...userStats];
    };

    const statsToShow = getStatsForRole();

    return (
      <View style={styles.section}>
        <View style={styles.statsGrid}>
          {statsToShow.map((stat, index) => (
            <View
              key={`${stat.label}-${index}`}
              style={[
                styles.statCard,
                { backgroundColor: stat.bgColor },
              ]}
            >
              <View style={styles.statCardHeader}>
                <View
                  style={[
                    styles.statIcon,
                    { backgroundColor: stat.color + '20' },
                  ]}
                >
                  <VectorIcon name={stat.icon} size={24} color={stat.color} />
                </View>
                {stat.badge && (
                  <View
                    style={[
                      styles.statBadge,
                      {
                        backgroundColor:
                          stat.badge === 'Provider' ? COLORS.primary + '15' : COLORS.secondary + '15',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statBadgeText,
                        {
                          color:
                            stat.badge === 'Provider' ? COLORS.primary : COLORS.secondary,
                        },
                      ]}
                    >
                      {stat.badge}
                    </Text>
                  </View>
                )}
              </View>

              <Text style={styles.statLabel}>{stat.label}</Text>
              <Text style={styles.statValue}>{stat.display}</Text>

              {/* Progress Bar */}
              <View style={styles.progressContainer}>
                <View style={styles.progressBar}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        backgroundColor: stat.color,
                        width: `${stat.percentage}%`,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.progressText}>{stat.percentage}%</Text>
              </View>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderPerformanceMetrics = () => {
    if (!dashboardData?.performanceMetrics) return null;

    const metrics = dashboardData.performanceMetrics;

    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t('dashboard.performance')}</Text>

        <View style={styles.metricsGrid}>
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <VectorIcon
                name="checkmark-circle"
                size={20}
                color={COLORS.success}
              />
              <Text style={styles.metricValue}>
                {metrics.consultationRate || 0}%
              </Text>
            </View>
            <Text style={styles.metricLabel}>{t('dashboard.successRate')}</Text>
          </View>

          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <VectorIcon name="happy" size={20} color={COLORS.primary} />
              <Text style={styles.metricValue}>
                {metrics.clientSatisfaction || 0}%
              </Text>
            </View>
            <Text style={styles.metricLabel}>{t('dashboard.satisfaction')}</Text>
          </View>

          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <VectorIcon name="time" size={20} color={COLORS.warning} />
              <Text style={styles.metricValue}>
                {metrics.responseTime || 0}%
              </Text>
            </View>
            <Text style={styles.metricLabel}>{t('dashboard.responseTime')}</Text>
          </View>

          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <VectorIcon name="person" size={20} color={COLORS.secondary} />
              <Text style={styles.metricValue}>
                {metrics.profileCompletion || 0}%
              </Text>
            </View>
            <Text style={styles.metricLabel}>{t('profile.profileCompletion')}</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderQuickActions = () => (
    <View style={styles.quickActionsSection}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('dashboard.quickActions')}</Text>
        <Text style={styles.sectionSubtitle}>Manage your account</Text>
      </View>

      <View style={styles.quickActionsGrid}>
        {/* Dashboard */}
        <TouchableOpacity
          style={[styles.quickActionCard, { backgroundColor: COLORS.primary }]}
          onPress={() => navigation.navigate('Dashboard')}
          activeOpacity={0.8}
        >
          <VectorIcon name="analytics" size={24} color="#FFFFFF" filled />
          <Text style={styles.quickActionText}>{t('dashboard.dashboard')}</Text>
        </TouchableOpacity>

        {/* Consultations */}
        <TouchableOpacity
          style={[styles.quickActionCard, { backgroundColor: '#8B5CF6' }]}
          onPress={() => navigation.navigate('Consultations')}
          activeOpacity={0.8}
        >
          <VectorIcon name="chatbubble" size={24} color="#FFFFFF" filled />
          <Text style={styles.quickActionText}>{t('consultation.consultations')}</Text>
        </TouchableOpacity>

        {/* Profile Settings */}
        <TouchableOpacity
          style={[styles.quickActionCard, { backgroundColor: COLORS.primary }]}
          onPress={() => navigation.navigate('ProviderProfileManagement')}
          activeOpacity={0.8}
        >
          <VectorIcon name="settings" size={24} color="#FFFFFF" filled />
          <Text style={styles.quickActionText}>{t('provider.providerSettings')}</Text>
        </TouchableOpacity>

        {/* Wallet */}
        <TouchableOpacity
          style={[styles.quickActionCard, { backgroundColor: '#10B981' }]}
          onPress={() => navigation.navigate('Wallet')}
          activeOpacity={0.8}
        >
          <VectorIcon name="wallet" size={24} color="#FFFFFF" filled />
          <Text style={styles.quickActionText}>{t('wallet.wallet')}</Text>
        </TouchableOpacity>

        {/* Documents */}
        <TouchableOpacity
          style={[styles.quickActionCard, { backgroundColor: '#F59E0B' }]}
          onPress={() => navigation.navigate('DocumentManagement')}
          activeOpacity={0.8}
        >
          <VectorIcon name="document-text" size={24} color="#FFFFFF" filled />
          <Text style={styles.quickActionText}>{t('documents.documents')}</Text>
        </TouchableOpacity>

        {/* Reviews */}
        <TouchableOpacity
          style={[styles.quickActionCard, { backgroundColor: '#EF4444' }]}
          onPress={() => navigation.navigate('ReviewsScreen')}
          activeOpacity={0.8}
        >
          <VectorIcon name="star" size={24} color="#FFFFFF" filled />
          <Text style={styles.quickActionText}>{t('reviews.reviews')}</Text>
        </TouchableOpacity>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionButtonsContainer}>
        <TouchableOpacity
          style={styles.primaryActionButton}
          onPress={() => navigation.navigate('ProviderProfileManagement')}
          activeOpacity={0.8}
        >
          <VectorIcon name="create" size={18} color="#FFFFFF" filled />
          <Text style={styles.primaryActionButtonText}>{t('profile.editProfile')}</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.secondaryActionButton} 
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <VectorIcon name="log-out" size={18} color="#EF4444" filled />
          <Text style={styles.secondaryActionButtonText}>{t('auth.logout')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderProfileDetails = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Profile Information</Text>

      <View style={styles.detailsContainer}>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>Full Name</Text>
          <Text style={styles.detailValue}>
            {profileData.fullName || 'Not provided'}
          </Text>
        </View>

        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>Profession</Text>
          <Text style={styles.detailValue}>
            {profileData.profession || 'Not provided'}
          </Text>
        </View>

        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>Bio</Text>
          <Text style={styles.detailValue}>
            {profileData.bio || 'No bio added yet'}
          </Text>
        </View>

        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>Languages</Text>
          <Text style={styles.detailValue}>
            {profileData.languagesKnown?.length > 0
              ? profileData.languagesKnown.join(', ')
              : 'Not specified'}
          </Text>
        </View>
      </View>
    </View>
  );

  const renderSkillsDisplay = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Skills & Expertise</Text>

      <View style={styles.skillsContainer}>
        {profileData.skills?.length > 0 ? (
          profileData.skills.map((skill, index) => (
            <View key={index} style={styles.skillTagDisplay}>
              <Text style={styles.skillTextDisplay}>{skill}</Text>
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>No skills added yet</Text>
        )}
      </View>
    </View>
  );

  const renderConsultationModesDisplay = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Available Services</Text>

      <View style={styles.servicesContainer}>
        <View style={styles.serviceItem}>
          <VectorIcon
            name="chatbubble"
            size={20}
            color={profileData.consultationModes?.chat ? COLORS.primary : '#9CA3AF'}
          />
          <View style={styles.serviceInfo}>
            <Text style={styles.serviceLabel}>Chat Consultation</Text>
            <Text
              style={[
                styles.serviceStatus,
                {
                  color: profileData.consultationModes?.chat
                    ? COLORS.success
                    : COLORS.textSecondary,
                },
              ]}
            >
              {profileData.consultationModes?.chat
                ? 'Available'
                : 'Not Available'}
            </Text>
          </View>
        </View>

        <View style={styles.serviceItem}>
          <VectorIcon
            name="mic"
            size={20}
            color={profileData.consultationModes?.audio ? COLORS.secondary : '#9CA3AF'}
          />
          <View style={styles.serviceInfo}>
            <Text style={styles.serviceLabel}>Audio Calls</Text>
            <Text
              style={[
                styles.serviceStatus,
                {
                  color: profileData.consultationModes?.audio
                    ? COLORS.success
                    : COLORS.textSecondary,
                },
              ]}
            >
              {profileData.consultationModes?.audio
                ? 'Available'
                : 'Not Available'}
            </Text>
          </View>
        </View>

        <View style={styles.serviceItem}>
          <VectorIcon
            name="videocam"
            size={20}
            color={profileData.consultationModes?.video ? COLORS.error : '#9CA3AF'}
          />
          <View style={styles.serviceInfo}>
            <Text style={styles.serviceLabel}>Video Calls</Text>
            <Text
              style={[
                styles.serviceStatus,
                {
                  color: profileData.consultationModes?.video
                    ? COLORS.success
                    : COLORS.textSecondary,
                },
              ]}
            >
              {profileData.consultationModes?.video
                ? 'Available'
                : 'Not Available'}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );

  const renderProfileSettings = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Profile Settings</Text>

      <View style={styles.settingsContainer}>
        <View style={styles.settingItem}>
          <VectorIcon name="eye" size={20} color={COLORS.primary} />
          <View style={styles.settingInfo}>
            <Text style={styles.settingLabel}>Profile Visibility</Text>
            <Text style={styles.settingValue}>
              {profileData.isProfileVisible
                ? 'Public - Visible to everyone'
                : 'Private - Hidden from search'}
            </Text>
          </View>
        </View>

        {user?.isServiceProvider && (
          <View style={styles.settingItem}>
            <VectorIcon
              name="shield-checkmark"
              size={20}
              color={COLORS.success}
            />
            <View style={styles.settingInfo}>
              <Text style={styles.settingLabel}>Provider Status</Text>
              <Text style={styles.settingValue}>Verified Service Provider</Text>
            </View>
          </View>
        )}

        <TouchableOpacity
          style={styles.editButton}
          onPress={() => navigation.navigate('ProviderProfileManagement')}
        >
          <VectorIcon name="create" size={20} color={COLORS.primary} />
          <Text style={styles.editButtonText}>Edit Profile Details</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <VectorIcon name="log-out" size={20} color={COLORS.error} />
          <Text style={styles.logoutButtonText}>Logout</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // Guest-specific quick actions
  const renderGuestQuickActions = () => {
    const guestActions = [
      {
        title: 'Dashboard',
        subtitle: 'View your overview',
        icon: 'grid',
        color: COLORS.primary,
        onPress: () => navigation.navigate('GuestDashboard'),
      },
      {
        title: 'My Wallet',
        subtitle: 'Manage your money',
        icon: 'wallet',
        color: COLORS.success,
        onPress: () => navigation.navigate('GuestWallet'),
      },
      {
        title: 'My Chats',
        subtitle: 'View conversations',
        icon: 'chatbubbles',
        color: COLORS.secondary,
        onPress: () => navigation.navigate('GuestChats'),
      },
      {
        title: 'Find Experts',
        subtitle: 'Browse consultants',
        icon: 'search',
        color: COLORS.warning,
        onPress: () => navigation.navigate('Search'),
      },
      {
        title: t('guest.signUpForFullAccess'),
        subtitle: t('common.unlockFeatures'),
        icon: 'person-add',
        color: COLORS.info,
        onPress: () => {
          Alert.alert(
            t('auth.createAccount'),
            t('guest.createAccountMessage'),
            [
              { text: t('common.later'), style: 'cancel' },
              {
                text: t('auth.createAccount'),
                onPress: () => navigation.navigate('Register'),
              },
            ],
          );
        },
      },
      {
        title: t('auth.logout'),
        subtitle: t('guest.exitGuestMode'),
        icon: 'log-out',
        color: COLORS.error,
        onPress: () => {
          Alert.alert(
            t('guest.exitGuestMode'),
            t('guest.exitGuestModeConfirm'),
            [
              { text: t('common.cancel'), style: 'cancel' },
              { text: t('common.exit'), onPress: () => dispatch(logout()) },
            ],
          );
        },
      },
    ];

    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.quickActionsGrid}>
          {guestActions.map((action, index) => (
            <TouchableOpacity
              key={action.title}
              style={styles.quickActionCard}
              onPress={action.onPress}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.quickActionIcon,
                  { backgroundColor: action.color + '20' },
                ]}
              >
                <VectorIcon name={action.icon} size={24} color={action.color} />
              </View>
              <Text style={styles.quickActionTitle}>{action.title}</Text>
              <Text style={styles.quickActionSubtitle}>{action.subtitle}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  };

  // Guest profile header
  const renderGuestHeader = () => {
    return (
      <View style={styles.header}>
        <View style={[styles.headerGradient, { backgroundColor: '#FFE0B2' }]}>
          <View style={styles.headerContent}>
            <Text style={[styles.headerTitle, { color: '#F57C00' }]}>
              Guest Account
            </Text>
            <Text style={[styles.headerSubtitle, { color: '#FF8F00' }]}>
              Welcome,{' '}
              {currentUser?.name || currentUser?.fullName || 'Guest User'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.refreshButton}
            onPress={onRefresh}
            disabled={refreshing}
          >
            <VectorIcon
              name="refresh"
              size={20}
              color={refreshing ? COLORS.primary : '#666'}
            />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // Guest profile summary
  const renderGuestProfileSummary = () => {
    return (
      <View style={styles.section}>
        <View style={[styles.profileSummaryCard, { borderColor: '#FFB74D' }]}>
          <View style={styles.profileSummaryHeader}>
            <View
              style={[styles.profileAvatar, { backgroundColor: '#FF8F00' }]}
            >
              {/* <Text style={styles.profileAvatarText}>
                {currentUser?.name?.charAt(0) || 'G'}
              </Text> */}
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>
                {currentUser?.name || currentUser?.fullName || 'Guest User'}
              </Text>
              <Text style={styles.profileRole}>Guest Account</Text>
              {currentUser?.bio && (
                <Text style={styles.profileBio} numberOfLines={2}>
                  {currentUser.bio}
                </Text>
              )}
              <View style={styles.guestBadge}>
                <VectorIcon name="person" size={12} color={COLORS.warning} />
                <Text style={styles.guestBadgeText}>Limited Access</Text>
              </View>
            </View>
          </View>

          {/* Edit Profile Button for Guests */}
          <TouchableOpacity
            style={styles.guestEditButton}
            onPress={() => navigation.navigate('GuestProfileEdit')}
          >
            <VectorIcon name="create" size={16} color={COLORS.primary} />
            <Text style={styles.guestEditButtonText}>Edit Profile</Text>
          </TouchableOpacity>

          <View style={styles.guestLimitations}>
            <Text style={styles.limitationsTitle}>Guest Account Features:</Text>
            <View style={styles.limitationsList}>
              <View style={styles.limitationItem}>
                <VectorIcon name="checkmark" size={16} color={COLORS.success} />
                <Text style={styles.limitationText}>
                  Browse and chat with experts
                </Text>
              </View>
              <View style={styles.limitationItem}>
                <VectorIcon name="checkmark" size={16} color={COLORS.success} />
                <Text style={styles.limitationText}>
                  Basic wallet functionality
                </Text>
              </View>
              <View style={styles.limitationItem}>
                <VectorIcon name="close" size={16} color={COLORS.error} />
                <Text style={styles.limitationText}>
                  Full profile customization
                </Text>
              </View>
              <View style={styles.limitationItem}>
                <VectorIcon name="close" size={16} color={COLORS.error} />
                <Text style={styles.limitationText}>Advanced features</Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    );
  };

  // Loading State
  if (loading) {
    const scale1 = loadingAnim1.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 1.3],
    });
    const scale2 = loadingAnim2.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 1.3],
    });
    const scale3 = loadingAnim3.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 1.3],
    });

    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />
        <View style={styles.loadingContainer}>
          <View style={styles.loadingCard}>
            <View style={styles.loadingSpinnerContainer}>
              <View style={styles.loadingSpinner}>
                <Animated.View style={[styles.loadingDot, styles.loadingDot1, { transform: [{ scale: scale1 }] }]} />
                <Animated.View style={[styles.loadingDot, styles.loadingDot2, { transform: [{ scale: scale2 }] }]} />
                <Animated.View style={[styles.loadingDot, styles.loadingDot3, { transform: [{ scale: scale3 }] }]} />
              </View>
            </View>
            <Text style={styles.loadingText}>{t('profile.loadingProfile')}</Text>
            <Text style={styles.loadingSubtext}>{t('profile.pleaseWait')}</Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Modern Header with Profile */}
        <View style={styles.modernHeader}>
          <View style={styles.headerBackground} />
          
          <View style={styles.headerContent}>
            <View style={styles.profileSection}>
              <TouchableOpacity
                style={styles.headerBackButton}
                onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Search')}
              >
                <VectorIcon name="arrow-back" size={24} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.avatarContainer}
                onPress={() => navigation.navigate('DocumentManagement')}
                activeOpacity={0.8}
              >
                {(() => {
                  const validImageUrl = fixImageUrl(profileData.profilePhoto);
                  return validImageUrl ? (
                    <Image
                      source={{ uri: validImageUrl }}
                      style={styles.avatar}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.avatarPlaceholder}>
                      <Text style={styles.avatarText}>
                        {(profileData.fullName || 'U').charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  );
                })()}
                <View style={styles.editBadge}>
                  <VectorIcon name="camera" size={14} color="#FFFFFF" />
                </View>
              </TouchableOpacity>

              <View style={styles.profileInfo}>
                <Text style={styles.userName}>{profileData.fullName || t('profile.user')}</Text>
                <Text style={styles.userProfession}>
                  {profileData.profession || t('profile.addProfession')}
                </Text>
                {user?.isServiceProvider && (
                  <View style={styles.verifiedBadge}>
                    <VectorIcon name="shield-checkmark" size={12} color="#10B981" />
                    <Text style={styles.verifiedText}>{t('profile.verifiedProvider')}</Text>
                  </View>
                )}
              </View>

              <TouchableOpacity
                style={styles.refreshIcon}
                onPress={onRefresh}
                disabled={refreshing}
              >
                <VectorIcon name="refresh" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Stats Cards */}
            <View style={styles.statsCards}>
              <View style={styles.statCard}>
                <VectorIcon name="people" size={20} color={COLORS.primary} />
                <Text style={styles.statNumber}>
                  {dashboardData?.stats?.totalConsultations ?? 0}
                </Text>
                <Text style={styles.statLabel}>{t('consultation.consultations')}</Text>
              </View>

              <View style={styles.statCard}>
                <VectorIcon name="wallet" size={20} color="#10B981" />
                <Text style={styles.statNumber}>
                  ₹{dashboardData?.stats?.totalEarnings?.toFixed(0) ?? 0}
                </Text>
                <Text style={styles.statLabel}>{t('wallet.earnings')}</Text>
              </View>

              <View style={styles.statCard}>
                <VectorIcon name="star" size={20} color="#F59E0B" />
                <Text style={styles.statNumber}>
                  {dashboardData?.ratingSummary?.average?.toFixed(1) ?? '0.0'}
                </Text>
                <Text style={styles.statLabel}>{t('reviews.rating')}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Quick Actions Grid */}
        <View style={styles.actionsContainer}>
          <Text style={styles.sectionTitle}>{t('dashboard.quickActions')}</Text>
          
          <View style={styles.actionsGrid}>
            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: COLORS.primary }]}
              onPress={() => navigation.navigate('Dashboard')}
            >
              <VectorIcon name="analytics" size={24} color="#FFFFFF" />
              <Text style={styles.actionText}>{t('dashboard.dashboard')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: '#8B5CF6' }]}
              onPress={() => navigation.navigate('Consultations')}
            >
              <VectorIcon name="chatbubble" size={24} color="#FFFFFF" />
              <Text style={styles.actionText}>{t('consultation.consultations')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: '#10B981' }]}
              onPress={() => navigation.navigate('Wallet')}
            >
              <VectorIcon name="wallet" size={24} color="#FFFFFF" />
              <Text style={styles.actionText}>{t('wallet.wallet')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: '#F59E0B' }]}
              onPress={() => navigation.navigate('DocumentManagement')}
            >
              <VectorIcon name="document-text" size={24} color="#FFFFFF" />
              <Text style={styles.actionText}>{t('documents.documents')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: '#EF4444' }]}
              onPress={() => navigation.navigate('ReviewsScreen')}
            >
              <VectorIcon name="star" size={24} color="#FFFFFF" />
              <Text style={styles.actionText}>{t('reviews.reviews')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: COLORS.primary }]}
              onPress={() => navigation.navigate('Settings')}
            >
              <VectorIcon name="settings" size={24} color="#FFFFFF" />
              <Text style={styles.actionText}>{t('settings.settings')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => navigation.navigate('ProviderProfileManagement')}
          >
            <VectorIcon name="create" size={18} color="#FFFFFF" />
            <Text style={styles.editButtonText}>{t('profile.editProfile')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.logoutButton}
            onPress={handleLogout}
          >
            <VectorIcon name="log-out" size={18} color="#EF4444" />
            <Text style={styles.logoutButtonText}>{t('auth.logout')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Draggable Bot FAB — Lottie animation, tap handled in onPanResponderRelease */}
      <Animated.View
        style={[styles.botFab, { left: botPos.x, top: botPos.y }]}
        {...panResponder.panHandlers}
      >
        <LottieView
          source={require('../../assets/Customer Support.json')}
          autoPlay
          loop
          style={styles.botLottie}
        />
        <View style={styles.botLabel}>
          <Text style={styles.botLabelText}>Help</Text>
        </View>
      </Animated.View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },

  // Modern Header
  modernHeader: {
    position: 'relative',
    marginBottom: SPACING.xl,
  },
  headerBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 180,
    backgroundColor: COLORS.primary,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  headerContent: {
    paddingTop: SPACING.xl,
    paddingHorizontal: SPACING.lg,
  },
  headerBackButton: {
    marginRight: SPACING.sm,
    padding: SPACING.xs,
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  avatarPlaceholder: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  avatarText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  editBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  profileInfo: {
    flex: 1,
    marginLeft: SPACING.md,
  },
  userName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  userProfession: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: SPACING.xs,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.sm,
    alignSelf: 'flex-start',
  },
  verifiedText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 4,
  },
  refreshIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Stats Cards
  statsCards: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1A202C',
    marginTop: SPACING.xs,
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    color: '#64748B',
    textAlign: 'center',
  },

  // Actions Container
  actionsContainer: {
    paddingHorizontal: SPACING.lg,
    marginBottom: SPACING.xl,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1A202C',
    marginBottom: SPACING.md,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  actionCard: {
    width: '31.5%',
    aspectRatio: 1,
    marginBottom: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: SPACING.sm,
  },

  // Button Container
  buttonContainer: {
    paddingHorizontal: SPACING.lg,
    gap: SPACING.md,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  editButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: SPACING.sm,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1.5,
    borderColor: '#FEE2E2',
  },
  logoutButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#EF4444',
    marginLeft: SPACING.sm,
  },

  // Loading Styles
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F7FA',
    paddingHorizontal: SPACING.xl,
  },
  loadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.xl * 2,
    alignItems: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    width: '100%',
    maxWidth: 320,
  },
  loadingSpinnerContainer: {
    marginBottom: SPACING.xl,
  },
  loadingSpinner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  loadingDot1: {
    backgroundColor: COLORS.primary,
    opacity: 0.8,
  },
  loadingDot2: {
    backgroundColor: '#8B5CF6',
    opacity: 0.6,
  },
  loadingDot3: {
    backgroundColor: '#10B981',
    opacity: 0.4,
  },
  loadingText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1A202C',
    marginBottom: SPACING.xs,
    textAlign: 'center',
  },
  loadingSubtext: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
  },
  // ── Floating Bot FAB ────────────────────────────────────────────────────────
  botFab: {
    position: 'absolute',
    width: 80,
    alignItems: 'center',
    zIndex: 999,
  },
  botLottie: {
    width: 80,
    height: 80,
  },
  // Tap label
  botLabel: {
    marginTop: -6,
    backgroundColor: '#075e54',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  botLabelText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});

export default ProfileScreen;