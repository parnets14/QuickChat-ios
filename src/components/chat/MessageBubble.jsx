import React from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Linking, Alert } from 'react-native';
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
  const formatTime = timestamp => formatBubbleTime(timestamp);

  const getAvatarColor = name => {
    const colors = [
      '#075e54',
      '#ff6b35',
      '#7b68ee',
      '#ff1744',
      '#00bcd4',
      '#ff9800',
      '#e91e63',
      '#9c27b0',
    ];
    return colors[name.charCodeAt(0) % colors.length];
  };

  const getMessageStatusIcon = status => {
    if (!isUser) return null;
    switch (status) {
      case 'sending':
        return <VectorIcon name="clock" size={12} color="rgba(0,0,0,0.4)" />;
      case 'sent':
        return <VectorIcon name="check" size={12} color="rgba(0,0,0,0.4)" />;
      case 'delivered':
        return <VectorIcon name="check-check" size={12} color="rgba(0,0,0,0.4)" />;
      case 'read':
        return <VectorIcon name="check-check" size={12} color="#4FC3F7" />;
      case 'failed':
        return <VectorIcon name="x" size={12} color="rgba(255,0,0,0.6)" />;
      default:
        return <VectorIcon name="check" size={12} color="rgba(0,0,0,0.4)" />;
    }
  };

  const renderAvatar = () => {
    if (isUser) return null;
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
            onError={() => console.log('❌ Failed to load sender avatar:', fixedUrl)}
          />
        );
      }
    }
    return (
      <View style={[styles.senderAvatar, styles.letterAvatar, { backgroundColor: getAvatarColor(senderName) }]}>
        <Text style={styles.letterAvatarText}>{firstLetter}</Text>
      </View>
    );
  };

  const openPdf = url => {
    const fullUrl = fixImageUrl(url);
    if (!fullUrl) return;
    Linking.openURL(fullUrl).catch(() => Alert.alert('Error', 'Could not open the PDF file'));
  };

  const renderAttachment = () => {
    const att = message.attachments?.[0];
    if (!att) return null;

    if (att.type === 'image') {
      const imgUrl = fixImageUrl(att.url) || att.url;
      return (
        <View style={styles.attachmentContainer}>
          <Image source={{ uri: imgUrl }} style={styles.attachmentImage} resizeMode="cover" />
          {att.filename ? (
            <Text style={styles.attachmentFilename} numberOfLines={1}>{att.filename}</Text>
          ) : null}
        </View>
      );
    }

    if (att.type === 'file') {
      return (
        <TouchableOpacity style={styles.pdfContainer} onPress={() => openPdf(att.url)} activeOpacity={0.7}>
          <View style={styles.pdfIcon}>
            <Text style={styles.pdfIconText}>PDF</Text>
          </View>
          <View style={styles.pdfInfo}>
            <Text style={styles.pdfName} numberOfLines={2}>{att.filename || 'Document.pdf'}</Text>
            {att.size ? <Text style={styles.pdfSize}>{(att.size / 1024).toFixed(1)} KB</Text> : null}
          </View>
        </TouchableOpacity>
      );
    }

    return null;
  };

  const hasAttachment = (message.attachments?.length ?? 0) > 0;

  return (
    <View style={styles.container}>
      {showTime && (
        <View style={styles.timeContainer}>
          <Text style={styles.timeText}>{formatTime(message.timestamp)}</Text>
        </View>
      )}

      <View style={[styles.messageRow, isUser ? styles.userMessageRow : styles.providerMessageRow]}>
        {!isUser && renderAvatar()}

        <View style={[styles.messageBubble, isUser ? styles.userMessage : styles.providerMessage]}>
          {message.isSystem ? (
            <Text style={styles.systemMessageText}>{message.text || message.message}</Text>
          ) : (
            <>
              {hasAttachment ? (
                renderAttachment()
              ) : (
                <Text style={[styles.messageText, isUser ? styles.userMessageText : styles.providerMessageText]}>
                  {message.text || message.message}
                </Text>
              )}
              <View style={styles.messageFooter}>
                <Text style={styles.messageTime}>{formatTime(message.timestamp)}</Text>
                {isUser && (
                  <View style={styles.messageStatus}>
                    {getMessageStatusIcon(message.status)}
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
  container: { paddingHorizontal: 12, marginVertical: 1 },
  timeContainer: { alignItems: 'center', marginVertical: 8 },
  timeText: {
    fontSize: 12,
    color: '#666666',
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  messageRow: { flexDirection: 'row', alignItems: 'flex-end', marginVertical: 1 },
  userMessageRow: { justifyContent: 'flex-end' },
  providerMessageRow: { justifyContent: 'flex-start' },
  senderAvatar: { width: 32, height: 32, borderRadius: 16, marginRight: 8, marginBottom: 2 },
  letterAvatar: { justifyContent: 'center', alignItems: 'center' },
  letterAvatarText: { fontSize: 14, fontWeight: 'bold', color: '#FFFFFF' },
  messageBubble: {
    maxWidth: '75%',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  userMessage: { backgroundColor: '#dcf8c6', alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  providerMessage: {
    backgroundColor: '#ffffff',
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  messageText: { fontSize: 16, lineHeight: 20, color: '#000' },
  userMessageText: { color: '#000000' },
  providerMessageText: { color: '#000000' },
  systemMessageText: { color: '#666666', fontStyle: 'italic', textAlign: 'center' },
  messageContent: { flex: 1 },
  messageFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 2 },
  messageTime: { fontSize: 11, marginRight: 4, color: 'rgba(0,0,0,0.5)' },
  messageStatus: { marginLeft: 1 },
  // Attachment styles
  attachmentContainer: { borderRadius: 8, overflow: 'hidden', marginBottom: 4 },
  attachmentImage: { width: 200, height: 160, borderRadius: 8 },
  attachmentFilename: { fontSize: 11, color: 'rgba(0,0,0,0.5)', marginTop: 3, paddingHorizontal: 2 },
  pdfContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.05)',
    borderRadius: 8,
    padding: 8,
    marginBottom: 4,
    minWidth: 180,
    maxWidth: 220,
  },
  pdfIcon: {
    width: 40,
    height: 48,
    backgroundColor: '#F44336',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  pdfIconText: { color: '#fff', fontSize: 11, fontWeight: 'bold' },
  pdfInfo: { flex: 1 },
  pdfName: { fontSize: 13, fontWeight: '600', color: '#000', marginBottom: 2 },
  pdfSize: { fontSize: 11, color: '#666' },
});

export default MessageBubble;
