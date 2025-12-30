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
            
            <View style={styles.messageFooter}>
              <Text style={styles.messageTime}>
                {formatTime(message.timestamp)}
              </Text>
              
              {isUser && (
                <View style={styles.messageStatus}>
                  {message.status === 'sending' && (
                    <VectorIcon name="clock" size={12} color="rgba(0, 0, 0, 0.4)" />
                  )}
                  {message.status === 'sent' && (
                    <VectorIcon name="check" size={12} color="rgba(0, 0, 0, 0.4)" />
                  )}
                  {message.status === 'delivered' && (
                    <VectorIcon name="check-check" size={12} color="rgba(0, 0, 0, 0.4)" />
                  )}
                  {message.status === 'read' && (
                    <VectorIcon name="check-check" size={12} color="#4FC3F7" />
                  )}
                  {message.status === 'failed' && (
                    <VectorIcon name="x" size={12} color="rgba(255, 0, 0, 0.6)" />
                  )}
                </View>
              )}
            </View>
          </>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    marginVertical: 1,
  },
  timeContainer: {
    alignItems: 'center',
    marginVertical: 8,
  },
  timeText: {
    fontSize: 12,
    color: '#666666',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  messageBubble: {
    maxWidth: '75%',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 12,
    marginVertical: 1,
    alignSelf: 'flex-start',
  },
  userMessage: {
    backgroundColor: '#dcf8c6',
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
  },
  providerMessage: {
    backgroundColor: '#ffffff',
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  messageText: {
    fontSize: 16,
    lineHeight: 20,
    color: '#000',
  },
  userMessageText: {
    color: '#000000',
  },
  providerMessageText: {
    color: '#000000',
  },
  systemMessageText: {
    color: '#666666',
    fontStyle: 'italic',
    textAlign: 'center',
  },
  messageContent: {
    flex: 1,
  },
  messageRow: {
    flexDirection: 'column',
  },
  messageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 2,
  },
  messageTime: {
    fontSize: 11,
    marginRight: 4,
    color: 'rgba(0, 0, 0, 0.5)',
  },
  userMessageTime: {
    color: 'rgba(0, 0, 0, 0.4)',
  },
  providerMessageTime: {
    color: 'rgba(0, 0, 0, 0.3)',
  },
  messageStatus: {
    marginLeft: 1,
  },
});

export default MessageBubble;