import React, { useState, useEffect } from 'react';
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
import { API_BASE_URL } from '../../config/api';
import { fixImageUrl, apiService } from '../../services/api';

const { width } = Dimensions.get('window');

const ProfileScreen = () => {
  const navigation = useNavigation();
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

  // Animation values
  const fadeAnim = new Animated.Value(0);
  const slideAnim = new Animated.Value(50);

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

    // Start animations
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 1000,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();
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
        `${API_BASE_URL}/users/dashboard`,
      );

      const response = await fetch(`${API_BASE_URL}/users/dashboard`, {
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

      const response = await fetch(`${API_BASE_URL}/auth/me`, {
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
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      {
        text: 'Cancel',
        style: 'cancel',
      },
      {
        text: 'Logout',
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

  const renderHeader = () => {
    console.log('📱 Rendering header with user:', profileData.fullName);
    return (
      <View style={styles.header}>
        <View style={styles.headerGradient}>
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>
              Welcome back, {profileData.fullName || 'User'}! 👋
            </Text>
            <Text style={styles.headerSubtitle}>
              Here's your personalized dashboard
            </Text>
          </View>

          {/* Status Toggle for Service Providers - Always render but conditionally show */}
          {user?.isServiceProvider && !isGuest && (
            <StatusToggle
              size="small"
              showLabel={false}
              style={styles.statusToggle}
            />
          )}

          <TouchableOpacity style={styles.refreshButton} onPress={onRefresh}>
            <VectorIcon
              name={refreshing ? 'sync' : 'refresh'}
              size={24}
              color="#2196F3"
            />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderRoleToggle = () => (
    <View style={styles.section}>
      <View style={styles.roleToggleCard}>
        <View style={styles.roleToggleHeader}>
          <Text style={styles.roleToggleTitle}>Dashboard View</Text>
          <Text style={styles.roleToggleSubtitle}>
            Switch between your activities as provider and user
          </Text>
        </View>

        <View style={styles.roleToggleButtons}>
          <TouchableOpacity
            style={[
              styles.roleButton,
              activeRole === 'provider' && styles.roleButtonActive,
              {
                backgroundColor:
                  activeRole === 'provider' ? '#E8F5E9' : '#F5F5F5',
              },
            ]}
            onPress={() => handleRoleChange('provider')}
          >
            <VectorIcon
              name="briefcase"
              size={18}
              color={activeRole === 'provider' ? '#4CAF50' : '#9E9E9E'}
            />
            <Text
              style={[
                styles.roleButtonText,
                { color: activeRole === 'provider' ? '#2E7D32' : '#757575' },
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
                backgroundColor: activeRole === 'both' ? '#10B981' : '#F5F5F5',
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
                backgroundColor: activeRole === 'user' ? '#E3F2FD' : '#F5F5F5',
              },
            ]}
            onPress={() => handleRoleChange('user')}
          >
            <VectorIcon
              name="person"
              size={18}
              color={activeRole === 'user' ? '#2196F3' : '#9E9E9E'}
            />
            <Text
              style={[
                styles.roleButtonText,
                { color: activeRole === 'user' ? '#1976D2' : '#757575' },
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
          <View style={styles.profilePhotoSection}>
            <TouchableOpacity
              style={styles.photoDisplay}
              onPress={() => navigation.navigate('DocumentManagement')}
            >
              {(() => {
                const validImageUrl = fixImageUrl(profileData.profilePhoto);

                console.log('🔍 PROFILE PHOTO DEBUG:', {
                  originalUrl: profileData.profilePhoto,
                  fixedUrl: validImageUrl,
                  userFullName: profileData.fullName,
                  timestamp: new Date().toISOString(),
                });

                // Simplified approach matching DocumentManagement screen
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

              {/* Photo Edit Overlay */}
              <View style={styles.photoEditOverlay}>
                <VectorIcon name="camera" size={14} color="#FFFFFF" />
              </View>
            </TouchableOpacity>

            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>
                {profileData.fullName || 'Your Name'}
              </Text>
              <Text style={styles.profileProfession}>
                {profileData.profession || 'Add your profession'}
              </Text>
              {ratingCount > 0 && (
                <View style={styles.ratingContainer}>
                  <VectorIcon name="star" size={16} color="#FFC107" />
                  <Text style={styles.ratingText}>
                    {ratingAverage.toFixed(1)} ({ratingCount} reviews)
                  </Text>
                </View>
              )}
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{totalConsultations}</Text>
              <Text style={styles.statLabel}>Consultations</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>₹{totalEarnings.toFixed(1)}</Text>
              <Text style={styles.statLabel}>Earnings</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>₹{walletBalance.toFixed(1)}</Text>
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
          color: '#3B82F6',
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
      <Animated.View
        style={[
          styles.section,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <View style={styles.statsGrid}>
          {statsToShow.map((stat, index) => (
            <Animated.View
              key={`${stat.label}-${index}`}
              style={[
                styles.statCard,
                { backgroundColor: stat.bgColor },
                {
                  opacity: fadeAnim,
                  transform: [
                    {
                      translateY: Animated.add(
                        slideAnim,
                        new Animated.Value(index * 10),
                      ),
                    },
                  ],
                },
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
                          stat.badge === 'Provider' ? '#2563EB15' : '#7C3AED15',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statBadgeText,
                        {
                          color:
                            stat.badge === 'Provider' ? '#2563EB' : '#7C3AED',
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
                  <Animated.View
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
            </Animated.View>
          ))}
        </View>
      </Animated.View>
    );
  };

  const renderPerformanceMetrics = () => {
    if (!dashboardData?.performanceMetrics) return null;

    const metrics = dashboardData.performanceMetrics;

    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Performance Overview</Text>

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
            <Text style={styles.metricLabel}>Success Rate</Text>
          </View>

          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <VectorIcon name="happy" size={20} color={COLORS.primary} />
              <Text style={styles.metricValue}>
                {metrics.clientSatisfaction || 0}%
              </Text>
            </View>
            <Text style={styles.metricLabel}>Satisfaction</Text>
          </View>

          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <VectorIcon name="time" size={20} color={COLORS.warning} />
              <Text style={styles.metricValue}>
                {metrics.responseTime || 0}%
              </Text>
            </View>
            <Text style={styles.metricLabel}>Response Time</Text>
          </View>

          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <VectorIcon name="person" size={20} color={COLORS.secondary} />
              <Text style={styles.metricValue}>
                {metrics.profileCompletion || 0}%
              </Text>
            </View>
            <Text style={styles.metricLabel}>Profile Complete</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderQuickActions = () => (
    <View style={styles.quickActionsSection}>
      <Text style={styles.sectionTitle}>Quick Actions</Text>

      <View style={styles.quickActionsGrid}>
        {/* Dashboard Card */}
        <TouchableOpacity
          style={[styles.quickActionCard, { backgroundColor: '#10B981' }]}
          onPress={() => navigation.navigate('Dashboard')}
        >
          <VectorIcon name="analytics" size={32} color="#FFFFFF" filled />
          <Text style={styles.quickActionText}>Dashboard</Text>
        </TouchableOpacity>

        {/* Consultations Card */}
        <TouchableOpacity
          style={[styles.quickActionCard, { backgroundColor: '#8B5CF6' }]}
          onPress={() => navigation.navigate('Consultations')}
        >
          <VectorIcon name="chatbubble" size={32} color="#FFFFFF" filled />
          <Text style={styles.quickActionText}>Consultations</Text>
        </TouchableOpacity>

        {/* Profile Settings Card */}
        <TouchableOpacity
          style={[styles.quickActionCard, { backgroundColor: '#2196F3' }]}
          onPress={() => navigation.navigate('ProviderProfileManagement')}
        >
          <VectorIcon name="settings" size={32} color="#FFFFFF" filled />
          <Text style={styles.quickActionText}>Profile Settings</Text>
        </TouchableOpacity>

        {/* Wallet Card */}
        <TouchableOpacity
          style={[styles.quickActionCard, { backgroundColor: '#10B981' }]}
          onPress={() => navigation.navigate('Wallet')}
        >
          <VectorIcon name="wallet" size={32} color="#FFFFFF" filled />
          <Text style={styles.quickActionText}>Wallet</Text>
        </TouchableOpacity>

        {/* Documents Card */}
        <TouchableOpacity
          style={[styles.quickActionCard, { backgroundColor: '#FF9800' }]}
          onPress={() => navigation.navigate('DocumentManagement')}
        >
          <VectorIcon name="document-text" size={32} color="#FFFFFF" filled />
          <Text style={styles.quickActionText}>Documents</Text>
        </TouchableOpacity>

        {/* Reviews Card */}
        <TouchableOpacity
          style={[styles.quickActionCard, { backgroundColor: '#8B5CF6' }]}
          onPress={() => navigation.navigate('ReviewsScreen')}
        >
          <VectorIcon name="star" size={32} color="#FFFFFF" filled />
          <Text style={styles.quickActionText}>Reviews</Text>
        </TouchableOpacity>
      </View>

      {/* Edit Profile Button */}
      <TouchableOpacity
        style={styles.editProfileButton}
        onPress={() => navigation.navigate('ProviderProfileManagement')}
      >
        <VectorIcon name="create" size={20} color="#FFFFFF" filled />
        <Text style={styles.editProfileButtonText}>Edit Profile</Text>
      </TouchableOpacity>

      {/* Logout Button */}
      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <VectorIcon name="log-out" size={20} color="#EF4444" filled />
        <Text style={styles.logoutButtonText}>Logout</Text>
      </TouchableOpacity>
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
            color={profileData.consultationModes?.chat ? '#2563EB' : '#9CA3AF'}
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
            color={profileData.consultationModes?.audio ? '#7C3AED' : '#9CA3AF'}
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
            color={profileData.consultationModes?.video ? '#DC2626' : '#9CA3AF'}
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
        title: 'Create Account',
        subtitle: 'Unlock all features',
        icon: 'person-add',
        color: COLORS.info,
        onPress: () => {
          Alert.alert(
            'Create Full Account',
            'Would you like to create a full account to access all features?',
            [
              { text: 'Later', style: 'cancel' },
              {
                text: 'Create Account',
                onPress: () => navigation.navigate('Register'),
              },
            ],
          );
        },
      },
      {
        title: 'Logout',
        subtitle: 'Exit guest mode',
        icon: 'log-out',
        color: COLORS.error,
        onPress: () => {
          Alert.alert(
            'Exit Guest Mode',
            'Are you sure you want to exit guest mode?',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Exit', onPress: () => dispatch(logout()) },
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
            <Animated.View
              style={{
                transform: [
                  {
                    rotate: refreshing ? '360deg' : '0deg',
                  },
                ],
              }}
            >
              <VectorIcon
                name="refresh"
                size={20}
                color={refreshing ? COLORS.primary : '#666'}
              />
            </Animated.View>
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

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {isGuest ? renderGuestHeader() : renderHeader()}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {isGuest ? (
          <>
            {renderGuestProfileSummary()}
            {renderGuestQuickActions()}
          </>
        ) : (
          <>
            {/* Verification Status - Show for service providers */}
            {user?.isServiceProvider &&
              verificationData &&
              verificationData.status !== 'verified' && (
                <VerificationStatus
                  status={verificationData.status}
                  notes={verificationData.notes}
                  verifiedAt={verificationData.verifiedAt}
                  verifiedBy={verificationData.verifiedBy}
                  onContactSupport={() => {
                    Alert.alert(
                      'Contact Support',
                      'Please email us at support@skillhub.com or call +91-XXXXXXXXXX for assistance with your verification.',
                      [{ text: 'OK' }],
                    );
                  }}
                  onCheckStatus={() => {
                    loadVerificationStatus();
                  }}
                />
              )}
            {renderRoleToggle()}
            {renderProfileSummary()}
            {renderQuickActions()}
          </>
        )}
      </ScrollView>

      {/* Floating Action Button - Hidden */}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    backgroundColor: '#FFFFFF',
  },
  headerGradient: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#BBDEFB',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    elevation: 2, // Reduced from 4
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 }, // Reduced from 2
    shadowOpacity: 0.05, // Reduced from 0.1
    shadowRadius: 2, // Reduced from 4
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1565C0',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#1976D2',
  },
  refreshButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  statusToggle: {
    marginRight: SPACING.sm,
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  scrollContent: {
    paddingBottom: 80,
  },

  // Guest-specific styles
  guestBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.warning + '20',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.sm,
    marginTop: SPACING.xs,
    gap: SPACING.xs,
  },

  guestBadgeText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: COLORS.warning,
  },

  profileRole: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },

  profileBio: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 18,
    marginBottom: SPACING.xs,
    fontStyle: 'italic',
  },

  guestEditButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary + '10',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.primary + '30',
  },

  guestEditButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.primary,
    marginLeft: SPACING.xs,
  },

  guestLimitations: {
    marginTop: SPACING.md,
    padding: SPACING.md,
    backgroundColor: '#FFF3E0',
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: '#FFB74D',
  },

  limitationsTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },

  limitationsList: {
    gap: SPACING.xs,
  },

  limitationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },

  limitationText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    flex: 1,
  },

  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },

  quickActionCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: COLORS.white,
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 0, // Removed shadow
    shadowColor: 'transparent', // Removed shadow
    shadowOffset: { width: 0, height: 0 }, // Removed shadow
    shadowOpacity: 0, // Removed shadow
    shadowRadius: 0, // Removed shadow
  },

  quickActionIcon: {
    width: 48,
    height: 48,
    borderRadius: BORDER_RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },

  quickActionTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: SPACING.xs,
  },

  quickActionSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  section: {
    backgroundColor: 'transparent',
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.md,
  },

  // Role Toggle Styles
  roleToggleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.md,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  roleToggleHeader: {
    marginBottom: SPACING.md,
  },
  roleToggleTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#212121',
    marginBottom: 4,
  },
  roleToggleSubtitle: {
    fontSize: 13,
    color: '#757575',
    lineHeight: 18,
  },
  roleToggleButtons: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  roleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: SPACING.xs,
    borderRadius: 12,
    gap: 6,
  },
  roleButtonActive: {
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  roleButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },

  // Quick Actions Section
  quickActionsSection: {
    backgroundColor: 'transparent',
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.md,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#212121',
    marginBottom: SPACING.md,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  quickActionCard: {
    width: '31%',
    aspectRatio: 1,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 0, // Removed shadow
    shadowColor: 'transparent', // Removed shadow
    shadowOffset: { width: 0, height: 0 }, // Removed shadow
    shadowOpacity: 0, // Removed shadow
    shadowRadius: 0, // Removed shadow
  },
  quickActionIconContainer: {
    marginBottom: 8,
  },
  quickActionIconBox: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickActionText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 4,
  },

  // Edit Profile Button
  editProfileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2196F3',
    paddingVertical: 14,
    paddingHorizontal: SPACING.lg,
    borderRadius: 14,
    marginTop: SPACING.lg,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  editProfileButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: SPACING.sm,
  },

  // Logout Button
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 14,
    paddingHorizontal: SPACING.lg,
    borderRadius: 14,
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: '#EF4444',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  logoutButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#EF4444',
    marginLeft: SPACING.sm,
  },

  // Grid Icon (Dashboard)
  gridIcon: {
    width: 32,
    height: 32,
  },
  gridRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  gridCell: {
    width: 12,
    height: 12,
    backgroundColor: '#FFFFFF',
    marginRight: 4,
    borderRadius: 2,
  },

  // Chat Icon (Consultations)
  chatIcon: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chatBubble: {
    width: 28,
    height: 24,
    backgroundColor: 'transparent',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderRadius: 12,
    borderBottomLeftRadius: 2,
  },

  // Settings Icon
  settingsIcon: {
    width: 32,
    height: 32,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingsCenter: {
    width: 12,
    height: 12,
    backgroundColor: 'transparent',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderRadius: 6,
  },
  settingsTooth: {
    position: 'absolute',
    width: 4,
    height: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 1,
  },

  // Wallet Icon
  walletIcon: {
    width: 32,
    height: 28,
    position: 'relative',
  },
  walletBody: {
    width: 32,
    height: 22,
    backgroundColor: 'transparent',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderRadius: 4,
    marginTop: 6,
  },
  walletFlap: {
    position: 'absolute',
    top: 0,
    left: 4,
    width: 24,
    height: 8,
    backgroundColor: 'transparent',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderBottomWidth: 0,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },

  // Document Icon
  documentIcon: {
    width: 24,
    height: 32,
    position: 'relative',
  },
  documentBody: {
    width: 24,
    height: 32,
    backgroundColor: 'transparent',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderRadius: 3,
  },
  documentLine1: {
    position: 'absolute',
    top: 8,
    left: 6,
    width: 12,
    height: 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 1,
  },
  documentLine2: {
    position: 'absolute',
    top: 14,
    left: 6,
    width: 12,
    height: 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 1,
  },
  documentLine3: {
    position: 'absolute',
    top: 20,
    left: 6,
    width: 8,
    height: 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 1,
  },

  // Star Icon (Reviews)
  starIconText: {
    fontSize: 32,
    color: '#FFFFFF',
    fontWeight: 'bold',
  },

  // Enhanced Stats Grid Styles
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  statCard: {
    width: width < 400 ? '100%' : '48%',
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    elevation: 2, // Reduced from 4
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 }, // Reduced from 2
    shadowOpacity: 0.05, // Reduced from 0.1
    shadowRadius: 3, // Reduced from 8
    marginBottom: SPACING.md,
  },
  statCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.sm,
  },
  statBadgeText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  statValue: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressBar: {
    flex: 1,
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    marginRight: SPACING.sm,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },

  // Performance Metrics Styles
  performanceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    elevation: 2, // Reduced from 4
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 }, // Reduced from 2
    shadowOpacity: 0.05, // Reduced from 0.1
    shadowRadius: 3, // Reduced from 8
  },
  performanceHeader: {
    marginBottom: SPACING.lg,
  },
  performanceTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  performanceSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  metricItem: {
    width: '48%',
    backgroundColor: '#F8F9FA',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    alignItems: 'center',
  },
  metricHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  metricValue: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginLeft: SPACING.sm,
  },
  metricLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.sm,
  },
  metricProgressContainer: {
    width: '100%',
  },
  metricProgressBar: {
    height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
    overflow: 'hidden',
  },
  metricProgressFill: {
    height: '100%',
    borderRadius: 2,
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.primary + '10',
    borderRadius: BORDER_RADIUS.md,
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.primary + '10',
    borderRadius: BORDER_RADIUS.md,
  },
  refreshButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.primary,
    marginLeft: SPACING.xs,
  },
  headerActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.md,
  },
  editButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: SPACING.xs,
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  scrollContent: {
    paddingBottom: 100,
  },
  section: {
    backgroundColor: '#FFFFFF',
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
  addButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Profile Summary Card
  profileSummaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: SPACING.md,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  profilePhotoSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  photoDisplay: {
    width: 90,
    height: 90,
    borderRadius: 45,
    overflow: 'hidden',
    marginRight: SPACING.md,
    position: 'relative',
    borderWidth: 3,
    borderColor: '#2196F3',
  },
  profilePhoto: {
    width: '100%',
    height: '100%',
  },
  photoPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#E3F2FD',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoPlaceholderText: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#2196F3',
  },
  photoEditOverlay: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#2196F3',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#212121',
    marginBottom: 4,
  },
  profileProfession: {
    fontSize: 14,
    color: '#757575',
    marginBottom: SPACING.xs,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {
    fontSize: 13,
    color: '#757575',
    marginLeft: 4,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#212121',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#757575',
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    height: 35,
    backgroundColor: '#E0E0E0',
  },

  // Quick Actions - Dashboard Style
  dashboardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
  },
  dashboardCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    borderWidth: 0,
  },
  dashboardCardPrimary: {
    borderColor: '#2563EB20',
    backgroundColor: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    borderWidth: 0,
  },
  dashboardCardSuccess: {
    borderColor: '#059B6820',
    backgroundColor: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
    borderWidth: 0,
  },
  dashboardCardWarning: {
    borderColor: '#F59E0B20',
    backgroundColor: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
    borderWidth: 0,
  },
  dashboardCardPurple: {
    borderColor: '#7C3AED20',
    backgroundColor: 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
    borderWidth: 0,
  },
  dashboardCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  dashboardIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.sm,
  },
  dashboardCardTitle: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
    flex: 1,
  },
  dashboardCardValue: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  dashboardCardLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },

  // Management Grid
  managementGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  managementCard: {
    width: '23%',
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  managementIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  managementTitle: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },

  // Performance Metrics
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  metricCard: {
    width: '48%',
    backgroundColor: '#F8F9FA',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    alignItems: 'center',
  },
  metricHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  metricValue: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginLeft: SPACING.sm,
  },
  metricLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },

  // Profile Visibility
  visibilityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  visibilityInfo: {
    flex: 1,
  },
  visibilityLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  visibilityDescription: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },

  // Input Fields
  inputContainer: {
    marginBottom: SPACING.md,
  },
  inputLabel: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    backgroundColor: '#FFFFFF',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },

  // Skills
  skillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  skillTag: {
    flexDirection: 'row',
    alignItems: 'center',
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
    marginRight: SPACING.sm,
  },
  removeSkillButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },

  // Consultation Modes
  modeContainer: {
    gap: SPACING.md,
  },
  modeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
  },
  modeInfo: {
    flex: 1,
    marginLeft: SPACING.md,
  },
  modeLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  modeDescription: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },

  // Save Button
  saveButtonContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    padding: SPACING.lg,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  saveButton: {
    width: '100%',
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
  },
  modalTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: SPACING.lg,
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

  // Profile Details (Display-only components)
  detailsContainer: {
    gap: SPACING.md,
  },
  detailItem: {
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  detailLabel: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  detailValue: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    lineHeight: 20,
  },

  // Skills Display
  skillTagDisplay: {
    backgroundColor: COLORS.primary + '15',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    marginRight: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  skillTextDisplay: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.primary,
    fontWeight: '500',
  },

  // Services Display
  servicesContainer: {
    gap: SPACING.md,
  },
  serviceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
  },
  serviceInfo: {
    flex: 1,
    marginLeft: SPACING.md,
  },
  serviceLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  serviceStatus: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '500',
  },

  // Settings Display
  settingsContainer: {
    gap: SPACING.md,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
  },
  settingInfo: {
    flex: 1,
    marginLeft: SPACING.md,
  },
  settingLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  settingValue: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary + '10',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.lg,
    marginTop: SPACING.md,
  },
  editButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.primary,
    marginLeft: SPACING.sm,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.error + '10',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.lg,
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.error + '30',
  },
  logoutButtonText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.error,
    marginLeft: SPACING.sm,
  },

  // Floating Action Button
  fab: {
    display: 'none',
  },
});

export default ProfileScreen;
