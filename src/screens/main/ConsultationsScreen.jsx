import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Modal,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
  CONSULTATION_STATUS,
} from '../../config/constants';
import { getConsultations } from '../../store/actions/consultationActions';
import {
  selectConsultations,
  selectConsultationLoading,
  selectPagination,
} from '../../store/slices/consultationSlice';
import { selectIsGuest, selectUser } from '../../store/slices/authSlice';

// Import components
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Button from '../../components/common/Button';
import VectorIcon from '../../components/common/VectorIcon';
import api from '../../services/api';
import incomingCallService from '../../services/incomingCallService';

const ConsultationsScreen = ({ navigation }) => {
  const dispatch = useDispatch();

  // Selectors
  const consultations = useSelector(selectConsultations) || [];
  const loading = useSelector(selectConsultationLoading);
  const pagination = useSelector(selectPagination) || {
    page: 1,
    hasMore: false,
  };

  const [refreshing, setRefreshing] = useState(false);
  const [selectedTab, setSelectedTab] = useState('all');
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedConsultation, setSelectedConsultation] = useState(null);
  const [viewMode, setViewMode] = useState('provider'); // 'provider' or 'client' - default to provider

  useEffect(() => {
    loadConsultations();
  }, [selectedTab, viewMode]);

  const loadConsultations = async (loadMore = false) => {
    try {
      const params = {
        page: loadMore ? pagination.page + 1 : 1,
        limit: 20,
        role: viewMode, // Add role parameter back
      };

      if (selectedTab !== 'all') {
        params.status = selectedTab;
      }

      dispatch(getConsultations(params));
    } catch (error) {
      console.error('Error loading consultations:', error);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadConsultations();
    setRefreshing(false);
  };

  const handleConsultationPress = consultation => {
    // For completed/cancelled consultations, show details modal
    const displayStatus = getDisplayStatus(consultation);
    if (
      displayStatus === CONSULTATION_STATUS.COMPLETED ||
      displayStatus === CONSULTATION_STATUS.CANCELLED ||
      displayStatus === 'no_answer' ||
      displayStatus === 'missed'
    ) {
      setSelectedConsultation(consultation);
      setShowDetailsModal(true);
      return;
    }

    // For active consultations, handle joining
    if (consultation.status === CONSULTATION_STATUS.ONGOING) {
      navigation.navigate('ConsultationRoom', {
        consultationId: consultation._id,
        providerId: consultation.user?._id,
        providerName: consultation.user?.fullName,
        mode: consultation.type,
        consultationType: consultation.type,
        rate: consultation.rate || 0,
        isIncomingCall: false,
      });
    } else if (
      consultation.status === CONSULTATION_STATUS.PENDING &&
      viewMode === 'provider'
    ) {
      // For pending consultations, show incoming call modal for audio/video
      if (consultation.type === 'audio' || consultation.type === 'video') {
        // Show incoming call modal for pending audio/video calls
        showIncomingCallForConsultation(consultation);
      } else {
        // For chat consultations, show simple approve/reject
        Alert.alert(
          'Chat Consultation Request',
          `${
            consultation.user?.fullName || 'A client'
          } has requested a chat consultation. What would you like to do?`,
          [
            {
              text: 'Reject',
              style: 'destructive',
              onPress: () => handleReject(consultation._id),
            },
            { text: 'Cancel', style: 'cancel' },
            { text: 'Accept', onPress: () => handleApprove(consultation._id) },
          ],
        );
      }
    }
  };

  // Show incoming call modal for pending consultation
  const showIncomingCallForConsultation = consultation => {
    // Create call data similar to socket event
    const callData = {
      consultationId: consultation._id,
      from: consultation.user?._id,
      to: consultation.provider?._id,
      fromName: consultation.user?.fullName || 'Unknown User',
      toName: consultation.provider?.fullName,
      callType: consultation.type,
      rate: consultation.rate || 0,
      amount: consultation.rate || 0,
      clientPhoto: consultation.user?.profilePhoto,
    };

    console.log(
      '📞 Showing incoming call modal for pending consultation:',
      callData,
    );

    // Use the IncomingCallService to show the modal
    incomingCallService.handleIncomingCall(callData);
  };

  const handleApprove = async consultationId => {
    try {
      // Implement approve consultation API call
      const response = await api.put(
        `/consultations/${consultationId}/approve`,
      );
      if (response.data.success) {
        Alert.alert('Success', 'Consultation approved successfully!');
        loadConsultations();
      } else {
        Alert.alert(
          'Error',
          response.data.message || 'Failed to approve consultation',
        );
      }
    } catch (error) {
      console.error('Error approving consultation:', error);
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        'Failed to approve consultation';
      Alert.alert('Error', errorMessage);
    }
  };

  const handleReject = async consultationId => {
    try {
      // Implement reject consultation API call
      const response = await api.put(`/consultations/${consultationId}/reject`);
      if (response.data.success) {
        Alert.alert('Success', 'Consultation rejected successfully');
        loadConsultations();
      } else {
        Alert.alert(
          'Error',
          response.data.message || 'Failed to reject consultation',
        );
      }
    } catch (error) {
      console.error('Error rejecting consultation:', error);
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        'Failed to reject consultation';
      Alert.alert('Error', errorMessage);
    }
  };

  const getStatusColor = consultation => {
    const displayStatus = getDisplayStatus(consultation);

    switch (displayStatus) {
      case CONSULTATION_STATUS.ONGOING:
        return COLORS.success;
      case CONSULTATION_STATUS.COMPLETED:
        return COLORS.primary;
      case CONSULTATION_STATUS.CANCELLED:
        return COLORS.error;
      case CONSULTATION_STATUS.PENDING:
        return COLORS.warning;
      case 'no_answer':
        return COLORS.purple || '#8B5CF6';
      case 'missed':
        return COLORS.pink || '#EC4899';
      default:
        return COLORS.textSecondary;
    }
  };

  const formatDuration = duration => {
    if (!duration) return 'N/A';
    const minutes = Math.floor(duration / 60);
    const seconds = duration % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  // Filter consultations based on view mode - EXCLUDE CHAT CONSULTATIONS
  const filteredConsultations = consultations.filter(consultation => {
    // CRITICAL FIX: Only show audio/video consultations, NOT chat
    // Chat should be handled by ChatScreen for direct messaging
    if (consultation.type === 'chat') {
      return false; // Don't show chat consultations here
    }

    // Only show audio and video consultations
    return consultation.type === 'audio' || consultation.type === 'video';
  });

  // Calculate stats - EXCLUDE CHAT CONSULTATIONS
  const audioVideoConsultations = consultations.filter(
    c => c.type === 'audio' || c.type === 'video',
  );
  const stats = {
    total: audioVideoConsultations.length, // Only count audio/video
    pending: audioVideoConsultations.filter(c => c.status === 'pending').length,
    ongoing: audioVideoConsultations.filter(c => c.status === 'ongoing').length,
    completed: audioVideoConsultations.filter(c => c.status === 'completed')
      .length,
    // Type-based stats - only audio/video
    chat: 0, // Don't count chat consultations here
    audio: audioVideoConsultations.filter(c => c.type === 'audio').length,
    video: audioVideoConsultations.filter(c => c.type === 'video').length,
  };

  const renderStatsCards = () => (
    <View style={styles.statsContainer}>
      <View style={styles.statsCard}>
        <View style={[styles.statsIcon, { backgroundColor: '#7C3AED20' }]}>
          <VectorIcon name="mic" size={18} color="#7C3AED" />
        </View>
        <Text style={styles.statsNumber}>{stats.audio}</Text>
        <Text style={styles.statsLabel}>Audio</Text>
      </View>

      <View style={styles.statsCard}>
        <View style={[styles.statsIcon, { backgroundColor: '#DC262620' }]}>
          <VectorIcon name="videocam" size={18} color="#DC2626" />
        </View>
        <Text style={styles.statsNumber}>{stats.video}</Text>
        <Text style={styles.statsLabel}>Video</Text>
      </View>

      <View style={styles.statsCard}>
        <View
          style={[styles.statsIcon, { backgroundColor: COLORS.primary + '20' }]}
        >
          <VectorIcon name="analytics" size={18} color={COLORS.primary} />
        </View>
        <Text style={styles.statsNumber}>{stats.total}</Text>
        <Text style={styles.statsLabel}>Total</Text>
      </View>

      <View style={styles.statsCard}>
        <View style={[styles.statsIcon, { backgroundColor: '#10B98120' }]}>
          <VectorIcon name="checkmark-circle" size={18} color="#10B981" />
        </View>
        <Text style={styles.statsNumber}>{stats.completed}</Text>
        <Text style={styles.statsLabel}>Completed</Text>
      </View>
    </View>
  );

  const renderSimpleHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerContent}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>
            {viewMode === 'provider'
              ? 'Provider Consultations'
              : 'My Consultations'}
          </Text>
          <Text style={styles.headerSubtitle}>
            {viewMode === 'provider'
              ? 'Manage client requests'
              : 'Your consultation history'}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.refreshButton}
          onPress={handleRefresh}
          disabled={refreshing}
        >
          <View style={styles.refreshButtonContent}>
            <VectorIcon name="refresh" size={16} color={COLORS.primary} />
          </View>
        </TouchableOpacity>
      </View>

      {/* Compact View Mode Toggle */}
      <View style={styles.viewModeToggle}>
        <TouchableOpacity
          style={[
            styles.toggleButton,
            viewMode === 'provider' && styles.activeToggle,
          ]}
          onPress={() => setViewMode('provider')}
        >
          <Text
            style={[
              styles.toggleText,
              viewMode === 'provider' && styles.activeToggleText,
            ]}
          >
            As Provider
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.toggleButton,
            viewMode === 'client' && styles.activeToggle,
          ]}
          onPress={() => setViewMode('client')}
        >
          <Text
            style={[
              styles.toggleText,
              viewMode === 'client' && styles.activeToggleText,
            ]}
          >
            As Client
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderTabBar = () => {
    const tabs = [
      { key: 'all', label: 'All' },
      { key: 'pending', label: 'Pending' },
      { key: 'ongoing', label: 'Ongoing' },
      { key: 'completed', label: 'Completed' },
    ];

    return (
      <View style={styles.tabBar}>
        {tabs.map(tab => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, selectedTab === tab.key && styles.activeTab]}
            onPress={() => setSelectedTab(tab.key)}
          >
            <Text
              style={[
                styles.tabText,
                selectedTab === tab.key && styles.activeTabText,
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  const renderConsultationItem = ({ item }) => {
    const otherParty = viewMode === 'provider' ? item.user : item.provider;

    return (
      <TouchableOpacity
        style={styles.consultationItem}
        onPress={() => handleConsultationPress(item)}
      >
        <View style={styles.consultationRow}>
          {/* Small Avatar with type indicator */}
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {(otherParty?.fullName || otherParty?.name || 'U')
                  .charAt(0)
                  .toUpperCase()}
              </Text>
            </View>
            {/* Tiny type indicator */}
            <View
              style={[
                styles.typeIndicator,
                { backgroundColor: getTypeColor(item.type) },
              ]}
            >
              {getTypeIcon(item.type)}
            </View>
          </View>

          {/* Compact Consultation Info */}
          <View style={styles.consultationInfo}>
            <View style={styles.consultationHeader}>
              <Text style={styles.participantName} numberOfLines={1}>
                {otherParty?.fullName || otherParty?.name || 'Unknown'}
              </Text>
              <Text style={styles.dateText}>
                {new Date(item.createdAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                })}
              </Text>
            </View>

            <View style={styles.bottomRow}>
              <View style={styles.leftInfo}>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: getStatusColor(item) + '20' },
                  ]}
                >
                  <Text
                    style={[styles.statusText, { color: getStatusColor(item) }]}
                  >
                    {getStatusText(item.status)}
                  </Text>
                </View>
                <Text style={styles.serviceText}>
                  {item.type.charAt(0).toUpperCase() + item.type.slice(1)}
                </Text>
              </View>

              {item.totalAmount > 0 && (
                <Text style={styles.amountText}>₹{item.totalAmount}</Text>
              )}
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const getTypeColor = type => {
    switch (type) {
      case 'video':
        return '#DC2626';
      case 'audio':
        return '#7C3AED';
      case 'chat':
        return '#2563EB';
      default:
        return COLORS.textSecondary;
    }
  };

  const getTypeIcon = type => {
    switch (type) {
      case 'video':
        return <VectorIcon name="videocam" size={8} color="#FFFFFF" />;
      case 'audio':
        return <VectorIcon name="mic" size={8} color="#FFFFFF" />;
      case 'chat':
        return <VectorIcon name="chatbubble" size={8} color="#FFFFFF" />;
      default:
        return <VectorIcon name="chatbubble" size={8} color="#FFFFFF" />;
    }
  };

  const getStatusText = status => {
    switch (status) {
      case 'pending':
        return 'Pending';
      case 'ongoing':
        return 'Ongoing';
      case 'completed':
        return 'Completed';
      case 'cancelled':
        return 'Cancelled';
      case 'no_answer':
        return 'No Answer';
      case 'missed':
        return 'Missed';
      default:
        return status.charAt(0).toUpperCase() + status.slice(1);
    }
  };

  // Helper function to determine display status (fixes auto-cancelled calls showing as completed)
  const getDisplayStatus = consultation => {
    // Check if this is likely an auto-cancelled call that shows as completed with system_error
    if (
      consultation.status === 'completed' &&
      consultation.endReason === 'system_error' &&
      consultation.duration === 0 &&
      consultation.totalAmount === 0 &&
      consultation.createdAt &&
      consultation.endTime
    ) {
      // Check if ended within timeout period (65 seconds buffer)
      const createdAt = new Date(consultation.createdAt);
      const endedAt = new Date(consultation.endTime);
      const durationSeconds = (endedAt - createdAt) / 1000;

      if (durationSeconds <= 65) {
        console.log(
          `🔧 Auto-cancelled call detected (${durationSeconds}s), displaying as 'No Answer'`,
        );
        return 'no_answer'; // Display as "No Answer" instead of "Completed"
      }
    }

    return consultation.status; // Use original status
  };

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <VectorIcon name="analytics" size={48} color={COLORS.textSecondary} />
      <Text style={styles.emptyStateTitle}>
        No {selectedTab === 'all' ? '' : selectedTab} consultations
      </Text>
      <Text style={styles.emptyStateSubtitle}>
        {viewMode === 'provider'
          ? selectedTab === 'pending'
            ? 'No pending audio/video consultation requests'
            : selectedTab === 'ongoing'
            ? 'No active audio/video consultations'
            : selectedTab === 'completed'
            ? 'No completed audio/video consultations yet'
            : 'Audio/video consultation requests from clients will appear here. Chat messages are in the Chat tab.'
          : selectedTab === 'ongoing'
          ? 'You have no active audio/video consultations'
          : selectedTab === 'completed'
          ? 'Your completed audio/video consultations will appear here'
          : selectedTab === 'pending'
          ? 'No pending audio/video consultation requests'
          : 'Your audio/video consultation history will appear here. For chat messages, check the Chat tab.'}
      </Text>

      {selectedTab === 'all' && viewMode === 'provider' && (
        <Button
          title="Find Clients"
          onPress={() => navigation.navigate('Home')}
          style={styles.findExpertsButton}
        />
      )}
    </View>
  );

  const renderDetailsModal = () => (
    <Modal
      visible={showDetailsModal}
      animationType="slide"
      transparent={true}
      onRequestClose={() => setShowDetailsModal(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Consultation Details</Text>
            <TouchableOpacity
              onPress={() => setShowDetailsModal(false)}
              style={styles.closeButton}
            >
              <VectorIcon name="x" size={24} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          {selectedConsultation && (
            <ScrollView style={styles.modalBody}>
              {/* Client/Provider Info */}
              <View style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>
                  {viewMode === 'provider'
                    ? 'Client Information'
                    : 'Provider Information'}
                </Text>
                <View style={styles.modalRow}>
                  <Text style={styles.modalLabel}>Name:</Text>
                  <Text style={styles.modalValue}>
                    {viewMode === 'provider'
                      ? selectedConsultation.user?.fullName || 'Unknown'
                      : selectedConsultation.provider?.fullName || 'Unknown'}
                  </Text>
                </View>
              </View>

              {/* Consultation Info */}
              <View style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>
                  Consultation Information
                </Text>
                <View style={styles.modalRow}>
                  <Text style={styles.modalLabel}>Type:</Text>
                  <Text style={styles.modalValue}>
                    {selectedConsultation.type}
                  </Text>
                </View>
                <View style={styles.modalRow}>
                  <Text style={styles.modalLabel}>Status:</Text>
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor:
                          getStatusColor(selectedConsultation) + '20',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        { color: getStatusColor(selectedConsultation) },
                      ]}
                    >
                      {getStatusText(getDisplayStatus(selectedConsultation))}
                    </Text>
                  </View>
                </View>
                <View style={styles.modalRow}>
                  <Text style={styles.modalLabel}>Amount:</Text>
                  <Text style={styles.modalValue}>
                    ₹{selectedConsultation.totalAmount || 0}
                  </Text>
                </View>
              </View>

              {/* Timing Info */}
              <View style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>Timing Information</Text>
                <View style={styles.modalRow}>
                  <Text style={styles.modalLabel}>Started:</Text>
                  <Text style={styles.modalValue}>
                    {new Date(selectedConsultation.createdAt).toLocaleString()}
                  </Text>
                </View>
                {selectedConsultation.endTime && (
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLabel}>Ended:</Text>
                    <Text style={styles.modalValue}>
                      {new Date(selectedConsultation.endTime).toLocaleString()}
                    </Text>
                  </View>
                )}
                {selectedConsultation.duration && (
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLabel}>Duration:</Text>
                    <Text style={styles.modalValue}>
                      {formatDuration(selectedConsultation.duration)}
                    </Text>
                  </View>
                )}
              </View>

              {/* Rating Info */}
              {selectedConsultation.rating && (
                <View style={styles.modalSection}>
                  <Text style={styles.modalSectionTitle}>Client Feedback</Text>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLabel}>Rating:</Text>
                    <Text style={styles.modalValue}>
                      {selectedConsultation.rating.stars}/5 Stars
                    </Text>
                  </View>
                  {selectedConsultation.rating.review && (
                    <View style={styles.modalRow}>
                      <Text style={styles.modalLabel}>Review:</Text>
                      <Text style={styles.modalValue}>
                        "{selectedConsultation.rating.review}"
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </ScrollView>
          )}

          <View style={styles.modalFooter}>
            <Button
              title="Close"
              onPress={() => setShowDetailsModal(false)}
              variant="outline"
              style={styles.modalCloseButton}
            />
          </View>
        </View>
      </View>
    </Modal>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {renderSimpleHeader()}
      {renderStatsCards()}
      {renderTabBar()}

      <View style={styles.content}>
        {loading && (filteredConsultations?.length || 0) === 0 ? (
          <LoadingSpinner text="Loading consultations..." />
        ) : (filteredConsultations?.length || 0) === 0 ? (
          renderEmptyState()
        ) : (
          <FlatList
            data={filteredConsultations}
            renderItem={renderConsultationItem}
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
              if (pagination.hasMore && !loading) {
                loadConsultations(true);
              }
            }}
            onEndReachedThreshold={0.1}
            ListFooterComponent={() => {
              if (loading && (filteredConsultations?.length || 0) > 0) {
                return <LoadingSpinner text="Loading more..." />;
              }
              return null;
            }}
          />
        )}
      </View>

      {renderDetailsModal()}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
  },
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  headerSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  refreshButton: {
    backgroundColor: COLORS.primary + '10',
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.primary + '20',
  },
  refreshButtonContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Stats Cards
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  statsCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    marginHorizontal: SPACING.xs,
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.md,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  statsIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  statsNumber: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  statsLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },

  // Compact View Mode Toggle
  viewModeToggle: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: BORDER_RADIUS.lg,
    padding: 2,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
  },
  activeToggle: {
    backgroundColor: COLORS.primary,
  },
  toggleText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  activeToggleText: {
    color: COLORS.surface,
    fontWeight: '600',
  },

  // Tab Bar
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  tab: {
    flex: 1,
    paddingVertical: SPACING.sm,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: COLORS.primary,
  },
  tabText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  activeTabText: {
    color: COLORS.primary,
    fontWeight: '600',
  },

  content: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
  },

  // Compact Consultation Item
  consultationItem: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.sm,
    marginTop: SPACING.sm,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  consultationRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'relative',
    marginRight: SPACING.sm,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  typeIndicator: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 14,
    height: 14,
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.surface,
  },
  consultationInfo: {
    flex: 1,
  },
  consultationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  participantName: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    flex: 1,
  },
  dateText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  leftInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: SPACING.xs,
    paddingVertical: 2,
    borderRadius: BORDER_RADIUS.sm,
    marginRight: SPACING.xs,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
  },
  serviceText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  amountText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: '#059669',
  },

  // Empty State
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  emptyStateTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
    marginTop: SPACING.md,
  },
  emptyStateSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.md,
  },
  findExpertsButton: {
    minWidth: 120,
  },

  // Modal (keep existing modal styles)
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.xl,
    width: '100%',
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  modalTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  closeButton: {
    padding: SPACING.sm,
  },
  modalBody: {
    padding: SPACING.lg,
  },
  modalSection: {
    marginBottom: SPACING.lg,
  },
  modalSectionTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  modalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  modalLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  modalValue: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '500',
    color: COLORS.textPrimary,
    flex: 1,
    textAlign: 'right',
  },
  modalFooter: {
    padding: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  modalCloseButton: {
    width: '100%',
  },
});

export default ConsultationsScreen;
