import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import {
  selectUser,
  selectTokens,
  selectIsGuest,
} from '../../store/slices/authSlice';
import VectorIcon from '../../components/common/VectorIcon';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import StatusToggle from '../../components/common/StatusToggle';
import VerificationStatus from '../../components/common/VerificationStatus';
import { API_BASE_URL } from '../../config/api';
import { apiService } from '../../services/api';
import { useTranslation } from 'react-i18next';
import AppStatusBar from '../../utils/statusBar';

const { width: screenWidth } = Dimensions.get('window');

// Circular Progress Component
const CircularProgress = ({
  percentage,
  size = 60,
  strokeWidth = 6,
  color = COLORS.primary,
  backgroundColor = '#F3F4F6',
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <View style={{ width: size, height: size, position: 'relative' }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: strokeWidth,
          borderColor: backgroundColor,
          position: 'absolute',
        }}
      />
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: strokeWidth,
          borderColor: color,
          borderTopColor: 'transparent',
          borderRightColor: 'transparent',
          borderBottomColor: 'transparent',
          transform: [{ rotate: `${(percentage / 100) * 360 - 90}deg` }],
          position: 'absolute',
        }}
      />
      <View
        style={{
          position: 'absolute',
          width: size,
          height: size,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <Text
          style={{ fontSize: size * 0.2, fontWeight: 'bold', color: '#374151' }}
        >
          {percentage}%
        </Text>
      </View>
    </View>
  );
};

