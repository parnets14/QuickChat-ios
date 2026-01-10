import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Alert,
} from 'react-native';
import { launchImageLibrary, launchCamera } from 'react-native-image-picker';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import VectorIcon from './VectorIcon';

const DocumentUpload = ({
  label,
  value,
  onSelect,
  error,
  placeholder = 'Upload document',
  required = false,
  accept = 'image/*',
  multiple = false,
  style = {},
}) => {
  const [uploading, setUploading] = useState(false);

  const handleUpload = () => {
    Alert.alert('Select Image', 'Choose how you want to select the image', [
      {
        text: 'Camera',
        onPress: () => openCamera(),
      },
      {
        text: 'Gallery',
        onPress: () => openGallery(),
      },
      {
        text: 'Cancel',
        style: 'cancel',
      },
    ]);
  };

  const openCamera = () => {
    const options = {
      mediaType: 'photo',
      quality: 0.8,
      maxWidth: 1024,
      maxHeight: 1024,
    };

    launchCamera(options, response => {
      if (response.didCancel || response.error) {
        return;
      }

      if (response.assets && response.assets[0]) {
        const asset = response.assets[0];
        onSelect({
          uri: asset.uri,
          type: asset.type,
          name: asset.fileName || 'document.jpg',
          size: asset.fileSize,
        });
      }
    });
  };

  const openGallery = () => {
    const options = {
      mediaType: accept.includes('video') ? 'mixed' : 'photo',
      quality: 0.8,
      maxWidth: 1024,
      maxHeight: 1024,
      selectionLimit: multiple ? 10 : 1,
    };

    launchImageLibrary(options, response => {
      if (response.didCancel || response.error) {
        return;
      }

      if (response.assets) {
        if (multiple) {
          const files = response.assets.map(asset => ({
            uri: asset.uri,
            type: asset.type,
            name: asset.fileName || 'document.jpg',
            size: asset.fileSize,
          }));
          onSelect(files);
        } else {
          const asset = response.assets[0];
          onSelect({
            uri: asset.uri,
            type: asset.type,
            name: asset.fileName || 'document.jpg',
            size: asset.fileSize,
          });
        }
      }
    });
  };

  const renderPreview = () => {
    if (!value) return null;

    if (Array.isArray(value)) {
      return (
        <View style={styles.multiplePreview}>
          {value.slice(0, 3).map((file, index) => (
            <View key={index} style={styles.previewItem}>
              <Image source={{ uri: file.uri }} style={styles.previewImage} />
            </View>
          ))}
          {value.length > 3 && (
            <View style={styles.moreIndicator}>
              <Text style={styles.moreText}>+{value.length - 3}</Text>
            </View>
          )}
        </View>
      );
    }

    return (
      <View style={styles.singlePreview}>
        <Image source={{ uri: value.uri }} style={styles.previewImageLarge} />
        <TouchableOpacity
          style={styles.removeButton}
          onPress={() => onSelect(null)}
        >
          <VectorIcon name="close" size={16} color={COLORS.surface} />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={[styles.container, style]}>
      {label && (
        <Text style={styles.label}>
          {label}
          {required && <Text style={styles.required}> *</Text>}
        </Text>
      )}

      <TouchableOpacity
        style={[
          styles.uploadArea,
          error && styles.uploadAreaError,
          value && styles.uploadAreaWithContent,
        ]}
        onPress={handleUpload}
        disabled={uploading}
      >
        {value ? (
          renderPreview()
        ) : (
          <View style={styles.uploadContent}>
            <VectorIcon name="camera" size={32} color={COLORS.textSecondary} />
            <Text style={styles.uploadText}>{placeholder}</Text>
            <Text style={styles.uploadSubtext}>
              Tap to{' '}
              {accept.includes('video') ? 'select image/video' : 'select image'}
            </Text>
          </View>
        )}
      </TouchableOpacity>

      {value && !Array.isArray(value) && (
        <View style={styles.fileInfo}>
          <VectorIcon name="document" size={16} color={COLORS.textSecondary} />
          <Text style={styles.fileName}>{value.name}</Text>
          <Text style={styles.fileSize}>
            {(value.size / 1024 / 1024).toFixed(2)} MB
          </Text>
        </View>
      )}

      {value && Array.isArray(value) && (
        <View style={styles.fileInfo}>
          <VectorIcon name="document" size={16} color={COLORS.textSecondary} />
          <Text style={styles.fileName}>
            {value.length} file{value.length > 1 ? 's' : ''} selected
          </Text>
        </View>
      )}

      {error && <Text style={styles.errorText}>{error}</Text>}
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
  required: {
    color: COLORS.error,
  },
  uploadArea: {
    borderWidth: 2,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 120,
    backgroundColor: COLORS.surface,
  },
  uploadAreaError: {
    borderColor: COLORS.error,
    backgroundColor: '#FEF2F2',
  },
  uploadAreaWithContent: {
    borderStyle: 'solid',
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary + '10',
  },
  uploadContent: {
    alignItems: 'center',
  },
  uploadText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    fontWeight: '500',
    marginTop: SPACING.sm,
  },
  uploadSubtext: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
  singlePreview: {
    position: 'relative',
    alignItems: 'center',
  },
  previewImageLarge: {
    width: 100,
    height: 100,
    borderRadius: BORDER_RADIUS.md,
    resizeMode: 'cover',
  },
  removeButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: COLORS.error,
    borderRadius: 12,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  multiplePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  previewItem: {
    width: 60,
    height: 60,
    borderRadius: BORDER_RADIUS.sm,
    overflow: 'hidden',
  },
  previewImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  moreIndicator: {
    width: 60,
    height: 60,
    borderRadius: BORDER_RADIUS.sm,
    backgroundColor: COLORS.textSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.sm,
    fontWeight: 'bold',
  },
  fileInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.sm,
    gap: SPACING.xs,
  },
  fileName: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    color: COLORS.textPrimary,
  },
  fileSize: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  errorText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.error,
    marginTop: SPACING.xs,
  },
});

export default DocumentUpload;
