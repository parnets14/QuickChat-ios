import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  StatusBar,
  Platform,
  Image,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import VectorIcon from '../common/VectorIcon';
import { COLORS, SPACING, FONT_SIZES } from '../../config/constants';
import { fixImageUrl } from '../../services/api';

const IncomingCallScreen = ({
  callerName,
  callerPhoto,
  callType = 'video', // 'video' or 'audio'
  onAccept,
  onReject,
}) => {
  const { t } = useTranslation();
  const [pulseAnim] = useState(new Animated.Value(1));
  const [ringingDots, setRingingDots] = useState('.');

  // Pulse animation
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  // Animated dots
  useEffect(() => {
    const interval = setInterval(() => {
      setRingingDots(prev => {
        if (prev === '...') return '.';
        return prev + '.';
      });
    }, 500);
    return () => clearInterval(interval);
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar 
        barStyle="light-content" 
        backgroundColor="rgba(0, 0, 0, 0.95)" 
        translucent 
      />
      
      {/* Top Section - Caller Info */}
      <View style={styles.topSection}>
        <View style={styles.callerInfo}>
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            {callerPhoto ? (
              <Image
                source={{ uri: fixImageUrl(callerPhoto) }}
                style={styles.avatarLarge}
              />
            ) : (
              <View style={styles.avatarLarge}>
                <Text style={styles.avatarText}>
                  {callerName?.charAt(0)?.toUpperCase() || 'U'}
                </Text>
              </View>
            )}
          </Animated.View>
          <Text style={styles.callerName}>{callerName}</Text>
          <Text style={styles.callTypeText}>
            {t('callComponents.incoming')} {callType === 'video' ? t('callComponents.videoCall') : t('callComponents.audioCall')}{ringingDots}
          </Text>
        </View>
      </View>

      {/* Bottom Section - Action Buttons */}
      <View style={styles.bottomSection}>
        <View style={styles.actionsRow}>
          {/* Reject Button */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={onReject}
            activeOpacity={0.7}
          >
            <View style={[styles.actionIconCircle, styles.rejectButton]}>
              <VectorIcon name="call-end" size={32} color={COLORS.textLight} />
            </View>
            <Text style={styles.actionLabel}>{t('callComponents.decline')}</Text>
          </TouchableOpacity>

          {/* Accept Button */}
          <TouchableOpacity
            style={styles.actionButton}
            onPress={onAccept}
            activeOpacity={0.7}
          >
            <View style={[styles.actionIconCircle, styles.acceptButton]}>
              <VectorIcon name="call" size={32} color={COLORS.textLight} />
            </View>
            <Text style={styles.actionLabel}>{t('callComponents.accept')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'space-between',
  },
  topSection: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: Platform.OS === 'android' ? 60 : 80,
  },
  callerInfo: {
    alignItems: 'center',
  },
  avatarLarge: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.xl,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  avatarText: {
    color: COLORS.textLight,
    fontSize: 48,
    fontWeight: '600',
  },
  callerName: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.xxl,
    fontWeight: '600',
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  callTypeText: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.lg,
    opacity: 0.8,
    textAlign: 'center',
  },
  bottomSection: {
    paddingBottom: Platform.OS === 'android' ? 60 : 80,
    paddingHorizontal: SPACING.xl,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  actionButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
    elevation: 8,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  rejectButton: {
    backgroundColor: '#dc3545',
    shadowColor: '#dc3545',
  },
  acceptButton: {
    backgroundColor: '#28a745',
    shadowColor: '#28a745',
  },
  actionLabel: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },
});

export default IncomingCallScreen;