const DashboardScreen = ({ navigation }) => {
  const { t } = useTranslation();
  const user = useSelector(selectUser);
  const tokens = useSelector(selectTokens);
  const isGuest = useSelector(state => state.auth.isGuest);

  // Guard: Redirect guest users away from Dashboard
  useEffect(() => {
    console.log('🔍 DashboardScreen: Checking guest status:', {
      isGuest,
      user: user?.fullName,
    });

    if (isGuest) {
      console.log(
        '🚫 CRITICAL: Guest user detected in Dashboard! Redirecting to GuestTabs immediately',
      );
      console.log('🔄 Navigation reset to GuestTabs...');

      // Use reset to completely replace the navigation stack
      navigation.reset({
        index: 0,
        routes: [{ name: 'GuestTabs' }],
      });
      return;
    } else {
      console.log('✅ Regular user in Dashboard, proceeding normally');
    }
  }, [isGuest, navigation, user]);

  // Don't render Dashboard content for guest users
  if (isGuest) {
    return (
      <SafeAreaView style={styles.container}>
        <AppStatusBar theme="primary" />
        <LoadingSpinner text={t('dashboard.redirecting')} />
      </SafeAreaView>
    );
  }

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dashboardData, setDashboardData] = useState(null);
  const [activeRole, setActiveRole] = useState('both'); // 'provider', 'user', 'both'
  const [verificationData, setVerificationData] = useState(null);
  const [verificationLoading, setVerificationLoading] = useState(false);

  // Get the access token
  const getAccessToken = () => {
    return tokens?.accessToken || tokens?.token || null;
  };

  useEffect(() => {
    loadDashboardData();
    loadVerificationStatus();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);

      const accessToken = getAccessToken();
      if (!accessToken) {
        console.log('No access token found');
        return;
      }

      const response = await fetch(`${API_BASE_URL}/users/dashboard`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();
      console.log('Dashboard API Response:', result);

      if (result.success) {
        setDashboardData(result.data);
      } else {
        console.log('Dashboard API failed:', result);
        setDashboardData(getEmptyDashboardData());
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      setDashboardData(getEmptyDashboardData());
    } finally {
      setLoading(false);
    }
  };

  const getEmptyDashboardData = () => ({
    stats: {
      totalEarnings: 0,
      totalConsultations: 0,
      providerConsultationCount: 0,
      clientConsultationCount: 0,
      walletBalance: 0,
      totalSpent: 0,
      notifications: 0,
      profileViews: 0,
    },
    ratingSummary: { average: 0, count: 0 },
    performanceMetrics: {
      consultationRate: 0,
      clientSatisfaction: 0,
      responseTime: 0,
      profileCompletion: 0,
    },
    providerConsultations: [],
    clientConsultations: [],
    userActivity: [],
  });

  const loadVerificationStatus = async () => {
    // Only load verification status for service providers
    if (!user?.isServiceProvider) {
      return;
    }

    try {
      setVerificationLoading(true);
      console.log('🔍 Dashboard: Loading verification status...');

      const response = await apiService.getVerificationStatus();

      if (response.data.success) {
        console.log(
          '✅ Dashboard: Verification status loaded:',
          response.data.data,
        );
        setVerificationData(response.data.data);
      } else {
        console.log(
          '⚠️ Dashboard: Verification status API returned success: false',
        );
      }
    } catch (error) {
      console.error('❌ Dashboard: Error loading verification status:', error);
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
    await Promise.all([loadDashboardData(), loadVerificationStatus()]);
    setRefreshing(false);
  };

  const formatDate = dateString => {
    return new Date(dateString).toLocaleDateString('en-IN');
  };

  const formatCurrency = amount => {
    return `₹${(amount || 0).toLocaleString()}`;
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
        <Text style={styles.headerTitle}>{t('dashboard.dashboard')}</Text>
        <Text style={styles.headerSubtitle}>
          {t('dashboard.welcomeBack')}, {user?.fullName || t('dashboard.user')}!
        </Text>
      </View>

      {/* Status Toggle for Service Providers */}
      <StatusToggle
        size="small"
        showLabel={false}
        style={styles.statusToggle}
      />

      <TouchableOpacity
        style={styles.notificationButton}
        onPress={() => navigation.navigate('NotificationsScreen')}
      >
        <VectorIcon name="notifications" size={24} color="#FFFFFF" />
        {dashboardData?.stats?.notifications > 0 && (
          <View style={styles.notificationBadge}>
            <Text style={styles.notificationBadgeText}>
              {dashboardData.stats.notifications}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );

  const renderMilestoneBanner = () => {
    const stats = dashboardData?.stats || {};
    const providerCount = stats.providerConsultationCount || 0;
    const clientCount = stats.clientConsultationCount || 0;
    const totalCount = providerCount + clientCount;

    if (totalCount === 0) return null;

    return (
      <View style={styles.milestoneBanner}>
        <View style={styles.milestoneContent}>
          <Text style={styles.milestoneEmoji}>🎉</Text>
          <View style={styles.milestoneText}>
            <Text style={styles.milestoneTitle}>
              {t('dashboard.milestoneTitle', { providerCount, clientCount })}
            </Text>
            <Text style={styles.milestoneSubtitle}>
              {t('dashboard.milestoneSubtitle')}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderRoleToggle = () => (
    <View style={styles.roleToggleCard}>
      <Text style={styles.roleToggleTitle}>{t('dashboard.dashboardView')}</Text>
      <Text style={styles.roleToggleSubtitle}>
        {t('dashboard.switchActivities')}
      </Text>

      <View style={styles.roleToggleButtons}>
        <TouchableOpacity
          style={[
            styles.roleButton,
            activeRole === 'provider' && styles.roleButtonProvider,
          ]}
          onPress={() => setActiveRole('provider')}
        >
          <Text style={styles.roleButtonEmoji}>🏢</Text>
          <Text
            style={[
              styles.roleButtonText,
              activeRole === 'provider' && styles.roleButtonTextActive,
            ]}
          >
            {t('dashboard.provider')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.roleButton,
            activeRole === 'both' && styles.roleButtonBoth,
          ]}
          onPress={() => setActiveRole('both')}
        >
          <Text style={styles.roleButtonEmoji}>✨</Text>
          <Text
            style={[
              styles.roleButtonText,
              activeRole === 'both' && styles.roleButtonTextActive,
            ]}
          >
            {t('dashboard.both')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.roleButton,
            activeRole === 'user' && styles.roleButtonUser,
          ]}
          onPress={() => setActiveRole('user')}
        >
          <Text style={styles.roleButtonEmoji}>👤</Text>
          <Text
            style={[
              styles.roleButtonText,
              activeRole === 'user' && styles.roleButtonTextActive,
            ]}
          >
            {t('dashboard.user')}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderStatsGrid = () => {
    const stats = dashboardData?.stats || {};
    const ratingSummary = dashboardData?.ratingSummary || {};

    const statsData = [
      // Provider Stats
      ...(activeRole === 'provider' || activeRole === 'both'
        ? [
            {
              icon: 'trending-up',
              label: t('dashboard.providerEarnings'),
              value: formatCurrency(stats.totalEarnings),
              percentage: Math.min((stats.totalEarnings / 10000) * 100, 100),
              color: COLORS.primary,
              bgColor: '#EBF8FF',
              badge: t('dashboard.provider'),
              change: '+12%',
            },
            {
              icon: 'people',
              label: t('dashboard.consultationsGiven'),
              value: stats.providerConsultationCount || 0,
              percentage: Math.min(
                (stats.providerConsultationCount / 50) * 100,
                100,
              ),
              color: '#10B981',
              bgColor: '#F0FDF4',
              badge: t('dashboard.provider'),
            },
            {
              icon: 'star',
              label: t('dashboard.providerRating'),
              value: `${(ratingSummary.average || 0).toFixed(1)}/5`,
              percentage: ((ratingSummary.average || 0) / 5) * 100,
              color: '#F59E0B',
              bgColor: '#FFFBEB',
              badge: t('dashboard.provider'),
            },
            {
              icon: 'eye',
              label: t('dashboard.profileViews'),
              value: (stats.profileViews || 0).toLocaleString(),
              percentage: Math.min((stats.profileViews / 1000) * 100, 100),
              color: '#14B8A6',
              bgColor: '#F0FDFA',
              badge: t('dashboard.provider'),
            },
          ]
        : []),

      // User Stats
      ...(activeRole === 'user' || activeRole === 'both'
        ? [
            {
              icon: 'wallet',
              label: t('dashboard.walletBalance'),
              value: formatCurrency(stats.walletBalance),
              percentage: Math.min((stats.walletBalance / 5000) * 100, 100),
              color: '#6366F1',
              bgColor: '#EEF2FF',
              badge: t('dashboard.user'),
            },
            {
              icon: 'trending-up',
              label: t('dashboard.totalSpent'),
              value: formatCurrency(stats.totalSpent),
              percentage: Math.min((stats.totalSpent / 1000) * 100, 100),
              color: '#EC4899',
              bgColor: '#FDF2F8',
              badge: t('dashboard.user'),
              change: '+18%',
            },
            {
              icon: 'calendar',
              label: t('dashboard.consultationsTaken'),
              value: stats.clientConsultationCount || 0,
              percentage: Math.min(
                (stats.clientConsultationCount / 30) * 100,
                100,
              ),
              color: '#8B5CF6',
              bgColor: '#F5F3FF',
              badge: t('dashboard.user'),
            },
            {
              icon: 'notifications',
              label: t('dashboard.notifications'),
              value: `${stats.notifications || 0} ${t('dashboard.new')}`,
              percentage: Math.min((stats.notifications / 50) * 100, 100),
              color: '#EF4444',
              bgColor: '#FEF2F2',
              badge: t('dashboard.user'),
            },
          ]
        : []),
    ];

    return (
      <View style={styles.statsGrid}>
        {statsData.map((stat, index) => (
          <View key={index} style={styles.statCard}>
            <View style={styles.statCardHeader}>
              <View
                style={[styles.statIcon, { backgroundColor: stat.bgColor }]}
              >
                <VectorIcon name={stat.icon} size={20} color={stat.color} />
              </View>
              <View style={styles.statBadge}>
                <Text style={[styles.statBadgeText, { color: stat.color }]}>
                  {stat.badge}
                </Text>
              </View>
            </View>

            <Text style={styles.statLabel}>{stat.label}</Text>
            <Text style={styles.statValue}>{stat.value}</Text>

            {stat.change && (
              <View style={styles.statChange}>
                <VectorIcon name="trending-up" size={12} color="#10B981" />
                <Text style={styles.statChangeText}>{stat.change}</Text>
              </View>
            )}

            <View style={styles.statProgress}>
              <CircularProgress
                percentage={Math.round(stat.percentage)}
                size={50}
                strokeWidth={4}
                color={stat.color}
              />
            </View>
          </View>
        ))}
      </View>
    );
  };

  const renderPerformanceMetrics = () => {
    const metrics = dashboardData?.performanceMetrics || {};

    const metricsData = [
      {
        label: t('dashboard.consultationRate'),
        value: metrics.consultationRate || 0,
        color: COLORS.primary,
      },
      {
        label: t('dashboard.clientSatisfaction'),
        value: metrics.clientSatisfaction || 0,
        color: '#6366F1',
      },
      {
        label: t('dashboard.responseTime'),
        value: metrics.responseTime || 0,
        color: '#10B981',
      },
      {
        label: t('dashboard.profileCompletion'),
        value: metrics.profileCompletion || 0,
        color: '#F59E0B',
      },
    ];

    return (
      <View style={styles.performanceCard}>
        <View style={styles.performanceHeader}>
          <Text style={styles.performanceTitle}>{t('dashboard.performanceMetrics')}</Text>
          <VectorIcon name="analytics" size={20} color={COLORS.primary} />
        </View>

        <View style={styles.metricsGrid}>
          {metricsData.map((metric, index) => (
            <View key={index} style={styles.metricItem}>
              <View style={styles.metricHeader}>
                <Text style={styles.metricLabel}>{metric.label}</Text>
                <Text style={styles.metricValue}>{metric.value}%</Text>
              </View>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${metric.value}%`,
                      backgroundColor: metric.color,
                    },
                  ]}
                />
              </View>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderQuickActions = () => {
    const providerActions = [
      {
        icon: 'person',
        title: t('dashboard.manageProfile'),
        subtitle: t('dashboard.updateSkillsAvailability'),
        color: COLORS.primary,
        onPress: () => navigation.navigate('ProviderProfileManagement'),
      },
      {
        icon: 'wallet',
        title: t('dashboard.withdrawFunds'),
        subtitle: t('dashboard.requestWithdrawal'),
        color: '#10B981',
        onPress: () => navigation.navigate('EarningsScreen'),
      },
      {
        icon: 'document',
        title: t('dashboard.uploadDocuments'),
        subtitle: t('dashboard.addCertificates'),
        color: '#6366F1',
        onPress: () => navigation.navigate('DocumentManagement'),
      },
    ];

    const userActions = [
      {
        icon: 'search',
        title: t('dashboard.findExperts'),
        subtitle: t('dashboard.browseConsultants'),
        color: '#8B5CF6',
        onPress: () => navigation.navigate('Tabs', { screen: 'Search' }),
      },
      {
        icon: 'add',
        title: t('dashboard.rechargeWallet'),
        subtitle: t('dashboard.addFundsToWallet'),
        color: '#EC4899',
        onPress: () => navigation.navigate('Wallet'),
      },
      {
        icon: 'time',
        title: t('dashboard.myConsultations'),
        subtitle: t('dashboard.viewConsultationHistory'),
        color: '#14B8A6',
        onPress: () => navigation.navigate('Consultations'),
      },
    ];

    const actions =
      activeRole === 'provider'
        ? providerActions
        : activeRole === 'user'
        ? userActions
        : [...providerActions, ...userActions];

    return (
      <View style={styles.quickActionsCard}>
        <Text style={styles.quickActionsTitle}>{t('dashboard.quickActions')}</Text>
        <View style={styles.quickActionsGrid}>
          {actions.map((action, index) => (
            <TouchableOpacity
              key={index}
              style={styles.quickActionItem}
              onPress={action.onPress}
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

  const renderRecentActivity = () => {
    const consultations =
      activeRole === 'provider'
        ? dashboardData?.providerConsultations || []
        : activeRole === 'user'
        ? dashboardData?.clientConsultations || []
        : [
            ...(dashboardData?.providerConsultations || []),
            ...(dashboardData?.clientConsultations || []),
          ];

    const activity = dashboardData?.userActivity || [];

    return (
      <View style={styles.activitySection}>
        {/* Recent Consultations */}
        {consultations.length > 0 && (
          <View style={styles.activityCard}>
            <View style={styles.activityHeader}>
              <Text style={styles.activityTitle}>{t('dashboard.recentConsultations')}</Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('Consultations')}
              >
                <Text style={styles.viewAllText}>{t('dashboard.viewAll')}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.consultationsList}>
              {consultations.slice(0, 3).map((consultation, index) => (
                <View key={index} style={styles.consultationItem}>
                  <View style={styles.consultationAvatar}>
                    <Text style={styles.consultationAvatarText}>
                      {(
                        consultation.client?.fullName ||
                        consultation.provider?.fullName ||
                        consultation.user?.fullName ||
                        'U'
                      ).charAt(0)}
                    </Text>
                  </View>
                  <View style={styles.consultationInfo}>
                    <Text style={styles.consultationName}>
                      {consultation.client?.fullName ||
                        consultation.provider?.fullName ||
                        consultation.user?.fullName ||
                        'Anonymous'}
                    </Text>
                    <Text style={styles.consultationDate}>
                      {formatDate(consultation.createdAt)}
                    </Text>
                  </View>
                  <View style={styles.consultationAmount}>
                    <Text style={styles.consultationAmountText}>
                      {formatCurrency(
                        consultation.totalAmount || consultation.amount,
                      )}
                    </Text>
                    <VectorIcon
                      name="checkmark-circle"
                      size={16}
                      color="#10B981"
                    />
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Recent Activity */}
        {activity.length > 0 && (
          <View style={styles.activityCard}>
            <View style={styles.activityHeader}>
              <Text style={styles.activityTitle}>Recent Activity</Text>
              <TouchableOpacity onPress={() => navigation.navigate('Wallet')}>
                <Text style={styles.viewAllText}>View All</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.activityList}>
              {activity.slice(0, 3).map((item, index) => (
                <View key={index} style={styles.activityItem}>
                  <View
                    style={[
                      styles.activityIcon,
                      {
                        backgroundColor:
                          item.type === 'earning' ? '#10B981' : COLORS.primary,
                      },
                    ]}
                  >
                    <VectorIcon
                      name={item.type === 'earning' ? 'trending-up' : 'wallet'}
                      size={16}
                      color="#FFFFFF"
                    />
                  </View>
                  <View style={styles.activityInfo}>
                    <Text style={styles.activityDescription}>
                      {item.description || 'Transaction'}
                    </Text>
                    <Text style={styles.activityDate}>
                      {formatDate(item.createdAt)}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.activityAmount,
                      {
                        color: item.type === 'earning' ? '#10B981' : '#EF4444',
                      },
                    ]}
                  >
                    {item.type === 'earning' ? '+' : '-'}
                    {formatCurrency(Math.abs(item.amount || 0))}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </View>
    );
  };

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={styles.container}>
        <AppStatusBar theme="primary" />
        <LoadingSpinner text={t('dashboard.loadingDashboard')} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <AppStatusBar theme="primary" />

      {renderHeader()}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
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
        {renderMilestoneBanner()}
        {renderRoleToggle()}
        {renderStatsGrid()}
        {renderPerformanceMetrics()}
        {renderQuickActions()}
        {renderRecentActivity()}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },

  // Header Styles (Mobile-optimized)
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  backButton: {
    padding: SPACING.sm,
  },
  headerContent: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#FFFFFF',
    opacity: 0.9,
  },
  notificationButton: {
    position: 'relative',
    padding: SPACING.sm,
  },
  notificationBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  statusToggle: {
    marginRight: SPACING.sm,
  },

  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: SPACING.xl,
  },

  // Milestone Banner (Mobile-optimized)
  milestoneBanner: {
    backgroundColor: '#FEF3C7',
    margin: SPACING.md,
    borderRadius: 16,
    padding: SPACING.lg,
    borderWidth: 2,
    borderColor: '#F59E0B',
  },
  milestoneContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  milestoneEmoji: {
    fontSize: 28,
    marginRight: SPACING.md,
  },
  milestoneText: {
    flex: 1,
  },
  milestoneTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#92400E',
    marginBottom: 4,
  },
  milestoneSubtitle: {
    fontSize: 12,
    color: '#A16207',
  },

  // Role Toggle (Mobile-optimized)
  roleToggleCard: {
    backgroundColor: '#FFFFFF',
    margin: SPACING.md,
    borderRadius: 16,
    padding: SPACING.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  roleToggleTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  roleToggleSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
  },
  roleToggleButtons: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 4,
  },
  roleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  roleButtonProvider: {
    backgroundColor: COLORS.primary,
  },
  roleButtonBoth: {
    backgroundColor: '#10B981',
  },
  roleButtonUser: {
    backgroundColor: '#8B5CF6',
  },
  roleButtonEmoji: {
    fontSize: 12,
  },
  roleButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  roleButtonTextActive: {
    color: '#FFFFFF',
  },

  // Stats Grid (Mobile-optimized with circular progress)
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: SPACING.md,
    gap: SPACING.md,
  },
  statCard: {
    width: (screenWidth - SPACING.md * 3) / 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: SPACING.md,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    position: 'relative',
  },
  statCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.sm,
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: '#F3F4F6',
  },
  statBadgeText: {
    fontSize: 8,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  statChange: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: SPACING.xs,
  },
  statChangeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#10B981',
  },
  statProgress: {
    position: 'absolute',
    top: SPACING.md,
    right: SPACING.md,
  },

  // Performance Metrics
  performanceCard: {
    backgroundColor: '#FFFFFF',
    margin: SPACING.md,
    borderRadius: 16,
    padding: SPACING.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  performanceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  performanceTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  metricsGrid: {
    gap: SPACING.md,
  },
  metricItem: {
    marginBottom: SPACING.sm,
  },
  metricHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  metricValue: {
    fontSize: 12,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  progressBar: {
    height: 6,
    backgroundColor: '#F3F4F6',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },

  // Quick Actions
  quickActionsCard: {
    backgroundColor: '#FFFFFF',
    margin: SPACING.md,
    borderRadius: 16,
    padding: SPACING.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  quickActionsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  quickActionItem: {
    width: (screenWidth - SPACING.md * 4 - SPACING.lg * 2) / 2,
    alignItems: 'center',
    padding: SPACING.md,
    borderRadius: 12,
    backgroundColor: '#F8F9FA',
  },
  quickActionIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  quickActionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: 4,
  },
  quickActionSubtitle: {
    fontSize: 10,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },

  // Activity Section
  activitySection: {
    paddingHorizontal: SPACING.md,
    gap: SPACING.md,
  },
  activityCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: SPACING.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  activityTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  viewAllText: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: '600',
  },

  // Consultations List
  consultationsList: {
    gap: SPACING.md,
  },
  consultationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
  },
  consultationAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  consultationAvatarText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  consultationInfo: {
    flex: 1,
  },
  consultationName: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  consultationDate: {
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  consultationAmount: {
    alignItems: 'flex-end',
    gap: 4,
  },
  consultationAmountText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#10B981',
  },

  // Activity List
  activityList: {
    gap: SPACING.md,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
  },
  activityIcon: {
    width: 28,
    height: 28,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.md,
  },
  activityInfo: {
    flex: 1,
  },
  activityDescription: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  activityDate: {
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  activityAmount: {
    fontSize: 12,
    fontWeight: 'bold',
  },
});

export default DashboardScreen;
