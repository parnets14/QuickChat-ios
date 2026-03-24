import React, { useState } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Linking, Alert, Modal, StatusBar, PermissionsAndroid, Platform } from 'react-native';
import RNFS from 'react-native-fs';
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

// ─── Full-screen image viewer ─────────────────────────────────────────────────
const requestStoragePermission = async () => {
  if (Platform.OS !== 'android') return true;
  const api = Platform.Version;
  // Android 13+ (API 33+): no permission needed to write to MediaStore
  if (api >= 33) return true;
  // Android 10-12 (API 29-32): WRITE_EXTERNAL_STORAGE needed
  const perm = PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE;
  const already = await PermissionsAndroid.check(perm);
  if (already) return true;
  const result = await PermissionsAndroid.request(perm, {
    title: 'Storage Permission',
    message: 'QuickChat needs storage access to save files to your device.',
    buttonPositive: 'Allow',
    buttonNegative: 'Deny',
  });
  return result === PermissionsAndroid.RESULTS.GRANTED;
};

const ImageViewer = ({ url, visible, onClose }) => {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    try {
      setDownloading(true);

      const granted = await requestStoragePermission();
      if (!granted) {
        Alert.alert('Permission Required', 'Please allow storage permission in Settings to save images.');
        return;
      }

      const filename = `quickchat_${Date.now()}.jpg`;
      const dest = `${RNFS.PicturesDirectoryPath}/${filename}`;
      const result = await RNFS.downloadFile({ fromUrl: url, toFile: dest }).promise;

      if (result.statusCode === 200) {
        if (Platform.OS === 'android') await RNFS.scanFile(dest);
        Alert.alert('Saved', 'Image saved to your gallery.');
      } else {
        throw new Error('Download failed');
      }
    } catch (e) {
      console.error('Download error:', e);
      Alert.alert('Error', 'Could not download image. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={ivStyles.overlay}>
        <StatusBar backgroundColor="#000" barStyle="light-content" translucent />

        {/* Close button */}
        <TouchableOpacity style={ivStyles.closeBtn} onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <VectorIcon name="close" size={26} color="#fff" />
        </TouchableOpacity>

        {/* Image */}
        <Image source={{ uri: url }} style={ivStyles.image} resizeMode="contain" />

        {/* Download button — inside the view, not floating off-screen */}
        <TouchableOpacity
          style={[ivStyles.downloadBtn, downloading && ivStyles.downloadBtnDisabled]}
          onPress={handleDownload}
          disabled={downloading}
          activeOpacity={0.8}
        >
          <VectorIcon name="download" size={20} color="#fff" />
          <Text style={ivStyles.downloadText}>{downloading ? 'Saving...' : 'Download'}</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
};

const ivStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 56,
    paddingBottom: 40,
  },
  closeBtn: {
    position: 'absolute',
    top: 48,
    right: 16,
    zIndex: 10,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 20,
    padding: 8,
  },
  image: {
    width: '100%',
    flex: 1,
    marginVertical: 16,
  },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  downloadBtnDisabled: {
    opacity: 0.5,
  },
  downloadText: { color: '#fff', fontSize: 15, fontWeight: '600' },
});
// ─────────────────────────────────────────────────────────────────────────────

const MessageBubble = ({
  message,
  isUser,
  showTime,
  onPress,
  otherUserOnline = false,
}) => {
  const [viewerUrl, setViewerUrl] = useState(null);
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

  const downloadPdf = async (url, filename) => {
    try {
      const granted = await requestStoragePermission();
      if (!granted) {
        Alert.alert('Permission Required', 'Please allow storage permission in Settings to save files.');
        return;
      }
      const fullUrl = fixImageUrl(url) || url;
      const fname = filename || `quickchat_${Date.now()}.pdf`;
      const dest = `${RNFS.DownloadDirectoryPath}/${fname}`;
      const result = await RNFS.downloadFile({ fromUrl: fullUrl, toFile: dest }).promise;
      if (result.statusCode === 200) {
        if (Platform.OS === 'android') await RNFS.scanFile(dest);
        Alert.alert('Saved', `File saved to Downloads: ${fname}`);
      } else {
        throw new Error('Download failed');
      }
    } catch (e) {
      console.error('PDF download error:', e);
      Alert.alert('Error', 'Could not download file. Please try again.');
    }
  };

  const renderAttachment = () => {
    const att = message.attachments?.[0];
    if (!att) return null;

    if (att.type === 'image') {
      const imgUrl = fixImageUrl(att.url) || att.url;
      return (
        <TouchableOpacity onPress={() => setViewerUrl(imgUrl)} activeOpacity={0.9}>
          <View style={styles.attachmentContainer}>
            <Image source={{ uri: imgUrl }} style={styles.attachmentImage} resizeMode="cover" />
            {att.filename ? (
              <Text style={styles.attachmentFilename} numberOfLines={1}>{att.filename}</Text>
            ) : null}
          </View>
        </TouchableOpacity>
      );
    }

    if (att.type === 'file') {
      return (
        <View style={styles.pdfContainer}>
          <View style={styles.pdfIconWrap}>
            <Text style={styles.pdfIconText}>PDF</Text>
          </View>
          <View style={styles.pdfInfo}>
            <Text style={styles.pdfName} numberOfLines={2}>{att.filename || 'Document.pdf'}</Text>
            {att.size ? <Text style={styles.pdfSize}>{(att.size / 1024).toFixed(1)} KB</Text> : null}
          </View>
          <View style={styles.pdfActions}>
            <TouchableOpacity style={styles.pdfActionBtn} onPress={() => downloadPdf(att.url, att.filename)} activeOpacity={0.7}>
              <VectorIcon name="download" size={16} color="#fff" />
              <Text style={styles.pdfActionText}>Download</Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }

    return null;
  };

  const hasAttachment = (message.attachments?.length ?? 0) > 0;

  return (
    <View style={styles.container}>
      <ImageViewer url={viewerUrl} visible={!!viewerUrl} onClose={() => setViewerUrl(null)} />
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
    width: 220,
    backgroundColor: '#f8f8f8',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    overflow: 'hidden',
  },
  pdfIconWrap: {
    backgroundColor: '#F44336',
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfIconText: { color: '#fff', fontSize: 16, fontWeight: 'bold', letterSpacing: 2 },
  pdfInfo: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  pdfName: { fontSize: 12, fontWeight: '600', color: '#111', marginBottom: 2 },
  pdfSize: { fontSize: 11, color: '#888' },
  pdfActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  pdfActionBtn: {
    flex: 1,
    backgroundColor: '#075e54',
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pdfActionText: { color: '#fff', fontSize: 12, fontWeight: '600' },
});

export default MessageBubble;
