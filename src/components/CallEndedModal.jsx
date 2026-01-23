import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useTranslation } from 'react-i18next';

const { width } = Dimensions.get('window');

const CallEndedModal = ({
  visible,
  onClose,
  title,
  message,
  icon = 'phone-hangup',
  iconColor = '#EF4444',
  showRatingButton = false,
  showAddMoneyButton = false,
  onRateConsultation,
  onAddMoney,
}) => {
  const { t } = useTranslation();
  const scaleAnim = React.useRef(new Animated.Value(0)).current;

  // Use translations as defaults if title/message not provided
  const displayTitle = title || t('callEndedModal.callEnded');
  const displayMessage = message || t('callEndedModal.consultationEndedByOther');

  React.useEffect(() => {
    if (visible) {
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }).start();
    } else {
      scaleAnim.setValue(0);
    }
  }, [visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.modalContainer,
            {
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          {/* Icon */}
          <View style={[styles.iconContainer, { backgroundColor: `${iconColor}15` }]}>
            <Icon name={icon} size={48} color={iconColor} />
          </View>

          {/* Title */}
          <Text style={styles.title}>{displayTitle}</Text>

          {/* Message */}
          <Text style={styles.message}>{displayMessage}</Text>

          {/* Buttons */}
          <View style={styles.buttonContainer}>
            {showAddMoneyButton && (
              <TouchableOpacity
                style={[styles.button, styles.addMoneyButton]}
                onPress={onAddMoney}
                activeOpacity={0.8}
              >
                <Icon name="wallet-plus" size={20} color="#FFFFFF" />
                <Text style={styles.addMoneyButtonText}>{t('callEndedModal.addMoneyToWallet')}</Text>
              </TouchableOpacity>
            )}

            {showRatingButton && (
              <TouchableOpacity
                style={[styles.button, styles.ratingButton]}
                onPress={onRateConsultation}
                activeOpacity={0.8}
              >
                <Icon name="star" size={20} color="#FFFFFF" />
                <Text style={styles.ratingButtonText}>{t('callEndedModal.rateConsultation')}</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.button,
                (showRatingButton || showAddMoneyButton) ? styles.secondaryButton : styles.primaryButton,
              ]}
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Text
                style={
                  (showRatingButton || showAddMoneyButton)
                    ? styles.secondaryButtonText
                    : styles.primaryButtonText
                }
              >
                {(showRatingButton || showAddMoneyButton) ? t('callEndedModal.close') : t('callEndedModal.ok')}
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    width: width - 60,
    maxWidth: 400,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 8,
    textAlign: 'center',
  },
  message: {
    fontSize: 15,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  buttonContainer: {
    width: '100%',
    gap: 12,
  },
  button: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  primaryButton: {
    backgroundColor: '#3B82F6',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  ratingButton: {
    backgroundColor: '#10B981',
  },
  ratingButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  addMoneyButton: {
    backgroundColor: '#F59E0B',
  },
  addMoneyButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  secondaryButtonText: {
    color: '#6B7280',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default CallEndedModal;
