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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigation } from '@react-navigation/native';
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS } from '../../config/constants';
import { selectUser, selectTokens, logout } from '../../store/slices/authSlice';
import VectorIcon from '../../components/common/VectorIcon';
import { API_BASE_URL } from '../../config/api';

const ProfileScreen = () => {
  // Fixed React Native cache issue - ProfileScreen v2.0
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const user = useSelector(selectUser);
  const tokens = useSelector(selectTokens);
  
  const [refreshing, setRefreshing] = useState(false);
  const [dashboardData, setDashboardData] = useState(null);
  
  // Profile data state (read-only)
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
  }, [user]);

  const loadDashboardData = async () => {
    try {
      const accessToken = getAccessToken();
      if (!accessToken) return;

      const response = await fetch(`${API_BASE_URL}/users/dashboard`, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });
      
      const result = await response.json();
      if (result.success) {
        setDashboardData(result.data);
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  const formatCurrency = (amount) => {
    return `₹${(amount || 0).toLocaleString()}`;
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: () => {
            dispatch(logout());
            // Navigation will be handled automatically by AppNavigator
          },
        },
      ]
    );
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerContent}>
        <Text style={styles.headerTitle}>Profile Dashboard</Text>
        <Text style={styles.headerSubtitle}>Manage your professional profile</Text>
      </View>
      <TouchableOpacity
        style={styles.refreshButton}
        onPress={onRefresh}
      >
        <VectorIcon name="refresh" size={24} color={COLORS.primary} />
      </TouchableOpacity>
    </View>
  );

  const renderProfileSummary = () => (
    <View style={styles.section}>
      <View style={styles.profileSummaryCard}>
        <View style={styles.profilePhotoSection}>
          <View style={styles.photoDisplay}>
            {profileData.profilePhoto ? (
              <Image source={{ uri: profileData.profilePhoto }} style={styles.profilePhoto} />
            ) : (
              <View style={styles.photoPlaceholder}>
                <VectorIcon name="person" size={32} color={COLORS.textSecondary} />
              </View>
            )}
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{profileData.fullName || 'Your Name'}</Text>
            <Text style={styles.profileProfession}>{profileData.profession || 'Add your profession'}</Text>
            {user?.isServiceProvider && (
              <View style={styles.ratingContainer}>
                <VectorIcon name="star" size={16} color="#FFD700" />
                <Text style={styles.ratingText}>
                  {dashboardData?.ratingSummary?.average?.toFixed(1) || '0.0'} 
                  ({dashboardData?.ratingSummary?.count || 0} reviews)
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

  const renderQuickActions = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Quick Actions</Text>
      
      <View style={styles.actionGrid}>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => navigation.navigate('ProviderProfileManagement')}
        >
          <View style={[styles.actionIcon, { backgroundColor: '#2563EB20' }]}>
            <VectorIcon name="settings" size={24} color="#2563EB" />
          </View>
          <Text style={styles.actionTitle}>Provider Settings</Text>
          <Text style={styles.actionDescription}>
            Manage rates, availability, and services
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => navigation.navigate('DocumentManagement')}
        >
          <View style={[styles.actionIcon, { backgroundColor: '#7C3AED20' }]}>
            <VectorIcon name="document" size={24} color="#7C3AED" />
          </View>
          <Text style={styles.actionTitle}>Documents</Text>
          <Text style={styles.actionDescription}>
            Upload and manage certificates
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => navigation.navigate('EarningsScreen')}
        >
          <View style={[styles.actionIcon, { backgroundColor: '#059B6820' }]}>
            <VectorIcon name="trending-up" size={24} color="#059B68" />
          </View>
          <Text style={styles.actionTitle}>Earnings</Text>
          <Text style={styles.actionDescription}>
            Track income and withdrawals
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => navigation.navigate('ReviewsScreen')}
        >
          <View style={[styles.actionIcon, { backgroundColor: '#DC262620' }]}>
            <VectorIcon name="star" size={24} color="#DC2626" />
          </View>
          <Text style={styles.actionTitle}>Reviews</Text>
          <Text style={styles.actionDescription}>
            Manage client feedback
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderPerformanceMetrics = () => {
    if (!user?.isServiceProvider || !dashboardData?.performanceMetrics) return null;

    const metrics = dashboardData.performanceMetrics;
    
    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Performance Overview</Text>
        
        <View style={styles.metricsGrid}>
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <VectorIcon name="checkmark-circle" size={20} color={COLORS.success} />
              <Text style={styles.metricValue}>{metrics.consultationRate || 0}%</Text>
            </View>
            <Text style={styles.metricLabel}>Success Rate</Text>
          </View>
          
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <VectorIcon name="happy" size={20} color={COLORS.primary} />
              <Text style={styles.metricValue}>{metrics.clientSatisfaction || 0}%</Text>
            </View>
            <Text style={styles.metricLabel}>Satisfaction</Text>
          </View>
          
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <VectorIcon name="time" size={20} color={COLORS.warning} />
              <Text style={styles.metricValue}>{metrics.responseTime || 0}%</Text>
            </View>
            <Text style={styles.metricLabel}>Response Time</Text>
          </View>
          
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <VectorIcon name="person" size={20} color={COLORS.secondary} />
              <Text style={styles.metricValue}>{metrics.profileCompletion || 0}%</Text>
            </View>
            <Text style={styles.metricLabel}>Profile Complete</Text>
          </View>
        </View>
      </View>
    );
  };
  const renderProfileDetails = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Profile Information</Text>
      
      <View style={styles.detailsContainer}>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>Full Name</Text>
          <Text style={styles.detailValue}>{profileData.fullName || 'Not provided'}</Text>
        </View>

        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>Profession</Text>
          <Text style={styles.detailValue}>{profileData.profession || 'Not provided'}</Text>
        </View>

        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>Bio</Text>
          <Text style={styles.detailValue}>{profileData.bio || 'No bio added yet'}</Text>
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
            color={profileData.consultationModes?.chat ? "#2563EB" : "#9CA3AF"} 
          />
          <View style={styles.serviceInfo}>
            <Text style={styles.serviceLabel}>Chat Consultation</Text>
            <Text style={[
              styles.serviceStatus,
              { color: profileData.consultationModes?.chat ? COLORS.success : COLORS.textSecondary }
            ]}>
              {profileData.consultationModes?.chat ? 'Available' : 'Not Available'}
            </Text>
          </View>
        </View>

        <View style={styles.serviceItem}>
          <VectorIcon 
            name="mic" 
            size={20} 
            color={profileData.consultationModes?.audio ? "#7C3AED" : "#9CA3AF"} 
          />
          <View style={styles.serviceInfo}>
            <Text style={styles.serviceLabel}>Audio Calls</Text>
            <Text style={[
              styles.serviceStatus,
              { color: profileData.consultationModes?.audio ? COLORS.success : COLORS.textSecondary }
            ]}>
              {profileData.consultationModes?.audio ? 'Available' : 'Not Available'}
            </Text>
          </View>
        </View>

        <View style={styles.serviceItem}>
          <VectorIcon 
            name="videocam" 
            size={20} 
            color={profileData.consultationModes?.video ? "#DC2626" : "#9CA3AF"} 
          />
          <View style={styles.serviceInfo}>
            <Text style={styles.serviceLabel}>Video Calls</Text>
            <Text style={[
              styles.serviceStatus,
              { color: profileData.consultationModes?.video ? COLORS.success : COLORS.textSecondary }
            ]}>
              {profileData.consultationModes?.video ? 'Available' : 'Not Available'}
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
              {profileData.isProfileVisible ? 'Public - Visible to everyone' : 'Private - Hidden from search'}
            </Text>
          </View>
        </View>

        {user?.isServiceProvider && (
          <View style={styles.settingItem}>
            <VectorIcon name="shield-checkmark" size={20} color={COLORS.success} />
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

        <TouchableOpacity 
          style={styles.logoutButton}
          onPress={handleLogout}
        >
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
        {renderProfileSummary()}
        {renderQuickActions()}
        {renderPerformanceMetrics()}
        {renderProfileDetails()}
        {renderSkillsDisplay()}
        {renderConsultationModesDisplay()}
        {renderProfileSettings()}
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
    justifyContent: 'space-between',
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
  refreshButton: {
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.primary + '10',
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
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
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
  
  // Quick Actions
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  actionCard: {
    width: '48%',
    backgroundColor: '#F8F9FA',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  actionTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  actionDescription: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 18,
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
});

export default ProfileScreen;