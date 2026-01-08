// import DocumentPicker from '@react-native-documents/picker'; // Temporarily disabled
import { launchImageLibrary, launchCamera } from 'react-native-image-picker';
import RNFS from 'react-native-fs';
import { apiService } from './api';
import { documentConfig } from '../config/document';

class DocumentService {
  constructor() {
    this.uploadProgress = new Map();
  }

  // Pick document from device (temporarily disabled)
  async pickDocument(type = 'any') {
    console.log('📄 Document picker temporarily disabled');
    return null;
    /*
    try {
      const pickerTypes = {
        image: [DocumentPicker.types.images],
        pdf: [DocumentPicker.types.pdf],
        any: [DocumentPicker.types.allFiles],
      };

      const result = await DocumentPicker.pick({
        type: pickerTypes[type] || pickerTypes.any,
        allowMultiSelection: false,
      });

      const file = result[0];
      console.log('📄 Document picked:', file);

      // Validate file
      const validation = this.validateFile(file);
      if (!validation.isValid) {
        throw new Error(validation.error);
      }

      return file;
    } catch (error) {
      if (DocumentPicker.isCancel(error)) {
        console.log('📄 Document picker cancelled');
        return null;
      }
      console.error('❌ Document picker error:', error);
      throw error;
    }
    */
  }

  // Pick image from camera or gallery
  async pickImage(source = 'gallery') {
    return new Promise((resolve, reject) => {
      const options = {
        mediaType: 'photo',
        quality: 0.8,
        maxWidth: 1024,
        maxHeight: 1024,
      };

      const callback = response => {
        if (response.didCancel) {
          console.log('📷 Image picker cancelled');
          resolve(null);
          return;
        }

        if (response.errorMessage) {
          console.error('❌ Image picker error:', response.errorMessage);
          reject(new Error(response.errorMessage));
          return;
        }

        const asset = response.assets[0];
        const file = {
          uri: asset.uri,
          type: asset.type,
          name: asset.fileName || `image_${Date.now()}.jpg`,
          size: asset.fileSize,
        };

        console.log('📷 Image picked:', file);

        // Validate file
        const validation = this.validateFile(file);
        if (!validation.isValid) {
          reject(new Error(validation.error));
          return;
        }

        resolve(file);
      };

      if (source === 'camera') {
        launchCamera(options, callback);
      } else {
        launchImageLibrary(options, callback);
      }
    });
  }

  // Validate file
  validateFile(file) {
    const { allowedTypes, maxFileSize } = documentConfig;

    // Check file type
    const isImage = allowedTypes.images.includes(file.type);
    const isDocument = allowedTypes.documents.includes(file.type);

    if (!isImage && !isDocument) {
      return {
        isValid: false,
        error: 'File type not supported. Please select an image or PDF file.',
      };
    }

    // Check file size
    const maxSize = isImage ? maxFileSize.image : maxFileSize.document;
    if (file.size > maxSize) {
      const maxSizeMB = Math.round(maxSize / (1024 * 1024));
      return {
        isValid: false,
        error: `File size too large. Maximum size is ${maxSizeMB}MB.`,
      };
    }

    return { isValid: true };
  }

  // Upload document to server
  async uploadDocument(file, documentType, userId, onProgress) {
    try {
      console.log('📤 Uploading document:', { documentType, userId });

      const uploadId = `${userId}_${documentType}_${Date.now()}`;
      this.uploadProgress.set(uploadId, 0);

      // Create FormData
      const formData = new FormData();
      formData.append('document', {
        uri: file.uri,
        type: file.type,
        name: file.name,
      });
      formData.append('documentType', documentType);
      formData.append('userId', userId);

      // Get upload endpoint
      const endpoint =
        documentConfig.endpoints[documentType] || '/documents/upload';

      // Upload with progress tracking
      const response = await apiService.post(endpoint, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: progressEvent => {
          const progress = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total,
          );
          this.uploadProgress.set(uploadId, progress);
          if (onProgress) {
            onProgress(progress);
          }
        },
      });

      this.uploadProgress.delete(uploadId);

      if (response.data.success) {
        console.log('✅ Document uploaded successfully:', response.data.data);
        return {
          success: true,
          document: response.data.data,
          message: 'Document uploaded successfully!',
        };
      } else {
        throw new Error(response.data.message || 'Upload failed');
      }
    } catch (error) {
      console.error('❌ Document upload error:', error);
      throw error;
    }
  }

  // Get document by ID
  async getDocument(documentId) {
    try {
      const response = await apiService.get(`/documents/${documentId}`);
      return response.data;
    } catch (error) {
      console.error('❌ Error fetching document:', error);
      throw error;
    }
  }

  // Delete document
  async deleteDocument(documentId) {
    try {
      const response = await apiService.delete(`/documents/${documentId}`);
      if (response.data.success) {
        console.log('✅ Document deleted successfully');
        return { success: true, message: 'Document deleted successfully!' };
      } else {
        throw new Error(response.data.message || 'Delete failed');
      }
    } catch (error) {
      console.error('❌ Document delete error:', error);
      throw error;
    }
  }

  // Get user documents
  async getUserDocuments(userId, documentType) {
    try {
      const params = { userId };
      if (documentType) {
        params.type = documentType;
      }

      const response = await apiService.get('/documents', { params });
      return response.data;
    } catch (error) {
      console.error('❌ Error fetching user documents:', error);
      throw error;
    }
  }

  // Get upload progress
  getUploadProgress(uploadId) {
    return this.uploadProgress.get(uploadId) || 0;
  }

  // Format file size
  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  // Get file extension
  getFileExtension(filename) {
    return filename.split('.').pop().toLowerCase();
  }

  // Check if file is image
  isImageFile(file) {
    const imageTypes = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'];
    const extension = this.getFileExtension(file.name);
    return imageTypes.includes(extension);
  }

  // Check if file is PDF
  isPDFFile(file) {
    const extension = this.getFileExtension(file.name);
    return extension === 'pdf';
  }

  // Compress image (if needed)
  async compressImage(file, quality = 0.8) {
    try {
      // This is a placeholder - implement actual image compression if needed
      // You can use libraries like react-native-image-resizer
      console.log('🗜️ Image compression not implemented yet');
      return file;
    } catch (error) {
      console.error('❌ Image compression error:', error);
      return file;
    }
  }
}

export default new DocumentService();
