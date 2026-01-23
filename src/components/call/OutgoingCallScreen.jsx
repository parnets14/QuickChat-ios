import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  StatusBar,
  Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import VectorIcon from '../common/VectorIcon';
import { COLORS, SPACING, FONT_SIZES } from '../../config/constants';

const OutgoingCallScreen = ({
  receiverName,
  callType = 'video', // 'video' or 'audio'
  connectionState = 'new', // 'new', 'connecting', 'connected'
  onEndCall,
}) => {
  const { t } = useTranslation();
  const [pulseAnim] = useState(new Animated.Value(1));
  const [callingDots, setCallingDots] = useState('.');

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
      setCallingDots(prev => {
        if (prev === '...') return '.';
        return prev + '.';
      });
    }, 500);
    return () => clearInterval(interval);
  }, []);

  const getStatusText = () => {
    switch (connectionState) {
      case 'new':
        return `${t('callComponents.calling')}${callingDots}`;
      case 'connecting':
        return `${t('callComponents.ringing')}${callingDots}`;
      default:
        return `${t('callComponents.calling')}${callingDots}`;
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar 
        barStyle="light-content" 
        backgroundColor="rgba(0, 0, 0, 0.95)" 
        translucent 
      />
      
      {/* Top Section - Receiver Info */}
      <View style={styles.topSection}>
        <View style={styles.receiverInfo}>
          <View style={styles.avatarLarge}>
            <Text style={styles.avatarText}>
              {receiverName?.charAt(0)?.toUpperCase() || 'U'}
            </Text>
          </View>
          <Text style={styles.receiverName}>{receiverName}</Text>
          <Text style={styles.statusText}>{getStatusText()}</Text>
        </View>
      </View>

      {/* Bottom Section - End Call Button */}
      <View style={styles.bottomSection}>
        <TouchableOpacity
          style={styles.endCallButton}
          onPress={onEndCall}
          activeOpacity={0.7}
        >
          <View style={styles.endCallIconCircle}>
            <VectorIcon name="call-end" size={32} color={COLORS.textLight} />
          </View>
          <Text style={styles.endCallLabel}>{t('callComponents.endCall')}</Text>
        </TouchableOpacity>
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
  receiverInfo: {
    alignItems: 'center',
  },
  avatarLarge: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.xl,
    elevation: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  avatarText: {
    color: COLORS.textLight,
    fontSize: 48,
    fontWeight: '600',
  },
  receiverName: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.xxl,
    fontWeight: '600',
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  statusText: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.lg,
    opacity: 0.8,
    textAlign: 'center',
  },
  bottomSection: {
    paddingBottom: Platform.OS === 'android' ? 60 : 80,
    paddingHorizontal: SPACING.xl,
    alignItems: 'center',
  },
  endCallButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  endCallIconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#dc3545',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
    elevation: 8,
    shadowColor: '#dc3545',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  endCallLabel: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },
});

export default OutgoingCallScreen;
