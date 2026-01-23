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
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { SPACING, FONT_SIZES } from '../../config/constants';
import VectorIcon from '../common/VectorIcon';

const ChatInput = ({ onSendMessage, onTyping }) => {
  const { t } = useTranslation();
  const [message, setMessage] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const textInputRef = useRef(null);

  const handleSend = () => {
    if (message.trim()) {
      onSendMessage(message.trim());
      setMessage('');
    }
  };

  const handleTextChange = text => {
    setMessage(text);
    // Call typing handler if provided
    if (onTyping) {
      onTyping(text);
    }
  };

  const handleEmojiPress = () => {
    setShowEmojiPicker(!showEmojiPicker);
  };

  const addEmoji = emoji => {
    setMessage(prev => prev + emoji);
    setShowEmojiPicker(false);
    // Focus back to text input after adding emoji
    setTimeout(() => {
      textInputRef.current?.focus();
    }, 100);
  };

  const commonEmojis = [
    '😀',
    '😂',
    '😍',
    '🥰',
    '😊',
    '👍',
    '❤️',
    '🔥',
    '💯',
    '🎉',
    '😢',
    '😮',
    '😡',
    '🤔',
    '👏',
    '🙏',
    '💪',
    '✨',
    '🌟',
    '💖',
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
              <TouchableOpacity
                key={index}
                style={styles.emojiItem}
                onPress={() => addEmoji(emoji)}
              >
                <Text style={styles.emojiText}>{emoji}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={styles.inputRow}>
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
        />

        <TouchableOpacity style={styles.emojiButton} onPress={handleEmojiPress}>
          <VectorIcon name="smile" size={20} color="#666666" />
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.sendButton,
            message.trim() ? styles.sendButtonActive : null,
          ]}
          onPress={handleSend}
          disabled={!message.trim()}
        >
          <VectorIcon
            name="send"
            size={20}
            color={message.trim() ? '#FFFFFF' : '#666666'}
          />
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
    borderColor: 'rgba(0, 0, 0, 0.1)',
  },
  emojiItem: {
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  emojiText: {
    fontSize: 24,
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
    borderColor: 'rgba(0, 0, 0, 0.1)',
    minHeight: 50,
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
  emojiButton: {
    padding: SPACING.sm,
    justifyContent: 'center',
    alignItems: 'center',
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
