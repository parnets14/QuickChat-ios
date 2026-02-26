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
import { fixImageUrl } from '../../services/api';
import { useTranslation } from 'react-i18next';

const DocumentManagement = ({ navigation }) => {
  const { t } = useTranslation();
  const user = useSelector(selectUser);
  const tokens = useSelector(selectTokens);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showDocumentModal, setShowDocumentModal] = useState(false);
  const [selectedUploadType, setSelectedUploadType] = useState(null);
  const [selectedDocument, setSelectedDocument] = useState(null);

  // Check if profile is verified
  const isProfileVerified = user?.providerVerificationStatus === 'verified';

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
      name: t('documents.profilePhoto'),
      icon: 'person',
      color: '#1BB4AD',
      description: t('documents.profilePhotoDesc'),
      accept: 'image/*',
      endpoint: '/users/profile-photo',
    },
    {
      id: 'portfolio',
      name: t('documents.portfolio'),
      icon: 'briefcase',
      color: '#7C3AED',
      description: t('documents.portfolioDesc'),
      accept: 'image/*',
      endpoint: '/users/portfolio',
    },
    {
      id: 'id',
      name: t('documents.idProof'),
      icon: 'shield',
      color: '#059B68',
      description: t('documents.idProofDesc'),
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
          t('documents.authRequired'),
          t('documents.pleaseLogin'),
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
        // Store documents as-is - fixImageUrl will handle URL formatting when displaying
        const documentsWithFixedUrls = (result.data.documents || []).map(
          doc => {
            let fixedUrl = doc.url;
            console.log("Original document URL==>", fixedUrl);
            
            // Skip file:// URLs (local cache) - they should be replaced with server URLs
            if (fixedUrl && fixedUrl.startsWith('file://')) {
              console.log('⚠️ Skipping file:// URL:', fixedUrl);
              fixedUrl = null; // This will show placeholder instead
            }
            // Don't modify URLs here - let fixImageUrl handle it when displaying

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
      t('documents.uploadDocument'),
      `${t('documents.chooseUploadMethod')} ${getTypeInfo(documentType).name}`,
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('documents.camera'), onPress: () => openCamera(documentType) },
        { text: t('documents.gallery'), onPress: () => openGallery(documentType) },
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
      t('documents.aadharCardNumber'),
      t('documents.enterAadharNumber'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('documents.upload'),
          onPress: aadharNumber => {
            if (aadharNumber && aadharNumber.length === 12) {
              uploadAadharDocument(asset, aadharNumber);
            } else {
              Alert.alert(
                t('common.error'),
                t('documents.validAadharNumber'),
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
          t('common.success'),
          t('documents.aadharUploadSuccess'),
        );
        await fetchDocuments(); // Refresh documents list
      } else {
        throw new Error(result.message || t('documents.uploadFailed'));
      }
    } catch (error) {
      console.error('Error uploading Aadhar:', error);
      Alert.alert(t('common.error'), error.message || t('documents.failedToUploadAadhar'));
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
        Alert.alert(t('common.success'), t('documents.documentUploadSuccess'));
        await fetchDocuments(); // Refresh documents list
      } else {
        throw new Error(result.message || t('documents.uploadFailed'));
      }
    } catch (error) {
      console.error('Error uploading document:', error);
      Alert.alert(t('common.error'), error.message || t('documents.failedToUploadDocument'));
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
        Alert.alert(t('common.success'), t('documents.documentUpdateSuccess'));
        await fetchDocuments(); // Refresh documents list
      } else {
        throw new Error(result.message || t('documents.updateFailed'));
      }
    } catch (error) {
      console.error('Error updating document:', error);
      Alert.alert(t('common.error'), error.message || t('documents.failedToUpdateDocument'));
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDocument = document => {
    Alert.alert(
      t('documents.deleteDocument'),
      `${t('documents.confirmDelete')} ${document.name}?`,
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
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
        Alert.alert(t('common.success'), t('documents.documentDeleteSuccess'));
        await fetchDocuments(); // Refresh documents list
      } else {
        throw new Error(result.message || t('documents.deleteFailed'));
      }
    } catch (error) {
      console.error('Error deleting document:', error);
      Alert.alert(t('common.error'), error.message || t('documents.failedToDeleteDocument'));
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
        <Text style={styles.headerTitle}>{t('documents.title')}</Text>
        <Text style={styles.headerSubtitle}>
          {t('documents.subtitle')}
        </Text>
      </View>
    </View>
  );

  const renderDocumentSummary = () => (
    <View style={styles.summarySection}>
      <Text style={styles.summaryText}>
        {documentSummary.verified} {t('documents.of')} {documentSummary.total} {t('documents.documentsVerified')}
      </Text>
    </View>
  );

  const renderQuickUpload = () => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('documents.quickUpload')}</Text>
        <View style={styles.documentCount}>
          <VectorIcon name="document" size={16} color={COLORS.textSecondary} />
          <Text style={styles.documentCountText}>
            {documentSummary.total} {t('documents.documents')}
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
                {t('documents.addFile')}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderDocumentStats = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('documents.documentStatus')}</Text>

      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <VectorIcon
            name="checkmark-circle"
            size={24}
            color={COLORS.success}
          />
          <Text style={styles.statNumber}>{documentSummary.verified}</Text>
          <Text style={styles.statLabel}>{t('documents.verified')}</Text>
        </View>

        <View style={styles.statCard}>
          <VectorIcon name="clock" size={24} color={COLORS.warning} />
          <Text style={styles.statNumber}>{documentSummary.pending}</Text>
          <Text style={styles.statLabel}>{t('documents.pending')}</Text>
        </View>

        <View style={styles.statCard}>
          <VectorIcon name="close" size={24} color={COLORS.error} />
          <Text style={styles.statNumber}>{documentSummary.rejected}</Text>
          <Text style={styles.statLabel}>{t('documents.rejected')}</Text>
        </View>

        <View style={styles.statCard}>
          <VectorIcon name="document" size={24} color={COLORS.primary} />
          <Text style={styles.statNumber}>{documentSummary.total}</Text>
          <Text style={styles.statLabel}>{t('documents.total')}</Text>
        </View>
      </View>
    </View>
  );

  const renderDocumentsList = () => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('documents.yourDocuments')}</Text>

      {documents.length === 0 ? (
        <View style={styles.emptyState}>
          <VectorIcon name="document" size={48} color={COLORS.textSecondary} />
          <Text style={styles.emptyStateTitle}>{t('documents.noDocuments')}</Text>
          <Text style={styles.emptyStateText}>
            {t('documents.startUploadingDocument')}
          </Text>
          <Button
            title={t('documents.uploadDocument')}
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
                          <Text style={styles.verifiedText}>{t('documents.verified').toUpperCase()}</Text>
                        </View>
                      )}
                      {document.status === 'pending' && (
                        <View style={styles.pendingBadge}>
                          <VectorIcon name="clock" size={10} color="#FFFFFF" />
                          <Text style={styles.pendingText}>{t('documents.pending').toUpperCase()}</Text>
                        </View>
                      )}
                      {document.status === 'rejected' && (
                        <View style={styles.rejectedBadge}>
                          <VectorIcon name="close" size={10} color="#FFFFFF" />
                          <Text style={styles.rejectedText}>{t('documents.rejected').toUpperCase()}</Text>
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
                      source={{ uri: fixImageUrl(document.url) }}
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
                    <Text style={styles.actionBtnText}>{t('documents.view')}</Text>
                  </TouchableOpacity>

                  {!(isProfileVerified && document.type === 'id') && (
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.editBtn]}
                      onPress={() => handleUpdateDocument(document)}
                    >
                      <VectorIcon name="create" size={18} color="#FFFFFF" />
                      <Text style={styles.actionBtnText}>{t('common.edit')}</Text>
                    </TouchableOpacity>
                  )}
                  
                  {isProfileVerified && document.type === 'id' && (
                    <View style={[styles.actionBtn, styles.disabledBtn]}>
                      <VectorIcon name="lock-closed" size={18} color="#9CA3AF" />
                      <Text style={styles.disabledBtnText}>{t('common.edit')}</Text>
                    </View>
                  )}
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
                      source={{ uri: fixImageUrl(selectedDocument.url) }}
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
                        {t('documents.previewNotAvailable')}
                      </Text>
                      <Text style={styles.modalIconSubtext}>
                        {t('documents.fileType')}:{' '}
                        {selectedDocument.url
                          ?.split('.')
                          .pop()
                          ?.toUpperCase() || t('documents.unknown')}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Document Details */}
                <View style={styles.documentDetails}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{t('documents.documentType')}</Text>
                    <Text style={styles.detailValue}>
                      {getTypeInfo(selectedDocument.type).name}
                    </Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{t('documents.fileSize')}</Text>
                    <Text style={styles.detailValue}>
                      {selectedDocument.size || '2.5 MB'}
                    </Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{t('documents.uploadDate')}</Text>
                    <Text style={styles.detailValue}>
                      {formatDate(selectedDocument.date)}
                    </Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{t('documents.verificationStatus')}</Text>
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
                {!(isProfileVerified && selectedDocument.type === 'id') ? (
                  <>
                    <TouchableOpacity
                      style={[styles.modalActionButton, styles.updateButton]}
                      onPress={() => {
                        setShowDocumentModal(false);
                        handleUpdateDocument(selectedDocument);
                      }}
                    >
                      <VectorIcon name="create" size={20} color="#FFFFFF" />
                      <Text style={styles.modalActionButtonText}>{t('documents.update')}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.modalActionButton, styles.deleteButton]}
                      onPress={() => {
                        setShowDocumentModal(false);
                        handleDeleteDocument(selectedDocument);
                      }}
                    >
                      <VectorIcon name="trash" size={20} color="#FFFFFF" />
                      <Text style={styles.modalActionButtonText}>{t('common.delete')}</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <View style={styles.verifiedLockBanner}>
                    <VectorIcon name="shield-checkmark" size={20} color="#10B981" />
                    <Text style={styles.verifiedLockText}>
                    {selectedDocument.status.toUpperCase()}
                    </Text>
                  </View>
                )}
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
        <LoadingSpinner text={t('documents.loadingDocuments')} />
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

      {uploading && <LoadingSpinner overlay text={t('documents.uploadingDocument')} />}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    backgroundColor: COLORS.primary,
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
    color: COLORS.primary,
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
    backgroundColor: COLORS.primary,
    borderBottomLeftRadius: 16,
  },
  editBtn: {
    backgroundColor: '#FF9800',
    borderBottomRightRadius: 16,
  },
  disabledBtn: {
    backgroundColor: '#E5E7EB',
    borderBottomRightRadius: 16,
  },
  disabledBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#9CA3AF',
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
  verifiedLockBanner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D1FAE5',
    paddingVertical: SPACING.md,
    borderRadius: 12,
    gap: SPACING.sm,
  },
  verifiedLockText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#065F46',
  },
});

export default DocumentManagement;
