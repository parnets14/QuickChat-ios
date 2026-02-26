import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import VectorIcon from '../common/VectorIcon';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import api, { fixImageUrl } from '../../services/api';
import chatSocketService from '../../services/chatSocket';

// Ensure all required colors are defined with fallbacks
const safeColors = {
  textSecondary: COLORS?.textSecondary || '#6b7280',
  surface: COLORS?.surface || '#FFFFFF',
  primary: COLORS?.primary || '#0966FF',
  warning: COLORS?.warning || '#f59e0b',
  textPrimary: COLORS?.textPrimary || '#1f2937',
  ...COLORS,
};

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const CallRequestModal = ({
  visible,
  provider,
  callType,
  onClose,
  onCallStarted,
}) => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [isFirstTime, setIsFirstTime] = useState(false);
  const [checkingFirstTime, setCheckingFirstTime] = useState(true);
  const [walletBalance, setWalletBalance] = useState(null);
  const [checkingWallet, setCheckingWallet] = useState(true);
  const [walletError, setWalletError] = useState(null);
  const [isBlocked, setIsBlocked] = useState(false);
  const [isBlockedByMe, setIsBlockedByMe] = useState(false);
  const [isBlockedByThem, setIsBlockedByThem] = useState(false);
  const [checkingBlockStatus, setCheckingBlockStatus] = useState(true);

  // Responsive dimensions
  const [screenDimensions, setScreenDimensions] = useState(Dimensions.get('window'));
  
  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      setScreenDimensions(window);
    });
    return () => subscription?.remove();
  }, []);

  const isSmallScreen = screenDimensions.width < 375 || screenDimensions.height < 667;
  const isMediumScreen = screenDimensions.width >= 375 && screenDimensions.width < 414;

  // Ensure callType is always a valid string
  const safeCallType = String(callType || 'audio').toLowerCase();

  // Get call rate - ensure it's always a valid finite number
  const rawCallRate =
    provider?.rates?.perMinute?.audioVideo ||
    provider?.rates?.perMinute?.[safeCallType] ||
    provider?.rates?.[safeCallType] ||
    0;

  const callRate = Number(rawCallRate);
  const safeCallRate =
    !isNaN(callRate) && isFinite(callRate) && callRate >= 0 ? callRate : 0;

  // Ensure provider data is safe for text rendering
  const safeProviderName = (() => {
    const rawName = provider?.fullName || provider?.name;
    if (rawName === null || rawName === undefined) return 'Provider';
    const stringName = String(rawName);
    if (
      stringName === '[object Object]' ||
      stringName === 'false' ||
      stringName === 'true'
    ) {
      return 'Provider';
    }
    return stringName || 'Provider';
  })();

  const safeProviderProfession = (() => {
    const rawProfession = provider?.profession;
    if (rawProfession === null || rawProfession === undefined)
      return 'Healthcare Professional';
    const stringProfession = String(rawProfession);
    if (
      stringProfession === '[object Object]' ||
      stringProfession === 'false' ||
      stringProfession === 'true'
    ) {
      return 'Healthcare Professional';
    }
    return stringProfession || 'Healthcare Professional';
  })();

  const isFreeCall = safeCallRate === 0;

  // Calculate max talk time
  const maxTalkTimeMinutes = walletBalance && safeCallRate > 0 
    ? Math.floor(walletBalance / safeCallRate) 
    : 0;

  const hasInsufficientBalance = !isFreeCall && walletBalance !== null && walletBalance < safeCallRate;

  useEffect(() => {
    if (visible && provider) {
      checkBlockStatus();
      if (safeCallRate > 0) {
        checkFirstTimeStatus();
        checkWalletBalance();
      } else {
        setCheckingFirstTime(false);
        setCheckingWallet(false);
      }
    }
  }, [visible, provider, safeCallRate]);

  const checkBlockStatus = async () => {
    try {
      setCheckingBlockStatus(true);
      const response = await api.get(`/users/block/check/${provider._id}`);
      const data = response.data?.data;
      if (data) {
        setIsBlocked(data.isBlocked || false);
        setIsBlockedByMe(data.isBlockedByMe || false);
        setIsBlockedByThem(data.isBlockedByThem || false);
      }
    } catch (error) {
      console.error('Error checking block status:', error);
      setIsBlocked(false);
      setIsBlockedByMe(false);
      setIsBlockedByThem(false);
    } finally {
      setCheckingBlockStatus(false);
    }
  };

  const checkWalletBalance = async () => {
    try {
      setCheckingWallet(true);
      setWalletError(null);
      const walletResponse = await api.get('/wallet/balance');
      const balance = walletResponse.data?.data?.walletBalance || 0;
      setWalletBalance(balance);
      console.log('💰 Wallet balance:', balance);
    } catch (error) {
      console.error('Error checking wallet balance:', error);
      setWalletError('Failed to check wallet balance');
      setWalletBalance(0);
    } finally {
      setCheckingWallet(false);
    }
  };

  const checkFirstTimeStatus = async () => {
    try {
      setCheckingFirstTime(true);
      const response = await api.get(`/free-minute/check/${provider._id}`);
      const firstTimeStatus = response.data?.data?.isFirstTime || false;
      setIsFirstTime(firstTimeStatus);
      console.log('🆓 First-time status:', firstTimeStatus);
    } catch (error) {
      console.error('Error checking first-time status:', error);
      setIsFirstTime(false);
    } finally {
      setCheckingFirstTime(false);
    }
  };

  const handleStartCall = async () => {
    try {
      setLoading(true);

      // If insufficient balance, navigate to wallet
      if (hasInsufficientBalance) {
        onClose();
        // Parent component will handle navigation to wallet
        Alert.alert(
          t('callComponents.addMoneyToWallet'),
          t('callComponents.needMoneyForCall', { amount: safeCallRate }),
          [
            { text: t('callComponents.cancel'), style: 'cancel' },
            {
              text: t('callComponents.goToWallet'),
              onPress: () => {
                // Navigation will be handled by parent
              },
            },
          ],
        );
        return;
      }

      // Proceed with call
      await proceedWithCall();
    } catch (error) {
      console.error('❌ Error starting call:', error);
      Alert.alert(
        t('callComponents.callFailed'),
        error.response?.data?.message ||
          error.message ||
          t('callComponents.failedToStartCall'),
        [{ text: t('callComponents.ok') }],
      );
    } finally {
      setLoading(false);
    }
  };

  const proceedWithCall = async () => {
    try {
      // Step 2: Check if user is already in a call (like web app)
      try {
        const ongoingConsultations = await api.get('/billing/ongoing');
        if (
          ongoingConsultations.data.data &&
          ongoingConsultations.data.data.length > 0
        ) {
          Alert.alert(
            t('callComponents.callAlreadyInProgress'),
            t('callComponents.endCurrentCallFirst'),
            [
              { text: t('callComponents.ok'), style: 'default' },
              {
                text: t('callComponents.viewCurrentCall'),
                onPress: () => {
                  onClose();
                  // Navigate to consultations screen
                },
              },
            ],
          );
          return;
        }
      } catch (error) {
        console.log('⚠️ Billing check failed, continuing...');
      }

      // Step 3: Start consultation with billing system (like web app)
      console.log('🚀 Starting consultation with billing system...', {
        providerId: provider._id,
        consultationType: safeCallType,
        rate: safeCallRate,
        isFree: isFreeCall,
        isFirstTime,
      });

      const consultationData = {
        providerId: provider._id,
        consultationType: safeCallType,
      };

      console.log('📞 Creating consultation via billing:', consultationData);
      const response = await api.post('/billing/start', consultationData);

      if (response.data.success) {
        const consultation = response.data.data;
        console.log(
          '✅ Consultation created via billing:',
          consultation.consultationId,
        );

        // Step 4: Send ring notification to provider via socket (like web app)
        await sendRingNotification(consultation);

        // Step 5: Navigate to consultation room with proper billing params
        const consultationParams = {
          consultationId: consultation.consultationId,
          providerId: provider._id,
          providerName: safeProviderName,
          mode: safeCallType,
          consultationType: safeCallType,
          rate: safeCallRate,
          free: isFreeCall,
          isFirstTime,
          isIncomingCall: false,
          // Add billing-specific params to match web app
          billingActive: !isFreeCall,
          perMinuteRate: safeCallRate,
        };

        console.log(
          '🚀 Starting call with enhanced billing params:',
          consultationParams,
        );
        onCallStarted(consultationParams);
        onClose();
      } else {
        throw new Error(
          response.data.message || 'Failed to create consultation via billing',
        );
      }
    } catch (error) {
      console.error('❌ Error in proceedWithCall:', error);
      throw error;
    }
  };

  const sendRingNotification = async consultation => {
    try {
      const socket = chatSocketService.getSocket();
      if (socket && socket.connected) {
        console.log(
          '📞 Sending ring notification to provider (like web app)...',
        );

        // Send ring notification like web app
        socket.emit('consultation:ring', {
          consultationId: consultation.consultationId,
        });

        console.log('✅ Ring notification sent');
      } else {
        console.warn('⚠️ Socket not connected, notification may not be sent');
      }
    } catch (error) {
      console.error('❌ Error sending ring notification:', error);
    }
  };

  if (!visible || !provider) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={[
          styles.modalContainer,
          isSmallScreen && styles.modalContainerSmall,
          { maxHeight: screenDimensions.height * 0.9 }
        ]}>
          {/* Header */}
          <View style={[
            styles.header,
            isSmallScreen && styles.headerSmall
          ]}>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <VectorIcon
                name="close"
                size={isSmallScreen ? 20 : 24}
                color={safeColors.textSecondary}
              />
            </TouchableOpacity>
          </View>

          {/* Provider Info */}
          <View style={[
            styles.providerInfo,
            isSmallScreen && styles.providerInfoSmall
          ]}>
            <View style={[
              styles.avatarContainer,
              isSmallScreen && styles.avatarContainerSmall
            ]}>
              {(() => {
                const validImageUrl = fixImageUrl(provider?.profilePhoto);
                return validImageUrl ? (
                  <Image
                    source={{ uri: validImageUrl }}
                    style={[
                      styles.avatar,
                      isSmallScreen && styles.avatarSmall
                    ]}
                    onError={(error) => {
                      console.log('❌ Image failed to load in CallRequestModal:', {
                        url: validImageUrl,
                        error: error.nativeEvent.error,
                        provider: safeProviderName,
                      });
                    }}
                  />
                ) : (
                  <View style={[
                    styles.avatarPlaceholder,
                    isSmallScreen && styles.avatarPlaceholderSmall
                  ]}>
                    <VectorIcon
                      name="person"
                      size={isSmallScreen ? 32 : 40}
                      color={safeColors.surface}
                    />
                  </View>
                );
              })()}
            </View>

            <Text style={[
              styles.providerName,
              isSmallScreen && styles.providerNameSmall
            ]}>{safeProviderName}</Text>

            <Text style={[
              styles.providerProfession,
              isSmallScreen && styles.providerProfessionSmall
            ]}>
              {safeProviderProfession}
            </Text>

            {provider?.rating?.average && provider?.rating?.count && (
              <View style={styles.ratingContainer}>
                <VectorIcon name="star" size={isSmallScreen ? 14 : 16} color={safeColors.warning} />
                <Text style={[
                  styles.ratingText,
                  isSmallScreen && styles.ratingTextSmall
                ]}>
                  {String(provider.rating.average.toFixed(1))} ({String(provider.rating.count)}{' '}
                  {t('callComponents.reviews')})
                </Text>
              </View>
            )}
          </View>

          {/* Call Type Info */}
          <View style={[
            styles.callTypeContainer,
            isSmallScreen && styles.callTypeContainerSmall
          ]}>
            <View style={[
              styles.callTypeIcon,
              isSmallScreen && styles.callTypeIconSmall
            ]}>
              <VectorIcon
                name={safeCallType === 'video' ? 'videocam' : 'call'}
                size={isSmallScreen ? 20 : 24}
                color={safeColors.primary}
              />
            </View>
            <Text style={[
              styles.callTypeText,
              isSmallScreen && styles.callTypeTextSmall
            ]}>
              {safeCallType === 'video' ? t('callComponents.videoCall') : t('callComponents.audioCall')}
            </Text>
          </View>

          {/* Pricing Info */}
          <View style={styles.pricingContainer}>
            {checkingBlockStatus ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : isBlocked ? (
              <View style={styles.blockedContainer}>
                <VectorIcon name="ban" size={48} color="#FF6B6B" />
                <Text style={styles.blockedTitle}>
                  {isBlockedByMe ? t('callComponents.blockedByYou') : t('callComponents.blockedByProvider', { name: safeProviderName })}
                </Text>
                <Text style={styles.blockedMessage}>
                  {isBlockedByMe
                    ? t('callComponents.unblockToCall', { name: safeProviderName })
                    : t('callComponents.providerBlockedYou', { name: safeProviderName })}
                </Text>
              </View>
            ) : checkingFirstTime || checkingWallet ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <View style={styles.pricingContent}>
                {isFreeCall ? (
                  <View style={styles.freeCallBadge}>
                    <Text style={styles.freeCallText}>{t('callComponents.freeCall')}</Text>
                  </View>
                ) : (
                  <View style={styles.paidCallContent}>
                    <Text style={styles.priceText}>
                      ₹{String(safeCallRate.toFixed(0))}/{t('callComponents.min')}
                    </Text>
                    {isFirstTime && (
                      <View style={styles.firstTimeBadge}>
                        <Text style={styles.firstTimeText}>
                          {t('callComponents.firstMinuteFree')}
                        </Text>
                      </View>
                    )}
                  </View>
                )}
              </View>
            )}
          </View>

          {/* Wallet Balance & Talk Time Info */}
          {!isFreeCall && walletBalance !== null && (
            <View style={styles.walletInfoContainer}>
              <View style={styles.walletInfoRow}>
                <VectorIcon name="wallet" size={18} color={COLORS.primary} />
                <Text style={styles.walletInfoLabel}>{t('callComponents.yourWalletBalance')}</Text>
                <Text style={styles.walletInfoValue}>₹{walletBalance.toFixed(2)}</Text>
              </View>
              
              {!hasInsufficientBalance && maxTalkTimeMinutes > 0 && (
                <View style={styles.talkTimeRow}>
                  <VectorIcon name="time" size={18} color={COLORS.success} />
                  <Text style={styles.talkTimeLabel}>{t('callComponents.youCanTalkFor')}</Text>
                  <Text style={styles.talkTimeValue}>
                    {maxTalkTimeMinutes} {t('callComponents.minute', { count: maxTalkTimeMinutes })}
                  </Text>
                </View>
              )}

              {hasInsufficientBalance && (
                <View style={styles.insufficientBalanceBox}>
                  <VectorIcon name="alert-circle" size={20} color={COLORS.error} />
                  <View style={styles.insufficientBalanceText}>
                    <Text style={styles.insufficientBalanceTitle}>{t('callComponents.insufficientBalance')}</Text>
                    <Text style={styles.insufficientBalanceMessage}>
                      {t('callComponents.needAtLeast', { amount: safeCallRate })}{'\n'}
                      {t('callComponents.shortfall', { amount: (safeCallRate - walletBalance).toFixed(2) })}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          )}

          {walletError && (
            <View style={styles.errorBox}>
              <VectorIcon name="alert" size={18} color={COLORS.error} />
              <Text style={styles.errorText}>{walletError}</Text>
            </View>
          )}

          {/* Description */}
          {!isBlocked && (
            <View style={styles.descriptionContainer}>
              <Text style={styles.descriptionText}>
                {isFreeCall
                  ? t('callComponents.freeConsultationDesc', { name: safeProviderName, type: safeCallType })
                  : isFirstTime
                  ? t('callComponents.firstMinuteFreeDesc', { name: safeProviderName, rate: String(safeCallRate.toFixed(0)) })
                  : t('callComponents.chargedPerMinute', { rate: String(safeCallRate.toFixed(0)), type: safeCallType })}
              </Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.actionContainer}>
            {isBlocked ? (
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onClose}
              >
                <Text style={styles.cancelButtonText}>{t('callComponents.close')}</Text>
              </TouchableOpacity>
            ) : (
              <>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={onClose}
                  disabled={loading}
                >
                  <Text style={styles.cancelButtonText}>{t('callComponents.cancel')}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.startButton,
                    (loading || checkingFirstTime || checkingWallet) && styles.startButtonDisabled,
                  ]}
                  onPress={handleStartCall}
                  disabled={loading || checkingFirstTime || checkingWallet}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color={COLORS.surface} />
                  ) : hasInsufficientBalance ? (
                    <View style={styles.startButtonContent}>
                      <VectorIcon name="wallet" size={20} color={safeColors.surface} />
                      <Text style={styles.startButtonText}>{t('callComponents.addMoneyAndStartCall')}</Text>
                    </View>
                  ) : (
                    <View style={styles.startButtonContent}>
                      <VectorIcon
                        name={safeCallType === 'video' ? 'videocam' : 'call'}
                        size={20}
                        color={safeColors.surface}
                      />
                      <Text style={styles.startButtonText}>
                        {t('callComponents.startCall')}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },

  modalContainer: {
    backgroundColor: safeColors.surface,
    borderRadius: BORDER_RADIUS.xl,
    width: screenWidth - SPACING.lg * 2,
    maxWidth: 400,
    padding: SPACING.xl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 20,
  },
  modalContainerSmall: {
    padding: SPACING.lg,
    width: screenWidth - SPACING.md * 2,
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: SPACING.lg,
  },
  headerSmall: {
    marginBottom: SPACING.md,
  },

  closeButton: {
    padding: SPACING.xs,
  },

  providerInfo: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  providerInfoSmall: {
    marginBottom: SPACING.lg,
  },

  avatarContainer: {
    marginBottom: SPACING.md,
  },
  avatarContainerSmall: {
    marginBottom: SPACING.sm,
  },

  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: safeColors.primary,
  },
  avatarSmall: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },

  avatarPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: safeColors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarPlaceholderSmall: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },

  providerName: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: safeColors.textPrimary,
    marginBottom: SPACING.xs,
    textAlign: 'center',
  },
  providerNameSmall: {
    fontSize: FONT_SIZES.lg,
  },

  providerProfession: {
    fontSize: FONT_SIZES.md,
    color: safeColors.textSecondary,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  providerProfessionSmall: {
    fontSize: FONT_SIZES.sm,
  },

  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },

  ratingText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  ratingTextSmall: {
    fontSize: FONT_SIZES.xs,
  },

  callTypeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
    gap: SPACING.sm,
  },
  callTypeContainerSmall: {
    marginBottom: SPACING.md,
  },

  callTypeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  callTypeIconSmall: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },

  callTypeText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  callTypeTextSmall: {
    fontSize: FONT_SIZES.md,
  },

  pricingContainer: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },

  freeCallBadge: {
    backgroundColor: COLORS.success,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
  },

  freeCallText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
  },

  priceText: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginBottom: SPACING.xs,
  },

  firstTimeBadge: {
    backgroundColor: COLORS.warningLight,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.md,
  },

  firstTimeText: {
    color: COLORS.warning,
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
  },

  descriptionContainer: {
    marginBottom: SPACING.xl,
  },

  descriptionText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },

  actionContainer: {
    flexDirection: 'row',
    gap: SPACING.md,
  },

  cancelButton: {
    flex: 1,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },

  cancelButtonText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },

  startButton: {
    flex: 2,
    flexDirection: 'row',
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },

  startButtonDisabled: {
    backgroundColor: COLORS.textSecondary,
  },

  startButtonText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.surface,
    fontWeight: 'bold',
  },

  startButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },

  pricingContent: {
    alignItems: 'center',
  },

  paidCallContent: {
    alignItems: 'center',
  },

  walletInfoContainer: {
    width: '100%',
    backgroundColor: '#F9FAFB',
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    gap: SPACING.sm,
  },

  walletInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },

  walletInfoLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    flex: 1,
  },

  walletInfoValue: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.primary,
  },

  talkTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    paddingTop: SPACING.xs,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },

  talkTimeLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    flex: 1,
  },

  talkTimeValue: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.success,
  },

  insufficientBalanceBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    backgroundColor: '#FEF2F2',
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.sm,
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },

  insufficientBalanceText: {
    flex: 1,
  },

  insufficientBalanceTitle: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.error,
    marginBottom: 2,
  },

  insufficientBalanceMessage: {
    fontSize: FONT_SIZES.xs,
    color: '#DC2626',
    lineHeight: 16,
  },

  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    backgroundColor: '#FEF2F2',
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.sm,
    marginBottom: SPACING.md,
  },

  errorText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.error,
    flex: 1,
  },

  blockedContainer: {
    alignItems: 'center',
    padding: SPACING.xl,
    backgroundColor: '#FFF5F5',
    borderRadius: BORDER_RADIUS.lg,
    marginBottom: SPACING.lg,
  },

  blockedTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: '#FF6B6B',
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },

  blockedMessage: {
    fontSize: FONT_SIZES.sm,
    color: '#666666',
    textAlign: 'center',
    lineHeight: 20,
  },
});

export default CallRequestModal;
