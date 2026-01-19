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

  // Load fresh user data from server
  const loadFreshUserData = async () => {
    try {
      const accessToken = getAccessToken();
      if (!accessToken) {
        console.log('❌ No access token available for fresh user data');
        return null;
      }

      console.log('🔄 Loading fresh user data from server...');
      const response = await fetch(`${API_BASE_URL}/auth/me`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();
      if (result.success && result.data) {
        console.log('✅ Fresh user data loaded:', result.data);
        return result.data;
      } else {
        console.log('❌ Failed to load fresh user data:', result.message);
        return null;
      }
    } catch (error) {
      console.error('❌ Error loading fresh user data:', error);
      return null;
    }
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

      // Load fresh user data to get updated profile photo URLs
      await loadFreshUserData();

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
        // Fix URLs: replace localhost with the actual IP from API_BASE_URL and handle file:// URLs
        const documentsWithFixedUrls = (result.data.documents || []).map(
          doc => {
            let fixedUrl = doc.url;

            // Skip file:// URLs (local cache) - they should be replaced with server URLs
            if (fixedUrl && fixedUrl.startsWith('file://')) {
              console.log('⚠️ Skipping file:// URL:', fixedUrl);
              fixedUrl = null; // This will show placeholder instead
            } else if (fixedUrl) {
              // Fix localhost URLs
              fixedUrl = fixedUrl.replace(
                'https://skillhub-a00h.onrender.com',
                API_BASE_URL.replace('/api', ''),
              );
            }

            return {
              ...doc,
              url: fixedUrl,
            };
          },
        );

        setDocuments(documentsWithFixedUrls);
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
    // Load fresh user data along with documents
    await loadFreshUserData();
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
        <VectorIcon name="arrow-back" size={24} color="#FFFFFF" />
      </TouchableOpacity>
      <View style={styles.headerContent}>
        <Text style={styles.headerTitle}>Document Manager</Text>
        <Text style={styles.headerSubtitle}>
          Securely upload, view, and manage all your professional documents
        </Text>
      </View>
    </View>
  );

  const renderDocumentSummary = () => (
    <View style={styles.summarySection}>
      <Text style={styles.summaryText}>
        {documentSummary.verified} of {documentSummary.total} documents verified
      </Text>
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
            Start by uploading your first document using the profile settings
          </Text>
          <Button
            title="Upload Document"
            onPress={() => navigation.navigate('ProviderProfileManagement')}
            style={styles.uploadButton}
          />
        </View>
      ) : (
        <View style={styles.documentsGrid}>
          {documents.map(document => {
            const typeInfo = getTypeInfo(document.type);
            return (
              <View key={document.id} style={styles.documentCard}>
                {/* Document Header with Status Badge on Top */}
                <View style={styles.documentCardHeader}>
                  {/* Top Row: Icon and Status Badge */}
                  <View style={styles.documentTopRow}>
                    <VectorIcon
                      name={typeInfo.icon}
                      size={20}
                      color={typeInfo.color}
                    />
                    <View style={styles.statusBadgeContainer}>
                      {document.status === 'verified' && (
                        <View style={styles.verifiedBadge}>
                          <VectorIcon
                            name="checkmark-circle"
                            size={10}
                            color="#FFFFFF"
                          />
                          <Text style={styles.verifiedText}>VERIFIED</Text>
                        </View>
                      )}
                      {document.status === 'pending' && (
                        <View style={styles.pendingBadge}>
                          <VectorIcon name="clock" size={10} color="#FFFFFF" />
                          <Text style={styles.pendingText}>PENDING</Text>
                        </View>
                      )}
                      {document.status === 'rejected' && (
                        <View style={styles.rejectedBadge}>
                          <VectorIcon name="close" size={10} color="#FFFFFF" />
                          <Text style={styles.rejectedText}>REJECTED</Text>
                        </View>
                      )}
                    </View>
                  </View>

                  {/* Bottom Row: Document Name */}
                  <View style={styles.documentNameRow}>
                    <Text style={styles.documentCardTitle}>
                      {typeInfo.name}
                    </Text>
                  </View>
                </View>

                {/* Document Preview Image */}
                <TouchableOpacity
                  style={styles.documentImageContainer}
                  onPress={() => handleViewDocument(document)}
                >
                  {isImageFile(document.url) ? (
                    <Image
                      source={{ uri: document.url }}
                      style={styles.documentCardImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.documentPlaceholder}>
                      <VectorIcon
                        name="document"
                        size={48}
                        color={COLORS.textSecondary}
                      />
                      <Text style={styles.documentPlaceholderText}>
                        {document.name}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>

                {/* Document Meta Info */}
                <View style={styles.documentCardMeta}>
                  <View style={styles.metaRow}>
                    <VectorIcon
                      name="calendar"
                      size={14}
                      color={COLORS.textSecondary}
                    />
                    <Text style={styles.metaText}>
                      {formatDate(document.date)}
                    </Text>
                  </View>
                  <View style={styles.metaRow}>
                    <VectorIcon
                      name="document"
                      size={14}
                      color={COLORS.textSecondary}
                    />
                    <Text style={styles.metaText}>
                      {document.size || '2.5 MB'}
                    </Text>
                  </View>
                </View>

                {/* Action Buttons */}
                <View style={styles.documentCardActions}>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.viewBtn]}
                    onPress={() => handleViewDocument(document)}
                  >
                    <VectorIcon name="eye" size={18} color="#FFFFFF" />
                    <Text style={styles.actionBtnText}>View</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtn, styles.editBtn]}
                    onPress={() => handleUpdateDocument(document)}
                  >
                    <VectorIcon name="create" size={18} color="#FFFFFF" />
                    <Text style={styles.actionBtnText}>Edit</Text>
                  </TouchableOpacity>
                </View>
              </View>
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
      animationType="fade"
      onRequestClose={() => setShowDocumentModal(false)}
    >
      <View style={styles.modalOverlay}>
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setShowDocumentModal(false)}
        />
        <View style={styles.modalContent}>
          {selectedDocument && (
            <>
              {/* Modal Header */}
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderInfo}>
                  <Text style={styles.modalTitle} numberOfLines={1}>
                    {getTypeInfo(selectedDocument.type).name}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    {selectedDocument.size || '2.5 MB'} •{' '}
                    {formatDate(selectedDocument.date)}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={() => setShowDocumentModal(false)}
                >
                  <VectorIcon
                    name="close"
                    size={24}
                    color={COLORS.textPrimary}
                  />
                </TouchableOpacity>
              </View>

              {/* Document Preview - Full Screen */}
              <ScrollView
                style={styles.modalScrollView}
                contentContainerStyle={styles.modalScrollContent}
                showsVerticalScrollIndicator={false}
              >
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
                      <Text style={styles.modalIconSubtext}>
                        File type:{' '}
                        {selectedDocument.url
                          ?.split('.')
                          .pop()
                          ?.toUpperCase() || 'Unknown'}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Document Details */}
                <View style={styles.documentDetails}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Document Type</Text>
                    <Text style={styles.detailValue}>
                      {getTypeInfo(selectedDocument.type).name}
                    </Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>File Size</Text>
                    <Text style={styles.detailValue}>
                      {selectedDocument.size || '2.5 MB'}
                    </Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Upload Date</Text>
                    <Text style={styles.detailValue}>
                      {formatDate(selectedDocument.date)}
                    </Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Verification Status</Text>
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
              </ScrollView>

              {/* Action Buttons - Fixed at Bottom */}
              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[styles.modalActionButton, styles.updateButton]}
                  onPress={() => {
                    setShowDocumentModal(false);
                    handleUpdateDocument(selectedDocument);
                  }}
                >
                  <VectorIcon name="create" size={20} color="#FFFFFF" />
                  <Text style={styles.modalActionButtonText}>Update</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalActionButton, styles.deleteButton]}
                  onPress={() => {
                    setShowDocumentModal(false);
                    handleDeleteDocument(selectedDocument);
                  }}
                >
                  <VectorIcon name="trash" size={20} color="#FFFFFF" />
                  <Text style={styles.modalActionButtonText}>Delete</Text>
                </TouchableOpacity>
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
        {renderDocumentSummary()}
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
    backgroundColor: '#F5F5F5',
  },
  header: {
    backgroundColor: '#2196F3',
    padding: SPACING.lg,
    paddingTop: SPACING.xl,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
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
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: SPACING.xs,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#FFFFFF',
    opacity: 0.9,
  },
  summarySection: {
    backgroundColor: '#FFFFFF',
    padding: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  summaryText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2196F3',
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  scrollContent: {
    paddingBottom: SPACING.xl,
  },
  section: {
    backgroundColor: '#F5F5F5',
    padding: SPACING.lg,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
  },

  // Documents Grid
  documentsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  documentCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: SPACING.lg,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    overflow: 'hidden',
  },
  documentCardHeader: {
    padding: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  documentTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.xs,
  },
  statusBadgeContainer: {
    alignItems: 'flex-end',
  },
  documentNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 24, // Align with icon
  },
  documentTypeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    flex: 1,
    marginRight: SPACING.xs,
  },
  documentCardTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10B981',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 3,
    minWidth: 70,
    maxWidth: 70,
    justifyContent: 'center',
    flexShrink: 0,
  },
  verifiedText: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  pendingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F59E0B',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 3,
    minWidth: 70,
    maxWidth: 70,
    justifyContent: 'center',
    flexShrink: 0,
  },
  pendingText: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  rejectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EF4444',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 3,
    minWidth: 70,
    maxWidth: 70,
    justifyContent: 'center',
    flexShrink: 0,
  },
  rejectedText: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  documentImageContainer: {
    width: '100%',
    height: 150,
    backgroundColor: '#F3F4F6',
  },
  documentCardImage: {
    width: '100%',
    height: '100%',
  },
  documentPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
  },
  documentPlaceholderText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
    textAlign: 'center',
    paddingHorizontal: SPACING.sm,
  },
  documentCardMeta: {
    padding: SPACING.md,
    paddingTop: SPACING.sm,
    gap: SPACING.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  documentCardActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.md,
    gap: SPACING.xs,
  },
  viewBtn: {
    backgroundColor: '#2196F3',
    borderBottomLeftRadius: 16,
  },
  editBtn: {
    backgroundColor: '#FF9800',
    borderBottomRightRadius: 16,
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.xl * 2,
  },
  emptyStateTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  emptyStateText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingHorizontal: SPACING.xl,
    marginBottom: SPACING.lg,
  },
  uploadButton: {
    marginTop: SPACING.md,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalContent: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    marginTop: 50,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.lg,
    paddingTop: SPACING.xl,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  modalHeaderInfo: {
    flex: 1,
    marginRight: SPACING.md,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  closeButton: {
    padding: SPACING.sm,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
  },
  modalScrollView: {
    flex: 1,
  },
  modalScrollContent: {
    flexGrow: 1,
  },
  modalPreview: {
    minHeight: 400,
    backgroundColor: '#F8F9FA',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalImage: {
    width: '100%',
    height: 400,
  },
  modalIconContainer: {
    alignItems: 'center',
    padding: SPACING.xl,
  },
  modalIconText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
  },
  modalIconSubtext: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
  },
  documentDetails: {
    padding: SPACING.lg,
    backgroundColor: '#FFFFFF',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  detailLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  detailValue: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  modalActions: {
    flexDirection: 'row',
    padding: SPACING.lg,
    gap: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  modalActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.md,
    borderRadius: 12,
    gap: SPACING.xs,
  },
  updateButton: {
    backgroundColor: '#FF9800',
  },
  deleteButton: {
    backgroundColor: '#EF4444',
  },
  modalActionButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});

export default DocumentManagement;
