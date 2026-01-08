import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  RefreshControl,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';
import { launchImageLibrary, launchCamera } from 'react-native-image-picker';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import { selectUser, selectTokens } from '../../store/slices/authSlice';
import VectorIcon from '../../components/common/VectorIcon';
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { API_BASE_URL } from '../../config/api';

const DocumentManagement = ({ navigation }) => {
  const user = useSelector(selectUser);
  const tokens = useSelector(selectTokens);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showDocumentModal, setShowDocumentModal] = useState(false);
  const [selectedUploadType, setSelectedUploadType] = useState(null);
  const [selectedDocument, setSelectedDocument] = useState(null);

  // Get the access token
  const getAccessToken = () => {
    return tokens?.accessToken || null;
  };

  // Documents state - fetched from API
  const [documents, setDocuments] = useState([]);
  const [documentSummary, setDocumentSummary] = useState({
    total: 0,
    verified: 0,
    pending: 0,
    rejected: 0,
  });

  // Document types matching web app
  const documentTypes = [
    {
      id: 'profile',
      name: 'Profile Photo',
      icon: 'person',
      color: '#2563EB',
      description: 'Upload your profile picture for better visibility',
      accept: 'image/*',
      endpoint: '/users/profile-photo',
    },
    {
      id: 'portfolio',
      name: 'Work Samples & Portfolio',
      icon: 'briefcase',
      color: '#7C3AED',
      description: 'Showcase your previous work, projects, and achievements',
      accept: 'image/*',
      endpoint: '/users/portfolio',
    },
    {
      id: 'id',
      name: 'ID Proof (Aadhar)',
      icon: 'shield',
      color: '#059B68',
      description: 'Government-issued Aadhar card for verification',
      accept: 'image/*',
      endpoint: '/users/aadhar-upload',
    },
  ];

  useEffect(() => {
    loadDocuments();
  }, []);

  const loadDocuments = async () => {
    try {
      setLoading(true);

      // Check if user is authenticated
      const accessToken = getAccessToken();
      if (!accessToken) {
        Alert.alert(
          'Authentication Required',
          'Please log in to view documents',
        );
        navigation.goBack();
        return;
      }

      await fetchDocuments();
    } catch (error) {
      console.error('Error loading documents:', error);
      // Don't show alert for network errors, just continue with empty state
    } finally {
      setLoading(false);
    }
  };

  const fetchDocuments = async () => {
    try {
      const accessToken = getAccessToken();
      if (!accessToken) {
        throw new Error('No access token available');
      }

      const response = await fetch(`${API_BASE_URL}/users/documents`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();
      if (result.success) {
        setDocuments(result.data.documents || []);
        setDocumentSummary(
          result.data.summary || {
            total: 0,
            verified: 0,
            pending: 0,
            rejected: 0,
          },
        );
      } else {
        throw new Error(result.message || 'Failed to fetch documents');
      }
    } catch (error) {
      console.error('Error fetching documents:', error);
      // Set fallback data for better user experience when API is unavailable
      setDocuments([]);
      setDocumentSummary({
        total: 0,
        verified: 0,
        pending: 0,
        rejected: 0,
      });
    }
  };

  const handleDocumentUpload = documentType => {
    setSelectedUploadType(documentType);

    Alert.alert(
      'Upload Document',
      `Choose how you want to upload your ${getTypeInfo(documentType).name}`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Camera', onPress: () => openCamera(documentType) },
        { text: 'Gallery', onPress: () => openGallery(documentType) },
      ],
    );
  };

  const openCamera = documentType => {
    const options = {
      mediaType: 'photo',
      includeBase64: false,
      maxHeight: 2000,
      maxWidth: 2000,
      quality: 0.8,
    };

    launchCamera(options, async response => {
      if (response.didCancel || response.error) {
        return;
      }

      if (response.assets && response.assets[0]) {
        const asset = response.assets[0];
        if (documentType === 'id') {
          await handleAadharUpload(asset);
        } else {
          await uploadDocument(asset, documentType);
        }
      }
    });
  };

  const openGallery = documentType => {
    const options = {
      mediaType: 'photo',
      includeBase64: false,
      maxHeight: 2000,
      maxWidth: 2000,
      quality: 0.8,
    };

    launchImageLibrary(options, async response => {
      if (response.didCancel || response.error) {
        return;
      }

      if (response.assets && response.assets[0]) {
        const asset = response.assets[0];
        if (documentType === 'id') {
          await handleAadharUpload(asset);
        } else {
          await uploadDocument(asset, documentType);
        }
      }
    });
  };

  const handleAadharUpload = async asset => {
    Alert.prompt(
      'Aadhar Card Number',
      'Please enter your 12-digit Aadhar card number',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Upload',
          onPress: aadharNumber => {
            if (aadharNumber && aadharNumber.length === 12) {
              uploadAadharDocument(asset, aadharNumber);
            } else {
              Alert.alert(
                'Error',
                'Please enter a valid 12-digit Aadhar number',
              );
            }
          },
        },
      ],
      'plain-text',
      '',
      'numeric',
    );
  };

  const uploadAadharDocument = async (asset, aadharNumber) => {
    try {
      setUploading(true);

      const accessToken = getAccessToken();
      if (!accessToken) {
        throw new Error('No access token available');
      }

      const formData = new FormData();
      formData.append('front', {
        uri: asset.uri,
        type: asset.type,
        name: asset.fileName || 'aadhar.jpg',
      });
      formData.append('aadharNumber', aadharNumber);

      const response = await fetch(`${API_BASE_URL}/users/aadhar-upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'multipart/form-data',
        },
        body: formData,
      });

      const result = await response.json();

      if (result.success) {
        Alert.alert(
          'Success',
          'Aadhar card uploaded successfully! It will be verified within 24-48 hours.',
        );
        await fetchDocuments(); // Refresh documents list
      } else {
        throw new Error(result.message || 'Upload failed');
      }
    } catch (error) {
      console.error('Error uploading Aadhar:', error);
      Alert.alert('Error', error.message || 'Failed to upload Aadhar card');
    } finally {
      setUploading(false);
    }
  };

  const uploadDocument = async (asset, documentType) => {
    try {
      setUploading(true);

      const accessToken = getAccessToken();
      if (!accessToken) {
        throw new Error('No access token available');
      }

      const typeConfig = documentTypes.find(t => t.id === documentType);
      if (!typeConfig) {
        throw new Error('Invalid document type');
      }

      const formData = new FormData();

      // Prepare form data based on document type
      if (documentType === 'profile') {
        formData.append('photo', {
          uri: asset.uri,
          type: asset.type,
          name: asset.fileName || 'profile.jpg',
        });
      } else if (documentType === 'portfolio') {
        formData.append('photo', {
          uri: asset.uri,
          type: asset.type,
          name: asset.fileName || 'portfolio.jpg',
        });
      } else if (documentType === 'id') {
        formData.append('front', {
          uri: asset.uri,
          type: asset.type,
          name: asset.fileName || 'aadhar.jpg',
        });
        formData.append('aadharNumber', '000000000000'); // Placeholder for new uploads
      }

      const response = await fetch(`${API_BASE_URL}${typeConfig.endpoint}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'multipart/form-data',
        },
        body: formData,
      });

      const result = await response.json();

      if (result.success) {
        Alert.alert('Success', 'Document uploaded successfully!');
        await fetchDocuments(); // Refresh documents list
      } else {
        throw new Error(result.message || 'Upload failed');
      }
    } catch (error) {
      console.error('Error uploading document:', error);
      Alert.alert('Error', error.message || 'Failed to upload document');
    } finally {
      setUploading(false);
    }
  };

  const handleUpdateDocument = document => {
    const options = {
      mediaType: 'photo',
      includeBase64: false,
      maxHeight: 2000,
      maxWidth: 2000,
      quality: 0.8,
    };

    launchImageLibrary(options, async response => {
      if (response.didCancel || response.error) {
        return;
      }

      if (response.assets && response.assets[0]) {
        const asset = response.assets[0];
        await updateDocument(document, asset);
      }
    });
  };

  const updateDocument = async (document, asset) => {
    try {
      setUploading(true);

      const accessToken = getAccessToken();
      if (!accessToken) {
        throw new Error('No access token available');
      }

      const formData = new FormData();
      formData.append('file', {
        uri: asset.uri,
        type: asset.type,
        name: asset.fileName || 'document.jpg',
      });
      formData.append('documentType', document.type);

      const response = await fetch(
        `${API_BASE_URL}/users/documents/${document.id}`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'multipart/form-data',
          },
          body: formData,
        },
      );

      const result = await response.json();

      if (result.success) {
        Alert.alert('Success', 'Document updated successfully!');
        await fetchDocuments(); // Refresh documents list
      } else {
        throw new Error(result.message || 'Update failed');
      }
    } catch (error) {
      console.error('Error updating document:', error);
      Alert.alert('Error', error.message || 'Failed to update document');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDocument = document => {
    Alert.alert(
      'Delete Document',
      `Are you sure you want to delete ${document.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteDocument(document),
        },
      ],
    );
  };

  const deleteDocument = async document => {
    try {
      setLoading(true);

      const accessToken = getAccessToken();
      if (!accessToken) {
        throw new Error('No access token available');
      }

      const response = await fetch(
        `${API_BASE_URL}/users/documents/${document.id}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        },
      );

      const result = await response.json();

      if (result.success) {
        Alert.alert('Success', 'Document deleted successfully!');
        await fetchDocuments(); // Refresh documents list
      } else {
        throw new Error(result.message || 'Delete failed');
      }
    } catch (error) {
      console.error('Error deleting document:', error);
      Alert.alert('Error', error.message || 'Failed to delete document');
    } finally {
      setLoading(false);
    }
  };

  const handleViewDocument = document => {
    setSelectedDocument(document);
    setShowDocumentModal(true);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDocuments();
    setRefreshing(false);
  };

  const formatDate = dateString => {
    return new Date(dateString).toLocaleDateString('en-IN');
  };

  const getStatusColor = status => {
    switch (status) {
      case 'verified':
        return COLORS.success;
      case 'pending':
        return COLORS.warning;
      case 'rejected':
        return COLORS.error;
      default:
        return COLORS.textSecondary;
    }
  };

  const getStatusIcon = status => {
    switch (status) {
      case 'verified':
        return 'checkmark-circle';
      case 'pending':
        return 'clock';
      case 'rejected':
        return 'close';
      default:
        return 'document';
    }
  };

  const getTypeInfo = type => {
    return (
      documentTypes.find(t => t.id === type) ||
      documentTypes[documentTypes.length - 1]
    );
  };

  const isImageFile = url => {
    if (!url) return false;
    return /\.(jpg|jpeg|png|gif|webp)$/i.test(url.split('?')[0]);
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.goBack()}
      >
        <VectorIcon name="arrow-back" size={24} color={COLORS.textPrimary} />
      </TouchableOpacity>
      <View style={styles.headerContent}>
        <Text style={styles.headerTitle}>Document Manager</Text>
        <Text style={styles.headerSubtitle}>
          Securely upload, view, and manage all your professional documents
        </Text>
      </View>
    </View>
  );

  const renderQuickUpload = () => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Quick Upload</Text>
        <View style={styles.documentCount}>
          <VectorIcon name="document" size={16} color={COLORS.textSecondary} />
          <Text style={styles.documentCountText}>
            {documentSummary.total} documents
          </Text>
        </View>
      </View>

      <View style={styles.uploadGrid}>
        {documentTypes.map(docType => (
          <TouchableOpacity
            key={docType.id}
            style={[styles.uploadCard, { borderColor: docType.color + '40' }]}
            onPress={() => handleDocumentUpload(docType.id)}
            disabled={uploading}
          >
            <View
              style={[
                styles.uploadIcon,
                { backgroundColor: docType.color + '20' },
              ]}
            >
              <VectorIcon name={docType.icon} size={24} color={docType.color} />
            </View>
            <Text style={styles.uploadTitle}>{docType.name}</Text>
            <Text style={styles.uploadDescription}>{docType.description}</Text>
            <View style={styles.addFileButton}>
              <VectorIcon name="add" size={16} color={docType.color} />
              <Text style={[styles.addFileText, { color: docType.color }]}>
                Add File
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderDocumentStats = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Document Status</Text>

      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <VectorIcon
            name="checkmark-circle"
            size={24}
            color={COLORS.success}
          />
          <Text style={styles.statNumber}>{documentSummary.verified}</Text>
          <Text style={styles.statLabel}>Verified</Text>
        </View>

        <View style={styles.statCard}>
          <VectorIcon name="clock" size={24} color={COLORS.warning} />
          <Text style={styles.statNumber}>{documentSummary.pending}</Text>
          <Text style={styles.statLabel}>Pending</Text>
        </View>

        <View style={styles.statCard}>
          <VectorIcon name="close" size={24} color={COLORS.error} />
          <Text style={styles.statNumber}>{documentSummary.rejected}</Text>
          <Text style={styles.statLabel}>Rejected</Text>
        </View>

        <View style={styles.statCard}>
          <VectorIcon name="document" size={24} color={COLORS.primary} />
          <Text style={styles.statNumber}>{documentSummary.total}</Text>
          <Text style={styles.statLabel}>Total</Text>
        </View>
      </View>
    </View>
  );

  const renderDocumentsList = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Your Documents</Text>

      {documents.length === 0 ? (
        <View style={styles.emptyState}>
          <VectorIcon name="document" size={48} color={COLORS.textSecondary} />
          <Text style={styles.emptyStateTitle}>No documents uploaded</Text>
          <Text style={styles.emptyStateText}>
            Start by uploading your first document using the quick upload
            section above
          </Text>
        </View>
      ) : (
        <View style={styles.documentsList}>
          {documents.map(document => {
            const typeInfo = getTypeInfo(document.type);
            return (
              <TouchableOpacity
                key={document.id}
                style={styles.documentItem}
                onPress={() => handleViewDocument(document)}
              >
                {/* Document Preview */}
                <View style={styles.documentPreview}>
                  {isImageFile(document.url) ? (
                    <Image
                      source={{ uri: document.url }}
                      style={styles.documentImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <View
                      style={[
                        styles.documentIcon,
                        { backgroundColor: typeInfo.color + '20' },
                      ]}
                    >
                      <VectorIcon
                        name={typeInfo.icon}
                        size={24}
                        color={typeInfo.color}
                      />
                    </View>
                  )}

                  {/* Status Badge */}
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: getStatusColor(document.status) },
                    ]}
                  >
                    <VectorIcon
                      name={getStatusIcon(document.status)}
                      size={12}
                      color="#FFFFFF"
                    />
                  </View>
                </View>

                {/* Document Info */}
                <View style={styles.documentInfo}>
                  <Text style={styles.documentTitle}>{document.name}</Text>
                  <Text style={styles.documentType}>{typeInfo.name}</Text>
                  <View style={styles.documentMeta}>
                    <Text style={styles.documentSize}>
                      {document.size || 'Unknown size'}
                    </Text>
                    <Text style={styles.documentDate}>
                      {formatDate(document.date)}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.documentStatus,
                      { color: getStatusColor(document.status) },
                    ]}
                  >
                    {document.status.toUpperCase()}
                  </Text>
                </View>

                {/* Actions */}
                <View style={styles.documentActions}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleUpdateDocument(document)}
                  >
                    <VectorIcon name="edit" size={16} color={COLORS.primary} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleDeleteDocument(document)}
                  >
                    <VectorIcon name="trash" size={16} color={COLORS.error} />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );

  const renderDocumentModal = () => (
    <Modal
      visible={showDocumentModal}
      transparent
      animationType="slide"
      onRequestClose={() => setShowDocumentModal(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          {selectedDocument && (
            <>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>{selectedDocument.name}</Text>
                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={() => setShowDocumentModal(false)}
                >
                  <VectorIcon
                    name="close"
                    size={24}
                    color={COLORS.textSecondary}
                  />
                </TouchableOpacity>
              </View>

              {/* Document Preview */}
              <View style={styles.modalPreview}>
                {isImageFile(selectedDocument.url) ? (
                  <Image
                    source={{ uri: selectedDocument.url }}
                    style={styles.modalImage}
                    resizeMode="contain"
                  />
                ) : (
                  <View style={styles.modalIconContainer}>
                    <VectorIcon
                      name="document"
                      size={64}
                      color={COLORS.textSecondary}
                    />
                    <Text style={styles.modalIconText}>
                      Preview not available
                    </Text>
                  </View>
                )}
              </View>

              {/* Document Details */}
              <View style={styles.documentDetails}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Type:</Text>
                  <Text style={styles.detailValue}>
                    {getTypeInfo(selectedDocument.type).name}
                  </Text>
                </View>

                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Size:</Text>
                  <Text style={styles.detailValue}>
                    {selectedDocument.size || 'Unknown'}
                  </Text>
                </View>

                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Uploaded:</Text>
                  <Text style={styles.detailValue}>
                    {formatDate(selectedDocument.date)}
                  </Text>
                </View>

                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Status:</Text>
                  <View style={styles.statusContainer}>
                    <VectorIcon
                      name={getStatusIcon(selectedDocument.status)}
                      size={16}
                      color={getStatusColor(selectedDocument.status)}
                    />
                    <Text
                      style={[
                        styles.statusText,
                        { color: getStatusColor(selectedDocument.status) },
                      ]}
                    >
                      {selectedDocument.status.toUpperCase()}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Action Buttons */}
              <View style={styles.modalActions}>
                <Button
                  title="Update Document"
                  onPress={() => {
                    setShowDocumentModal(false);
                    handleUpdateDocument(selectedDocument);
                  }}
                  variant="outline"
                  style={styles.modalActionButton}
                />
                <Button
                  title="Delete"
                  onPress={() => {
                    setShowDocumentModal(false);
                    handleDeleteDocument(selectedDocument);
                  }}
                  style={[
                    styles.modalActionButton,
                    { backgroundColor: COLORS.error },
                  ]}
                />
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={styles.container}>
        <LoadingSpinner text="Loading documents..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {renderHeader()}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {renderQuickUpload()}
        {renderDocumentStats()}
        {renderDocumentsList()}
      </ScrollView>

      {renderDocumentModal()}

      {uploading && <LoadingSpinner overlay text="Uploading document..." />}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    backgroundColor: '#FFFFFF',
    padding: SPACING.lg,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    padding: SPACING.sm,
    marginRight: SPACING.md,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  headerSubtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  scrollContent: {
    paddingBottom: SPACING.xl,
  },
  section: {
    backgroundColor: '#FFFFFF',
    marginTop: SPACING.md,
    padding: SPACING.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  documentCount: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  documentCountText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginLeft: SPACING.xs,
  },

  // Quick Upload
  uploadGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  uploadCard: {
    width: '48%',
    backgroundColor: '#F8F9FA',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  uploadIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: SPACING.md,
  },
  uploadTitle: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: SPACING.xs,
  },
  uploadDescription: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.md,
    lineHeight: 16,
  },
  addFileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addFileText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '500',
    marginLeft: SPACING.xs,
  },

  // Stats Grid
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCard: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    alignItems: 'center',
    marginHorizontal: SPACING.xs,
  },
  statNumber: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginTop: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  statLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },

  // Documents List
  documentsList: {
    gap: SPACING.md,
  },
  documentItem: {
    flexDirection: 'row',
    backgroundColor: '#F8F9FA',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    alignItems: 'center',
  },
  documentPreview: {
    position: 'relative',
    marginRight: SPACING.md,
  },
  documentImage: {
    width: 60,
    height: 60,
    borderRadius: BORDER_RADIUS.md,
  },
  documentIcon: {
    width: 60,
    height: 60,
    borderRadius: BORDER_RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  documentInfo: {
    flex: 1,
  },
  documentTitle: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  documentType: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  documentMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.xs,
  },
  documentSize: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  documentDate: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  documentStatus: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
  },
  documentActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  actionButton: {
    padding: SPACING.sm,
    borderRadius: BORDER_RADIUS.sm,
    backgroundColor: '#FFFFFF',
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    padding: SPACING.xl,
  },
  emptyStateTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  emptyStateText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.xl,
    width: '100%',
    maxWidth: 400,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  modalTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    flex: 1,
  },
  closeButton: {
    padding: SPACING.sm,
  },
  modalPreview: {
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
  },
  modalImage: {
    width: '100%',
    height: '100%',
  },
  modalIconContainer: {
    alignItems: 'center',
  },
  modalIconText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
  },
  documentDetails: {
    padding: SPACING.lg,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  detailLabel: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  detailValue: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textPrimary,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    marginLeft: SPACING.xs,
  },
  modalActions: {
    flexDirection: 'row',
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  modalActionButton: {
    flex: 1,
  },
});

export default DocumentManagement;
