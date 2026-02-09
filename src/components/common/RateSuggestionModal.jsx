import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import VectorIcon from './VectorIcon';
import Button from './Button';

const RateSuggestionModal = ({ visible, onClose }) => {
  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.iconContainer}>
                <VectorIcon name="trending-up" size={20} color="#FFFFFF" />
              </View>
              <Text style={styles.title}>Pricing Strategy Tips</Text>
              <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                <VectorIcon name="close" size={20} color="#666" />
              </TouchableOpacity>
            </View>

            {/* Competitive Pricing Strategy Section */}
            <View style={styles.strategyCard}>
              <View style={styles.strategyHeader}>
                <VectorIcon name="heart" size={20} color="#10B981" />
                <Text style={styles.strategyTitle}>
                  🎯 Competitive Pricing Strategy
                </Text>
              </View>
              <Text style={styles.strategyDescription}>
                Start with{' '}
                <Text style={styles.boldText}>
                  affordable rates (minimum ₹1/min)
                </Text>{' '}
                to build trust and attract your first clients!
              </Text>

              <View style={styles.benefitsList}>
                <View style={styles.benefitItem}>
                  <View style={styles.bulletPoint} />
                  <Text style={styles.benefitText}>
                    <Text style={styles.boldText}>Benefits:</Text> Build trust,
                    get reviews, attract new clients
                  </Text>
                </View>
                <View style={styles.benefitItem}>
                  <View style={styles.bulletPoint} />
                  <Text style={styles.benefitText}>
                    <Text style={styles.boldText}>Strategy:</Text> Start low
                    (₹1-5/min), then gradually increase rates as you gain
                    reviews
                  </Text>
                </View>
              </View>
            </View>

            {/* Reminder Section */}
            <View style={styles.reminderCard}>
              <View style={styles.reminderHeader}>
                <VectorIcon
                  name="information-circle"
                  size={18}
                  color="#F59E0B"
                />
                <Text style={styles.reminderText}>
                  <Text style={styles.boldText}>Remember:</Text> You can always
                  change your rates later in your profile settings. Start with
                  what feels comfortable!
                </Text>
              </View>
            </View>

            {/* Action Button */}
            <Button
              title="Got it, Let's Continue!"
              onPress={onClose}
              style={styles.continueButton}
              leftIcon={
                <VectorIcon name="checkmark-circle" size={18} color="#FFFFFF" />
              }
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.xl,
    maxHeight: '80%',
    width: '100%',
    maxWidth: 400,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
  },
  scrollContent: {
    padding: SPACING.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1AB5AF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.sm,
  },
  title: {
    flex: 1,
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  closeButton: {
    padding: SPACING.xs,
  },
  strategyCard: {
    backgroundColor: '#F0FDF4',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 2,
    borderColor: '#BBF7D0',
  },
  strategyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  strategyTitle: {
    fontSize: FONT_SIZES.sm,
    fontWeight: 'bold',
    color: '#065F46',
    marginLeft: SPACING.sm,
  },
  strategyDescription: {
    fontSize: FONT_SIZES.sm,
    color: '#047857',
    lineHeight: 20,
    marginBottom: SPACING.sm,
  },
  boldText: {
    fontWeight: 'bold',
  },
  benefitsList: {
    marginTop: SPACING.sm,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: SPACING.xs,
  },
  bulletPoint: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginTop: 6,
    marginRight: SPACING.sm,
  },
  benefitText: {
    flex: 1,
    fontSize: FONT_SIZES.xs,
    color: '#065F46',
    lineHeight: 16,
  },
  reminderCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  reminderHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  reminderText: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    color: '#92400E',
    lineHeight: 18,
    marginLeft: SPACING.sm,
  },
  continueButton: {
    backgroundColor: '#1AB5AF',
    marginTop: SPACING.sm,
  },
});

export default RateSuggestionModal;
