import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  FONT_WEIGHTS,
  BORDER_RADIUS,
} from '../../config/constants';
import VectorIcon from '../common/VectorIcon';
import { fixImageUrl } from '../../services/api';
import { formatBubbleTime } from '../../utils/timeUtils';

const MessageBubble = ({
  message,
  isUser,
  showTime,
  onPress,
  otherUserOnline = false,
}) => {
  const formatTime = timestamp => {
    return formatBubbleTime(timestamp);
  };

  // Get message status icon and color based on WhatsApp-like system
  const getMessageStatusIcon = () => {
    if (!isUser) return null; // Only show status for sent messages

    switch (message.status) {
      case 'sending':
        return <VectorIcon name="clock" size={12} color="rgba(0, 0, 0, 0.4)" />;
      case 'sent':
        return <VectorIcon name="check" size={12} color="rgba(0, 0, 0, 0.4)" />;
      case 'delivered':
        // Show double tick in gray when delivered (user is online)
        return (
          <VectorIcon name="check-check" size={12} color="rgba(0, 0, 0, 0.4)" />
        );
      case 'read':
        // Show blue double tick when read
        return <VectorIcon name="check-check" size={12} color="#4FC3F7" />;
      case 'failed':
        return <VectorIcon name="x" size={12} color="rgba(255, 0, 0, 0.6)" />;
      default:
        // If other user is offline, show single tick
        if (!otherUserOnline) {
          return (
            <VectorIcon name="check" size={12} color="rgba(0, 0, 0, 0.4)" />
          );
        }
        return (
          <VectorIcon name="check-check" size={12} color="rgba(0, 0, 0, 0.4)" />
        );
    }
  };

  // Get avatar for the message sender
  const renderAvatar = () => {
    if (isUser) return null; // Don't show avatar for user's own messages

    const avatarUrl = message.senderAvatar;
    const senderName = message.senderName || message.sender?.name || 'Unknown';
    const firstLetter = senderName.charAt(0).toUpperCase();

    if (avatarUrl) {
      const fixedUrl = fixImageUrl(avatarUrl);
      if (fixedUrl) {
        return (
          <Image
            source={{ uri: fixedUrl }}
            style={styles.senderAvatar}
            onError={() => {
              console.log('❌ Failed to load sender avatar:', fixedUrl);
            }}
          />
        );
      }
    }

    // Fallback to letter avatar
    return (
      <View
        style={[
          styles.senderAvatar,
          styles.letterAvatar,
          { backgroundColor: getAvatarColor(senderName) },
        ]}
      >
        <Text style={styles.letterAvatarText}>{firstLetter}</Text>
      </View>
    );
  };

  const getAvatarColor = name => {
    const colors = [
      '#075e54', // WhatsApp green
      '#ff6b35', // Orange
      '#7b68ee', // Purple
      '#ff1744', // Red
      '#00bcd4', // Cyan
      '#ff9800', // Amber
      '#e91e63', // Pink
      '#9c27b0', // Deep purple
    ];
    const index = name.charCodeAt(0) % colors.length;
    return colors[index];
  };

  return (
    <View style={styles.container}>
      {showTime && (
        <View style={styles.timeContainer}>
          <Text style={styles.timeText}>{formatTime(message.timestamp)}</Text>
        </View>
      )}

      <View
        style={[
          styles.messageRow,
          isUser ? styles.userMessageRow : styles.providerMessageRow,
        ]}
      >
        {/* Avatar for other user's messages */}
        {!isUser && renderAvatar()}

        <View
          style={[
            styles.messageBubble,
            isUser ? styles.userMessage : styles.providerMessage,
          ]}
        >
          {message.isSystem ? (
            <Text style={styles.systemMessageText}>
              {message.text || message.message}
            </Text>
          ) : (
            <>
              <Text
                style={[
                  styles.messageText,
                  isUser ? styles.userMessageText : styles.providerMessageText,
                ]}
              >
                {message.text || message.message}
              </Text>

              <View style={styles.messageFooter}>
                <Text style={styles.messageTime}>
                  {formatTime(message.timestamp)}
                </Text>

                {/* WhatsApp-like message status */}
                {isUser && (
                  <View style={styles.messageStatus}>
                    {getMessageStatusIcon()}
                  </View>
                )}
              </View>
            </>
          )}
        </View>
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
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginVertical: 1,
  },
  userMessageRow: {
    justifyContent: 'flex-end',
  },
  providerMessageRow: {
    justifyContent: 'flex-start',
  },
  senderAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 2,
  },
  letterAvatar: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  letterAvatarText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  messageBubble: {
    maxWidth: '75%',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 12,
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
