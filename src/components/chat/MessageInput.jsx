import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import VectorIcon from '../common/VectorIcon';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';

const MessageInput = ({
  value = '',
  onChangeText,
  onSend,
  onTypingStart,
  onTypingStop,
  placeholder,
  disabled = false,
  showAttachButton = true,
  showCameraButton = true,
  onAttachPress,
  onCameraPress,
  maxLength = 1000,
}) => {
  const { t } = useTranslation();
  const [isFocused, setIsFocused] = useState(false);
  const [inputHeight, setInputHeight] = useState(40);
  const inputRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const scaleAnim = useRef(new Animated.Value(1)).current;

  // Handle typing indicators
  useEffect(() => {
    if (value.length > 0) {
      onTypingStart?.();

      // Clear existing timeout
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      // Set new timeout to stop typing indicator
      typingTimeoutRef.current = setTimeout(() => {
        onTypingStop?.();
      }, 1000);
    } else {
      onTypingStop?.();
    }

    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [value, onTypingStart, onTypingStop]);

  const handleSend = () => {
    if (value.trim().length === 0 || disabled) return;

    // Animate send button
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.9,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();

    onSend?.(value.trim());
  };

  const handleContentSizeChange = event => {
    const { height } = event.nativeEvent.contentSize;
    const newHeight = Math.min(Math.max(40, height), 120); // Min 40, Max 120
    setInputHeight(newHeight);
  };

  const canSend = value.trim().length > 0 && !disabled;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <View style={[styles.container, isFocused && styles.containerFocused]}>
        {/* Attachment Buttons */}
        <View style={styles.attachmentButtons}>
          {showAttachButton && (
            <TouchableOpacity
              style={styles.attachButton}
              onPress={onAttachPress}
              disabled={disabled}
            >
              <VectorIcon
                name="attach"
                size={20}
                color={disabled ? COLORS.textSecondary : COLORS.primary}
              />
            </TouchableOpacity>
          )}

          {showCameraButton && (
            <TouchableOpacity
              style={styles.attachButton}
              onPress={onCameraPress}
              disabled={disabled}
            >
              <VectorIcon
                name="camera"
                size={20}
                color={disabled ? COLORS.textSecondary : COLORS.primary}
              />
            </TouchableOpacity>
          )}
        </View>

        {/* Text Input */}
        <View style={[styles.inputContainer, { height: inputHeight + 16 }]}>
          <TextInput
            ref={inputRef}
            style={[styles.textInput, { height: inputHeight }]}
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder || t('chat.typeMessage')}
            placeholderTextColor={COLORS.textSecondary}
            multiline
            textAlignVertical="top"
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onContentSizeChange={handleContentSizeChange}
            maxLength={maxLength}
            editable={!disabled}
            returnKeyType="send"
            onSubmitEditing={handleSend}
            blurOnSubmit={false}
          />

          {/* Character Counter */}
          {value.length > maxLength * 0.8 && (
            <View style={styles.characterCounter}>
              <Text
                style={[
                  styles.characterCountText,
                  value.length >= maxLength && styles.characterCountError,
                ]}
              >
                {value.length}/{maxLength}
              </Text>
            </View>
          )}
        </View>

        {/* Send Button */}
        <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
          <TouchableOpacity
            style={[
              styles.sendButton,
              canSend && styles.sendButtonActive,
              disabled && styles.sendButtonDisabled,
            ]}
            onPress={handleSend}
            disabled={!canSend}
          >
            <VectorIcon
              name="send"
              size={20}
              color={canSend ? COLORS.white : COLORS.textSecondary}
            />
          </TouchableOpacity>
        </Animated.View>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    elevation: 8,
    shadowColor: COLORS.dark,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  containerFocused: {
    borderTopColor: COLORS.primary,
  },
  attachmentButtons: {
    flexDirection: 'row',
    marginRight: SPACING.sm,
  },
  attachButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.xs,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  inputContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    marginRight: SPACING.sm,
    position: 'relative',
  },
  textInput: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    paddingVertical: Platform.OS === 'ios' ? SPACING.xs : 0,
    paddingHorizontal: 0,
    textAlignVertical: 'top',
  },
  characterCounter: {
    position: 'absolute',
    bottom: 4,
    right: 8,
    backgroundColor: COLORS.white,
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  characterCountText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  characterCountError: {
    color: COLORS.error,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
    shadowColor: COLORS.dark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  sendButtonActive: {
    backgroundColor: COLORS.primary,
    elevation: 4,
    shadowOpacity: 0.2,
  },
  sendButtonDisabled: {
    backgroundColor: COLORS.border,
    opacity: 0.5,
  },
});

export default MessageInput;
