import React, { useState, useRef } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Text,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
  Image,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { SPACING, FONT_SIZES } from '../../config/constants';
import VectorIcon from '../common/VectorIcon';
import { launchImageLibrary } from 'react-native-image-picker';

let DocumentPicker = null;
try {
  DocumentPicker = require('react-native-document-picker').default;
} catch (e) {}

const ChatInput = ({ onSendMessage, onTyping, onSendFile, uploadingFile }) => {
  const { t } = useTranslation();
  const [message, setMessage] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [pendingFile, setPendingFile] = useState(null); // { uri, type, name, size, fileType }
  const textInputRef = useRef(null);

  const handleSend = () => {
    if (message.trim()) {
      onSendMessage(message.trim());
      setMessage('');
    }
  };

  const handleTextChange = text => {
    setMessage(text);
    if (onTyping) onTyping(text);
  };

  const addEmoji = emoji => {
    setMessage(prev => prev + emoji);
    setShowEmojiPicker(false);
    setTimeout(() => textInputRef.current?.focus(), 100);
  };

  const handlePickImage = () => {
    setShowAttachMenu(false);
    launchImageLibrary(
      { mediaType: 'photo', quality: 0.8, selectionLimit: 1 },
      response => {
        if (response.didCancel || response.errorCode) return;
        const asset = response.assets?.[0];
        if (!asset) return;
        if (asset.fileSize > 10 * 1024 * 1024) {
          Alert.alert('File too large', 'Image must be under 10MB');
          return;
        }
        // Show preview instead of sending immediately
        setPendingFile({
          uri: asset.uri,
          type: asset.type || 'image/jpeg',
          name: asset.fileName || `image_${Date.now()}.jpg`,
          size: asset.fileSize,
          fileType: 'image',
        });
      },
    );
  };

  const handlePickDocument = async () => {
    setShowAttachMenu(false);

    if (!DocumentPicker) {
      launchImageLibrary({ mediaType: 'mixed', quality: 1, selectionLimit: 1 }, response => {
        if (response.didCancel || response.errorCode) return;
        const asset = response.assets?.[0];
        if (!asset) return;
        if (asset.fileSize > 10 * 1024 * 1024) { Alert.alert('File too large', 'File must be under 10MB'); return; }
        const isPdf = asset.type === 'application/pdf' || asset.fileName?.toLowerCase().endsWith('.pdf');
        setPendingFile({
          uri: asset.uri,
          type: asset.type || 'application/octet-stream',
          name: asset.fileName || `file_${Date.now()}`,
          size: asset.fileSize,
          fileType: isPdf ? 'file' : 'image',
        });
      });
      return;
    }

    try {
      const result = await DocumentPicker.pickSingle({
        type: [DocumentPicker.types.pdf],
        copyTo: 'cachesDirectory',
      });
      if (result.size > 10 * 1024 * 1024) {
        Alert.alert('File too large', 'PDF must be under 10MB');
        return;
      }
      setPendingFile({
        uri: result.fileCopyUri || result.uri,
        type: result.type || 'application/pdf',
        name: result.name || `document_${Date.now()}.pdf`,
        size: result.size,
        fileType: 'file',
      });
    } catch (err) {
      if (!DocumentPicker.isCancel(err)) {
        Alert.alert('Error', 'Could not pick document');
      }
    }
  };

  const handleConfirmSend = () => {
    if (pendingFile) {
      onSendFile?.(pendingFile);
      setPendingFile(null);
    }
  };

  const handleCancelPreview = () => setPendingFile(null);

  const commonEmojis = [
    '😀','😂','😍','🥰','😊','👍','❤️','🔥',
    '💯','🎉','😢','😮','😡','🤔','👏','🙏','💪','✨','🌟','💖',
  ];

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      {/* Image/File preview modal */}
      <Modal visible={!!pendingFile} transparent animationType="slide" onRequestClose={handleCancelPreview}>
        <View style={styles.previewOverlay}>
          <View style={styles.previewCard}>
            <Text style={styles.previewTitle}>Send {pendingFile?.fileType === 'file' ? 'Document' : 'Image'}?</Text>
            {pendingFile?.fileType === 'image' ? (
              <Image source={{ uri: pendingFile.uri }} style={styles.previewImage} resizeMode="contain" />
            ) : (
              <View style={styles.previewDoc}>
                <VectorIcon name="file-text" size={48} color="#F44336" />
                <Text style={styles.previewDocName} numberOfLines={2}>{pendingFile?.name}</Text>
              </View>
            )}
            <View style={styles.previewActions}>
              <TouchableOpacity style={styles.previewCancel} onPress={handleCancelPreview}>
                <Text style={styles.previewCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.previewSend} onPress={handleConfirmSend} disabled={uploadingFile}>
                {uploadingFile
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <><VectorIcon name="send" size={16} color="#fff" /><Text style={styles.previewSendText}>Send</Text></>
                }
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      {showEmojiPicker && (
        <View style={styles.emojiPicker}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {commonEmojis.map((emoji, index) => (
              <TouchableOpacity key={index} style={styles.emojiItem} onPress={() => addEmoji(emoji)}>
                <Text style={styles.emojiText}>{emoji}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Attach menu popup */}
      {showAttachMenu && (
        <View style={styles.attachMenu}>
          <TouchableOpacity style={styles.attachOption} onPress={handlePickImage}>
            <View style={[styles.attachIcon, { backgroundColor: '#4CAF50' }]}>
              <VectorIcon name="image" size={20} color="#fff" />
            </View>
            <Text style={styles.attachLabel}>Image</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.attachOption} onPress={handlePickDocument}>
            <View style={[styles.attachIcon, { backgroundColor: '#F44336' }]}>
              <VectorIcon name="file-text" size={20} color="#fff" />
            </View>
            <Text style={styles.attachLabel}>Document</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.inputRow}>
        {/* Attach button */}
        <TouchableOpacity
          style={styles.iconButton}
          onPress={() => {
            setShowAttachMenu(v => !v);
            setShowEmojiPicker(false);
          }}
          disabled={uploadingFile}
        >
          {uploadingFile ? (
            <ActivityIndicator size="small" color="#666" />
          ) : (
            <VectorIcon name="paperclip" size={20} color="#666666" />
          )}
        </TouchableOpacity>

        <TextInput
          ref={textInputRef}
          style={styles.textInput}
          placeholder={t('chat.typeMessage')}
          placeholderTextColor="#666666"
          value={message}
          onChangeText={handleTextChange}
          multiline
          maxLength={1000}
          onSubmitEditing={handleSend}
          returnKeyType="send"
          blurOnSubmit={false}
          onFocus={() => setShowAttachMenu(false)}
        />

        <TouchableOpacity
          style={styles.iconButton}
          onPress={() => {
            setShowEmojiPicker(v => !v);
            setShowAttachMenu(false);
          }}
        >
          <VectorIcon name="smile" size={20} color="#666666" />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.sendButton, message.trim() ? styles.sendButtonActive : null]}
          onPress={handleSend}
          disabled={!message.trim()}
        >
          <VectorIcon name="send" size={20} color={message.trim() ? '#FFFFFF' : '#666666'} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#f0f0f0',
  },
  emojiPicker: {
    backgroundColor: '#ffffff',
    paddingVertical: 10,
    paddingHorizontal: 5,
    borderRadius: 10,
    marginBottom: 5,
    marginHorizontal: SPACING.md,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  emojiItem: {
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  emojiText: {
    fontSize: 24,
  },
  attachMenu: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    marginHorizontal: SPACING.md,
    marginBottom: 6,
    borderRadius: 12,
    padding: SPACING.md,
    gap: 20,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  attachOption: {
    alignItems: 'center',
    gap: 6,
  },
  attachIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachLabel: {
    fontSize: FONT_SIZES.xs,
    color: '#333',
    fontWeight: '500',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#ffffff',
    borderRadius: 25,
    paddingHorizontal: 4,
    paddingVertical: 4,
    marginHorizontal: SPACING.md,
    marginVertical: SPACING.sm,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
    minHeight: 50,
  },
  iconButton: {
    padding: SPACING.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    fontSize: FONT_SIZES.md,
    color: '#000000',
    maxHeight: 100,
    minHeight: 40,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.sm,
    textAlignVertical: 'center',
  },
  sendButton: {
    padding: SPACING.sm,
    borderRadius: 20,
    marginLeft: SPACING.xs,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonActive: {
    backgroundColor: '#075e54',
  },
  previewOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  previewCard: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    alignItems: 'center',
  },
  previewTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111',
    marginBottom: 16,
  },
  previewImage: {
    width: '100%',
    height: 280,
    borderRadius: 12,
    marginBottom: 16,
    backgroundColor: '#f0f0f0',
  },
  previewDoc: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 10,
  },
  previewDocName: {
    fontSize: 14,
    color: '#333',
    textAlign: 'center',
    maxWidth: 260,
  },
  previewActions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginTop: 8,
  },
  previewCancel: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
  },
  previewCancelText: {
    fontSize: 15,
    color: '#555',
    fontWeight: '600',
  },
  previewSend: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#075e54',
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  previewSendText: {
    fontSize: 15,
    color: '#fff',
    fontWeight: '700',
  },
});

export default ChatInput;
