import React, { useState } from 'react';
import {
  View,
  TextInput,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import VectorIcon from './VectorIcon';

const Input = ({
  label,
  placeholder,
  value,
  onChangeText,
  error,
  secureTextEntry = false,
  keyboardType = 'default',
  autoCapitalize = 'none',
  autoCorrect = false,
  leftIcon = null,
  rightIcon = null,
  style = {},
  inputStyle = {},
  disabled = false,
  multiline = false,
  numberOfLines = 1,
  ...props
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [isSecure, setIsSecure] = useState(secureTextEntry);

  const handleFocus = () => setIsFocused(true);
  const handleBlur = () => setIsFocused(false);
  const toggleSecureEntry = () => setIsSecure(!isSecure);

  return (
    <View style={[styles.wrapper, style]}>
      {/* Label above input */}
      {label && (
        <Text
          style={[
            styles.label,
            isFocused && styles.labelFocused,
            error && styles.labelError,
          ]}
        >
          {label}
        </Text>
      )}

      {/* Input container */}
      <View
        style={[
          styles.inputContainer,
          isFocused && styles.inputContainerFocused,
          error && styles.inputContainerError,
          disabled && styles.inputContainerDisabled,
        ]}
      >
        {/* Left icon */}
        {leftIcon && <View style={styles.leftIconContainer}>{leftIcon}</View>}

        {/* Text input */}
        <TextInput
          style={[styles.input, inputStyle, multiline && styles.multilineInput]}
          placeholder={placeholder}
          placeholderTextColor="#9CA3AF"
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={rightIcon ? secureTextEntry : isSecure}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          onFocus={handleFocus}
          onBlur={handleBlur}
          editable={!disabled}
          multiline={multiline}
          numberOfLines={numberOfLines}
          textAlignVertical={multiline ? 'top' : 'center'}
          {...props}
        />

        {/* Right icon / Eye toggle */}
        {(rightIcon || secureTextEntry) && (
          rightIcon ? (
            <View style={styles.rightIconContainer}>
              {rightIcon}
            </View>
          ) : (
            <TouchableOpacity
              onPress={toggleSecureEntry}
              style={styles.rightIconContainer}
              activeOpacity={0.7}
            >
              <VectorIcon
                name={isSecure ? 'eye-off' : 'eye'}
                size={20}
                color="#666"
              />
            </TouchableOpacity>
          )
        )}
      </View>

      {/* Error message */}
      {error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: SPACING.md,
  },

  // Label styles
  label: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: '#374151',
    marginBottom: SPACING.sm,
    letterSpacing: 0.2,
  },

  labelFocused: {
    color: COLORS.primary,
  },

  labelError: {
    color: COLORS.error,
  },

  // Input container styles
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: BORDER_RADIUS.md,
    paddingHorizontal: SPACING.md,
    minHeight: 52,
  },

  inputContainerFocused: {
    borderColor: COLORS.primary,
    borderWidth: 2,
    backgroundColor: '#FFFFFF',
  },

  inputContainerError: {
    borderColor: COLORS.error,
    backgroundColor: '#FEF2F2',
  },

  inputContainerDisabled: {
    backgroundColor: '#F3F4F6',
    opacity: 0.7,
  },

  // Icon containers
  leftIconContainer: {
    marginRight: SPACING.md,
    justifyContent: 'center',
    alignItems: 'center',
    width: 22,
    height: 22,
  },

  rightIconContainer: {
    marginLeft: SPACING.md,
    justifyContent: 'center',
    alignItems: 'center',
    width: 24,
    height: 24,
    padding: 2,
  },

  // Input styles
  input: {
    flex: 1,
    fontSize: FONT_SIZES.md,
    color: '#1F2937',
    paddingVertical: SPACING.md,
    fontWeight: '400',
  },

  multilineInput: {
    textAlignVertical: 'top',
    paddingTop: SPACING.md,
    minHeight: 100,
  },

  // Error text
  errorText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.error,
    marginTop: SPACING.xs,
    fontWeight: '500',
  },
});

export default Input;
