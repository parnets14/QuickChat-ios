import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, SPACING, FONT_SIZES, FONT_WEIGHTS, BORDER_RADIUS } from '../../config/constants';
import VectorIcon from '../common/VectorIcon';

const MessageBubble = ({ message, isUser, showTime, onPress }) => {
  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  return (
    <View style={styles.container}>
      {showTime && (
        <View style={styles.timeContainer}>
          <Text style={styles.timeText}>{formatTime(message.timestamp)}</Text>
        </View>
      )}
      
      <View style={[
        styles.messageBubble,
        isUser ? styles.userMessage : styles.providerMessage
      ]}>
        {message.isSystem ? (
          <Text style={styles.systemMessageText}>{message.text || message.message}</Text>
        ) : (
          <>
            <Text style={[
              styles.messageText,
              isUser ? styles.userMessageText : styles.providerMessageText
            ]}>
              {message.text || message.message}
            </Text>
            
            {isUser && (
              <View style={styles.messageStatus}>
                {message.status === 'sending' && (
                  <VectorIcon name="clock" size={12} color="rgba(255, 255, 255, 0.7)" />
                )}
                {message.status === 'sent' && (
                  <VectorIcon name="check" size={12} color="rgba(255, 255, 255, 0.7)" />
                )}
                {message.status === 'delivered' && (
                  <VectorIcon name="check" size={12} color="rgba(255, 255, 255, 0.7)" />
                )}
                {message.status === 'read' && (
                  <VectorIcon name="check-check" size={12} color="#4FC3F7" />
                )}
                {message.status === 'failed' && (
                  <VectorIcon name="x" size={12} color="rgba(255, 255, 255, 0.7)" />
                )}
              </View>
            )}
          </>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: SPACING.xs,
    paddingHorizontal: SPACING.md,
  },
  timeContainer: {
    alignItems: 'center',
    marginVertical: SPACING.md,
  },
  timeText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.sm,
  },
  messageBubble: {
    maxWidth: '80%',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    marginVertical: SPACING.xs,
  },
  userMessage: {
    backgroundColor: COLORS.primary,
    alignSelf: 'flex-end',
    borderBottomRightRadius: SPACING.xs,
  },
  providerMessage: {
    backgroundColor: '#FFFFFF',
    alignSelf: 'flex-start',
    borderBottomLeftRadius: SPACING.xs,
  },
  messageText: {
    fontSize: FONT_SIZES.md,
    lineHeight: 20,
  },
  userMessageText: {
    color: '#FFFFFF',
  },
  providerMessageText: {
    color: COLORS.textPrimary,
  },
  systemMessageText: {
    color: COLORS.textSecondary,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  messageStatus: {
    alignSelf: 'flex-end',
    marginTop: SPACING.xs,
  },
});

export default MessageBubble;