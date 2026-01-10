import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  TextInput,
} from 'react-native';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import VectorIcon from './VectorIcon';

const Dropdown = ({
  label,
  value,
  onSelect,
  options = [],
  error,
  placeholder = 'Select an option',
  disabled = false,
  searchable = false,
  leftIcon = null,
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [searchText, setSearchText] = useState('');

  // Filter options based on search text
  const filteredOptions = searchable
    ? options.filter(option =>
        option.label.toLowerCase().includes(searchText.toLowerCase()),
      )
    : options;

  console.log(
    `🔍 Dropdown "${label}":`,
    'options:',
    options.length,
    'filtered:',
    filteredOptions.length,
    'searchText:',
    searchText,
  );

  const handleSelect = option => {
    onSelect(option);
    setIsVisible(false);
    setSearchText('');
  };

  const handleCancel = () => {
    setIsVisible(false);
    setSearchText('');
  };

  const selectedOption = options.find(option => option.value === value);

  return (
    <View style={styles.container}>
      {label && <Text style={styles.label}>{label}</Text>}

      <TouchableOpacity
        style={[
          styles.input,
          error && styles.inputError,
          disabled && styles.inputDisabled,
        ]}
        onPress={() => !disabled && setIsVisible(true)}
        activeOpacity={disabled ? 1 : 0.7}
      >
        {leftIcon && <View style={styles.leftIcon}>{leftIcon}</View>}
        <Text
          style={[
            styles.inputText,
            !selectedOption && styles.placeholderText,
            disabled && styles.disabledText,
          ]}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
        <VectorIcon
          name="chevron-down"
          size={18}
          color={disabled ? COLORS.textSecondary : '#666'}
        />
      </TouchableOpacity>

      {error && <Text style={styles.errorText}>{error}</Text>}

      <Modal
        visible={isVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={handleCancel}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={handleCancel}>
                <Text style={styles.cancelButton}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>{label || 'Select Option'}</Text>
              <View style={styles.headerSpacer} />
            </View>

            {/* Search */}
            {searchable && (
              <View style={styles.searchContainer}>
                <VectorIcon name="search" size={18} color="#666" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search..."
                  value={searchText}
                  onChangeText={text => {
                    console.log(`🔍 Search text changed to: "${text}"`);
                    setSearchText(text);
                  }}
                  placeholderTextColor={COLORS.textSecondary}
                  autoCorrect={false}
                  autoCapitalize="none"
                />
                {searchText.length > 0 && (
                  <TouchableOpacity
                    onPress={() => {
                      console.log('🔍 Clearing search text');
                      setSearchText('');
                    }}
                  >
                    <VectorIcon name="close" size={18} color="#666" />
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Options List */}
            <ScrollView
              style={styles.optionsList}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              {filteredOptions.length > 0 ? (
                filteredOptions.map((option, index) => (
                  <TouchableOpacity
                    key={option.value || index}
                    style={[
                      styles.optionItem,
                      selectedOption?.value === option.value &&
                        styles.selectedOption,
                    ]}
                    onPress={() => handleSelect(option)}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        selectedOption?.value === option.value &&
                          styles.selectedOptionText,
                      ]}
                    >
                      {option.label}
                    </Text>
                    {selectedOption?.value === option.value && (
                      <VectorIcon
                        name="checkmark"
                        size={18}
                        color={COLORS.primary}
                      />
                    )}
                  </TouchableOpacity>
                ))
              ) : (
                <View style={styles.noOptionsContainer}>
                  <Text style={styles.noOptionsText}>
                    {searchable && searchText
                      ? `No results found for "${searchText}"`
                      : 'No options available'}
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: SPACING.md,
  },
  label: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    minHeight: 50,
  },
  inputError: {
    borderColor: COLORS.error,
  },
  inputDisabled: {
    backgroundColor: '#F9FAFB',
    borderColor: '#F3F4F6',
  },
  leftIcon: {
    marginRight: SPACING.sm,
  },
  inputText: {
    flex: 1,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
  },
  placeholderText: {
    color: COLORS.textSecondary,
  },
  disabledText: {
    color: COLORS.textSecondary,
  },
  errorText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.error,
    marginTop: SPACING.xs,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: BORDER_RADIUS.xl,
    borderTopRightRadius: BORDER_RADIUS.xl,
    height: '85%', // Increased height for better visibility
    paddingBottom: SPACING.xl,
    flexDirection: 'column', // Ensure proper flex layout
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexShrink: 0, // Prevent header from shrinking
  },
  cancelButton: {
    fontSize: FONT_SIZES.md,
    color: COLORS.primary,
    fontWeight: '500',
  },
  modalTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  headerSpacer: {
    width: 60, // Same width as cancel button for centering
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: BORDER_RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    margin: SPACING.lg,
    gap: SPACING.sm,
    flexShrink: 0, // Prevent search container from shrinking
  },
  searchInput: {
    flex: 1,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    paddingVertical: SPACING.xs,
    minHeight: 40, // Ensure minimum touch target
  },
  optionsList: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    minHeight: 200, // Ensure minimum height for scrolling
  },
  optionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
    borderRadius: BORDER_RADIUS.sm,
    marginVertical: 2,
  },
  selectedOption: {
    backgroundColor: COLORS.primary + '15',
  },
  optionText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    flex: 1,
  },
  selectedOptionText: {
    color: COLORS.primary,
    fontWeight: '600',
  },
  noOptionsContainer: {
    paddingVertical: SPACING.xl,
    alignItems: 'center',
  },
  noOptionsText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
  },
});

export default Dropdown;
