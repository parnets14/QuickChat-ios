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
import { selectUser, selectTokens, logout } from '../../store/slices/authSlice';
import VectorIcon from '../../components/common/VectorIcon';
import { API_BASE_URL } from '../../config/api';
import { fixImageUrl } from '../../services/api';

const { width } = Dimensions.get('window');

const ProfileScreen = () => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const tokens = useSelector(selectTokens);

  const [refreshing, setRefreshing] = useState(false);
  const [dashboardData, setDashboardData] = useState(null);
  const [activeRole, setActiveRole] = useState('both'); // 'provider', 'user', 'both'
  const [loading, setLoading] = useState(true);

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

  useEffect(() => {
    if (user) {
      console.log('🔍 Profile Debug - User data:', {
        fullName: user.fullName,
        profilePhoto: user.profilePhoto,
        isServiceProvider: user.isServiceProvider,
      });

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
    loadDashboardData();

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
  }, [user]);

  const loadDashboardData = async () => {
    try {
      const accessToken = getAccessToken();
      if (!accessToken) return;

      const response = await fetch(`${API_BASE_URL}/users/dashboard`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();
      if (result.success) {
        setDashboardData(result.data);
      } else {
        // Set comprehensive fallback data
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
            profileViews: 156,
          },
          ratingSummary: {
            average: 4.8,
            count: 24,
          },
          performanceMetrics: {
            consultationRate: 92,
            clientSatisfaction: 96,
            responseTime: 85,
            profileCompletion: 88,
          },
          providerConsultations: [],
          clientConsultations: [],
          userActivity: [],
          recentTransactions: [],
        });
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      // Set comprehensive fallback data on network error
      setDashboardData({
        stats: {
          totalConsultations: 0,
          providerConsultationCount: 0,
          clientConsultationCount: 0,
          activeConsultations: 0,
          totalEarnings: 0,
          walletBalance: 0,
          totalSpent: 0,
          notifications: 3,
          profileViews: 156,
        },
        ratingSummary: {
          average: 4.8,
          count: 24,
        },
        performanceMetrics: {
          consultationRate: 92,
          clientSatisfaction: 96,
          responseTime: 85,
          profileCompletion: 88,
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

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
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

  const renderHeader = () => (
    <Animated.View
      style={[
        styles.header,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <View style={styles.headerGradient}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>Profile Dashboard</Text>
          <Text style={styles.headerSubtitle}>
            Welcome back, {profileData.fullName || 'User'}! 👋
          </Text>
        </View>
        <TouchableOpacity style={styles.refreshButton} onPress={onRefresh}>
          <VectorIcon
            name={refreshing ? 'sync' : 'refresh'}
            size={20}
            color={COLORS.primary}
          />
        </TouchableOpacity>
      </View>

      {/* Network Status Indicator */}
      {!dashboardData && !loading && (
        <View style={styles.networkStatus}>
          <VectorIcon name="wifi-off" size={16} color="#F59E0B" />
          <Text style={styles.networkStatusText}>
            Working offline - Some data may not be current
          </Text>
        </View>
      )}
    </Animated.View>
  );

  const renderRoleToggle = () => (
    <Animated.View
      style={[
        styles.section,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <View style={styles.roleToggleCard}>
        <View style={styles.roleToggleHeader}>
          <View>
            <Text style={styles.roleToggleTitle}>Dashboard View</Text>
            <Text style={styles.roleToggleSubtitle}>
              Switch between your activities as provider and user
            </Text>
          </View>
        </View>

        <View style={styles.roleToggleButtons}>
          <TouchableOpacity
            style={[
              styles.roleButton,
              activeRole === 'provider' && styles.roleButtonActive,
              {
                backgroundColor:
                  activeRole === 'provider' ? '#2563EB' : '#F3F4F6',
              },
            ]}
            onPress={() => handleRoleChange('provider')}
          >
            <Text
              style={[
                styles.roleButtonText,
                { color: activeRole === 'provider' ? '#FFFFFF' : '#6B7280' },
              ]}
            >
              🏢 Provider
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.roleButton,
              activeRole === 'both' && styles.roleButtonActive,
              {
                backgroundColor: activeRole === 'both' ? '#059B68' : '#F3F4F6',
              },
            ]}
            onPress={() => handleRoleChange('both')}
          >
            <Text
              style={[
                styles.roleButtonText,
                { color: activeRole === 'both' ? '#FFFFFF' : '#6B7280' },
              ]}
            >
              ✨ Both
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.roleButton,
              activeRole === 'user' && styles.roleButtonActive,
              {
                backgroundColor: activeRole === 'user' ? '#7C3AED' : '#F3F4F6',
              },
            ]}
            onPress={() => handleRoleChange('user')}
          >
            <Text
              style={[
                styles.roleButtonText,
                { color: activeRole === 'user' ? '#FFFFFF' : '#6B7280' },
              ]}
            >
              👤 User
            </Text>
          </TouchableOpacity>
        </View>

        {/* Role Explanation */}
        <View style={styles.roleExplanation}>
          <View style={styles.roleExplanationItem}>
            <View style={[styles.roleIcon, { backgroundColor: '#2563EB' }]}>
              <Text style={styles.roleIconText}>🏢</Text>
            </View>
            <View style={styles.roleExplanationText}>
              <Text style={styles.roleExplanationTitle}>As Provider</Text>
              <Text style={styles.roleExplanationDesc}>
                Earnings, consultations given, client interactions
              </Text>
            </View>
          </View>

          <View style={styles.roleExplanationItem}>
            <View style={[styles.roleIcon, { backgroundColor: '#7C3AED' }]}>
              <Text style={styles.roleIconText}>👤</Text>
            </View>
            <View style={styles.roleExplanationText}>
              <Text style={styles.roleExplanationTitle}>As User</Text>
              <Text style={styles.roleExplanationDesc}>
                Spending, consultations taken, wallet recharges
              </Text>
            </View>
          </View>
        </View>
      </View>
    </Animated.View>
  );

  const renderProfileSummary = () => (
    <View style={styles.section}>
      <View style={styles.profileSummaryCard}>
        <View style={styles.profilePhotoSection}>
          <TouchableOpacity
            style={styles.photoDisplay}
            onPress={() => navigation.navigate('ProviderProfileManagement')}
          >
            {(() => {
              const validImageUrl = fixImageUrl(profileData.profilePhoto);
              console.log('🖼️ Profile Image Debug:', {
                originalUrl: profileData.profilePhoto,
                fixedUrl: validImageUrl,
                userFullName: profileData.fullName,
              });

              return validImageUrl ? (
                <Image
                  source={{ uri: validImageUrl }}
                  style={styles.profilePhoto}
                  onError={error => {
                    console.log('❌ Profile image failed to load:', {
                      url: validImageUrl,
                      error: error.nativeEvent.error,
                      user: profileData.fullName,
                    });
                  }}
                  onLoad={() => {
                    console.log('✅ Profile image loaded successfully:', {
                      url: validImageUrl,
                      user: profileData.fullName,
                    });
                  }}
                />
              ) : (
                <View style={styles.photoPlaceholder}>
                  <VectorIcon
                    name="person"
                    size={32}
                    color={COLORS.textSecondary}
                  />
                </View>
              );
            })()}

            {/* Photo Edit Overlay */}
            <View style={styles.photoEditOverlay}>
              <VectorIcon name="camera" size={16} color="#FFFFFF" />
            </View>
          </TouchableOpacity>

          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>
              {profileData.fullName || 'Your Name'}
            </Text>
            <Text style={styles.profileProfession}>
              {profileData.profession || 'Add your profession'}
            </Text>
            {user?.isServiceProvider && (
              <View style={styles.ratingContainer}>
                <VectorIcon name="star" size={16} color="#FFD700" />
                <Text style={styles.ratingText}>
                  {dashboardData?.ratingSummary?.average?.toFixed(1) || '0.0'}(
                  {dashboardData?.ratingSummary?.count || 0} reviews)
                </Text>
              </View>
            )}
          </View>
        </View>

        {user?.isServiceProvider && (
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>
                {dashboardData?.stats?.totalConsultations || 0}
              </Text>
              <Text style={styles.statLabel}>Consultations</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>
                {formatCurrency(dashboardData?.stats?.totalEarnings || 0)}
              </Text>
              <Text style={styles.statLabel}>Earnings</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>
                {formatCurrency(dashboardData?.stats?.walletBalance || 0)}
              </Text>
              <Text style={styles.statLabel}>Wallet</Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );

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
    <Animated.View
      style={[
        styles.section,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <Text style={styles.sectionTitle}>Quick Access</Text>

      <View style={styles.dashboardGrid}>
        {/* Dashboard Card */}
        <TouchableOpacity
          style={[styles.dashboardCard, styles.dashboardCardPrimary]}
          onPress={() => navigation.navigate('Home')}
        >
          <View style={styles.dashboardCardHeader}>
            <View
              style={[styles.dashboardIcon, { backgroundColor: '#2563EB20' }]}
            >
              <VectorIcon name="analytics" size={24} color="#2563EB" />
            </View>
            <Text style={styles.dashboardCardTitle}>Dashboard</Text>
          </View>
          <Text style={styles.dashboardCardValue}>
            {dashboardData?.stats?.totalConsultations || 0}
          </Text>
          <Text style={styles.dashboardCardLabel}>Total Sessions</Text>
        </TouchableOpacity>

        {/* Consultations Card */}
        <TouchableOpacity
          style={[styles.dashboardCard, styles.dashboardCardSuccess]}
          onPress={() => navigation.navigate('Consultations')}
        >
          <View style={styles.dashboardCardHeader}>
            <View
              style={[styles.dashboardIcon, { backgroundColor: '#059B6820' }]}
            >
              <VectorIcon name="call" size={24} color="#059B68" />
            </View>
            <Text style={styles.dashboardCardTitle}>Consultations</Text>
          </View>
          <Text style={styles.dashboardCardValue}>
            {dashboardData?.stats?.activeConsultations || 0}
          </Text>
          <Text style={styles.dashboardCardLabel}>Active Now</Text>
        </TouchableOpacity>

        {/* Wallet Card */}
        <TouchableOpacity
          style={[styles.dashboardCard, styles.dashboardCardWarning]}
          onPress={() => navigation.navigate('Wallet')}
        >
          <View style={styles.dashboardCardHeader}>
            <View
              style={[styles.dashboardIcon, { backgroundColor: '#F59E0B20' }]}
            >
              <VectorIcon name="wallet" size={24} color="#F59E0B" />
            </View>
            <Text style={styles.dashboardCardTitle}>Wallet</Text>
          </View>
          <Text style={styles.dashboardCardValue}>
            ₹{(dashboardData?.stats?.walletBalance || 0).toLocaleString()}
          </Text>
          <Text style={styles.dashboardCardLabel}>Balance</Text>
        </TouchableOpacity>

        {/* Earnings Card (for providers) */}
        {user?.isServiceProvider && (
          <TouchableOpacity
            style={[styles.dashboardCard, styles.dashboardCardPurple]}
            onPress={() => navigation.navigate('EarningsScreen')}
          >
            <View style={styles.dashboardCardHeader}>
              <View
                style={[styles.dashboardIcon, { backgroundColor: '#7C3AED20' }]}
              >
                <VectorIcon name="trending-up" size={24} color="#7C3AED" />
              </View>
              <Text style={styles.dashboardCardTitle}>Earnings</Text>
            </View>
            <Text style={styles.dashboardCardValue}>
              ₹{(dashboardData?.stats?.totalEarnings || 0).toLocaleString()}
            </Text>
            <Text style={styles.dashboardCardLabel}>Total Earned</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Management Options */}
      <View style={styles.managementGrid}>
        <TouchableOpacity
          style={styles.managementCard}
          onPress={() => navigation.navigate('ProviderProfileManagement')}
        >
          <View
            style={[styles.managementIcon, { backgroundColor: '#2563EB15' }]}
          >
            <VectorIcon name="settings" size={20} color="#2563EB" />
          </View>
          <Text style={styles.managementTitle}>Settings</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.managementCard}
          onPress={() => navigation.navigate('DocumentManagement')}
        >
          <View
            style={[styles.managementIcon, { backgroundColor: '#7C3AED15' }]}
          >
            <VectorIcon name="document" size={20} color="#7C3AED" />
          </View>
          <Text style={styles.managementTitle}>Documents</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.managementCard}
          onPress={() => navigation.navigate('ReviewsScreen')}
        >
          <View
            style={[styles.managementIcon, { backgroundColor: '#DC262615' }]}
          >
            <VectorIcon name="star" size={20} color="#DC2626" />
          </View>
          <Text style={styles.managementTitle}>Reviews</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.managementCard}
          onPress={() => {
            /* Add notification screen */
          }}
        >
          <View
            style={[styles.managementIcon, { backgroundColor: '#059B6815' }]}
          >
            <VectorIcon name="notifications" size={20} color="#059B68" />
          </View>
          <Text style={styles.managementTitle}>Notifications</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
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
        {renderRoleToggle()}
        {renderProfileSummary()}
        {renderEnhancedStatsGrid()}
        {renderPerformanceMetrics()}
        {renderQuickActions()}
        {renderProfileDetails()}
        {renderSkillsDisplay()}
        {renderConsultationModesDisplay()}
        {renderProfileSettings()}
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('ProviderProfileManagement')}
      >
        <VectorIcon name="create" size={24} color="#FFFFFF" />
      </TouchableOpacity>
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
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  headerGradient: {
    padding: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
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
  networkStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    backgroundColor: '#FEF3C7',
    borderBottomWidth: 1,
    borderBottomColor: '#F59E0B',
  },
  networkStatusText: {
    fontSize: FONT_SIZES.xs,
    color: '#92400E',
    marginLeft: SPACING.sm,
    fontWeight: '500',
  },

  // Role Toggle Styles
  roleToggleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  roleToggleHeader: {
    marginBottom: SPACING.lg,
  },
  roleToggleTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  roleToggleSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  roleToggleButtons: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: BORDER_RADIUS.lg,
    padding: 4,
    marginBottom: SPACING.lg,
  },
  roleButton: {
    flex: 1,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    marginHorizontal: 2,
  },
  roleButtonActive: {
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  roleButtonText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
  },
  roleExplanation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  roleExplanationItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
  },
  roleIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.sm,
  },
  roleIconText: {
    fontSize: 14,
  },
  roleExplanationText: {
    flex: 1,
  },
  roleExplanationTitle: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  roleExplanationDesc: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    lineHeight: 16,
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
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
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
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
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
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    marginHorizontal: SPACING.sm,
    marginTop: -SPACING.xl,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  profilePhotoSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  photoDisplay: {
    width: 80,
    height: 80,
    borderRadius: 40,
    overflow: 'hidden',
    marginRight: SPACING.lg,
    position: 'relative',
  },
  profilePhoto: {
    width: '100%',
    height: '100%',
  },
  photoPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#F8F9FA',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderStyle: 'dashed',
  },
  photoEditOverlay: {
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
  },
  profileName: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  profileProfession: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginLeft: SPACING.xs,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  statLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    textAlign: 'center',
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
    position: 'absolute',
    bottom: 20,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
});

export default ProfileScreen;
