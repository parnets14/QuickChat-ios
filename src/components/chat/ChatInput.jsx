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
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { SPACING, FONT_SIZES } from '../../config/constants';
import VectorIcon from '../common/VectorIcon';
import { launchImageLibrary } from 'react-native-image-picker';

let DocumentPicker = null;
try {
  DocumentPicker = require('react-native-document-picker').default;
} catch (e) {
  // Native module not linked yet — will use image picker fallback
}

const ChatInput = ({ onSendMessage, onTyping, onSendFile, uploadingFile }) => {
  const { t } = useTranslation();
  const [message, setMessage] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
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
        onSendFile?.({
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

    // Fallback: use image picker if DocumentPicker native module not linked
    if (!DocumentPicker) {
      launchImageLibrary({ mediaType: 'mixed', quality: 1, selectionLimit: 1 }, response => {
        if (response.didCancel || response.errorCode) return;
        const asset = response.assets?.[0];
        if (!asset) return;
        if (asset.fileSize > 10 * 1024 * 1024) { Alert.alert('File too large', 'File must be under 10MB'); return; }
        const isPdf = asset.type === 'application/pdf' || asset.fileName?.toLowerCase().endsWith('.pdf');
        onSendFile?.({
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
      onSendFile?.({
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

  const commonEmojis = [
    '😀','😂','😍','🥰','😊','👍','❤️','🔥',
    '💯','🎉','😢','😮','😡','🤔','👏','🙏','💪','✨','🌟','💖',
  ];

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    >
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
});

export default ChatInput;
