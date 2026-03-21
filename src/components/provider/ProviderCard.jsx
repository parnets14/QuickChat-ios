import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import VectorIcon from '../common/VectorIcon';
import { fixImageUrl } from '../../services/api';

const ProviderCard = ({
  provider,
  onPress,
  onConsultationPress,
  style = {},
}) => {
  const { t } = useTranslation();
  // Helper function to get rating value
  const getRatingValue = () => {
    if (typeof provider.rating === 'number') {
      return provider.rating;
    }
    if (provider.rating && typeof provider.rating.average === 'number') {
      return provider.rating.average;
    }
    return 0;
  };

  // Helper function to get review count
  const getReviewCount = () => {
    if (provider.totalReviews) return provider.totalReviews;
    if (provider.rating && provider.rating.count) return provider.rating.count;
    return 0;
  };

  // Check if provider is available
  const isAvailable = provider.consultationStatus === 'available';

  // Helper function to get valid image URL
  const getValidImageUrl = imageUrl => {
    return fixImageUrl(imageUrl);
  };

  const renderRating = () => {
    const ratingValue = getRatingValue();
    const reviewCount = getReviewCount();
    const stars = Math.floor(ratingValue);
    const hasHalfStar = ratingValue % 1 >= 0.5;

    return (
      <View style={styles.ratingContainer}>
        <View style={styles.starsContainer}>
          {[...Array(5)].map((_, index) => (
            <VectorIcon
              key={index}
              name="star"
              size={14}
              color={
                index < stars || (index === stars && hasHalfStar)
                  ? '#FFD700'
                  : '#E5E7EB'
              }
              filled={index < stars || (index === stars && hasHalfStar)}
            />
          ))}
        </View>
        <Text style={styles.ratingText}>
          {ratingValue > 0 ? ratingValue.toFixed(1) : '0.0'}
        </Text>
        <Text style={styles.reviewCount}>({reviewCount})</Text>
      </View>
    );
  };

  const renderOnlineStatus = () => {
    const isAvailable = provider.consultationStatus === 'available';

    return (
      <View
        style={[
          styles.statusBadge,
          isAvailable ? styles.available : styles.unavailable,
        ]}
      >
        <View
          style={[
            styles.statusDot,
            isAvailable ? styles.availableDot : styles.unavailableDot,
          ]}
        />
        <Text
          style={[
            styles.statusText,
            isAvailable ? styles.availableText : styles.unavailableText,
          ]}
        >
          {isAvailable ? t('provider.available') : provider.consultationStatus || t('provider.offline')}
        </Text>
      </View>
    );
  };

  return (
    <TouchableOpacity
      style={[styles.card, style]}
      onPress={() => onPress(provider)}
      activeOpacity={0.95}
    >
      {/* Header Section */}
      <View style={styles.header}>
        <View style={styles.avatarContainer}>
          {(() => {
            const validImageUrl = getValidImageUrl(provider.profilePhoto);
            console.log('🖼️ ProviderCard Image URL:', {
              providerId: provider._id,
              originalUrl: provider.profilePhoto,
              fixedUrl: validImageUrl,
            });
            return validImageUrl ? (
              <Image
                source={{ uri: validImageUrl }}
                style={styles.avatar}
                onError={error => {
                  console.log('❌ ProviderCard Image failed to load:', {
                    url: validImageUrl,
                    error: error.nativeEvent.error,
                    provider: provider.fullName || provider.name,
                  });
                }}
                onLoad={() => {
                  console.log('✅ ProviderCard Image loaded:', {
                    url: validImageUrl,
                    provider: provider.fullName || provider.name,
                  });
                }}
                onLoadStart={() => {
                  console.log(
                    '🔄 ProviderCard Image loading started:',
                    validImageUrl,
                  );
                }}
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarText}>
                  {(provider.fullName || provider.name || 'P')
                    .charAt(0)
                    .toUpperCase()}
                </Text>
              </View>
            );
          })()}
          {provider.isVerified && (
            <View style={styles.verifiedBadge}>
              <VectorIcon name="checkmark" size={12} color={COLORS.surface} />
            </View>
          )}
        </View>

        <View style={styles.providerInfo}>
          <Text style={styles.name} numberOfLines={1}>
            {provider.fullName}
          </Text>
          <Text style={styles.profession} numberOfLines={1}>
            {provider.profession}
          </Text>
          {renderRating()}

          {/* Recommended Badge */}
          {provider.isRecommended && (
            <View style={styles.recommendedBadge}>
              <Text style={styles.recommendedText}>⭐ Recommended</Text>
            </View>
          )}

          {/* Location */}
          {(provider.place || provider.location) && (
            <View style={styles.locationContainer}>
              <VectorIcon
                name="location"
                size={12}
                color={COLORS.textSecondary}
              />
              <Text style={styles.locationText} numberOfLines={1}>
                {provider.place
                  ? `${provider.place.city || ''}, ${
                      provider.place.state || ''
                    }`
                      .trim()
                      .replace(/^,|,$/, '') || 'India'
                  : provider.location || 'India'}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.statusContainer}>{renderOnlineStatus()}</View>
      </View>

      {/* Skills and Languages in one row */}
      <View style={styles.infoRow}>
        {/* Skills */}
        {provider.skills && provider.skills.length > 0 && (
          <View style={styles.infoSection}>
            <Text style={styles.infoLabel}>{t('provider.skills')}</Text>
            <View style={styles.tagsContainer}>
              {provider.skills.slice(0, 2).map((skill, index) => (
                <View key={index} style={styles.skillTag}>
                  <Text style={styles.skillText}>{skill}</Text>
                </View>
              ))}
              {provider.skills.length > 2 && (
                <View style={styles.skillTag}>
                  <Text style={styles.skillText}>
                    +{provider.skills.length - 2}
                  </Text>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Languages */}
        {provider.languagesKnown && provider.languagesKnown.length > 0 && (
          <View style={styles.infoSection}>
            <Text style={styles.infoLabel}>{t('provider.languages')}</Text>
            <View style={styles.tagsContainer}>
              {provider.languagesKnown.slice(0, 2).map((language, index) => (
                <View key={index} style={styles.languageTag}>
                  <Text style={styles.languageText}>{language}</Text>
                </View>
              ))}
              {provider.languagesKnown.length > 2 && (
                <View style={styles.languageTag}>
                  <Text style={styles.languageText}>
                    +{provider.languagesKnown.length - 2}
                  </Text>
                </View>
              )}
            </View>
          </View>
        )}
      </View>

      {/* Simplified Pricing */}
      <View style={styles.pricingRow}>
        <View style={styles.priceItem}>
          <VectorIcon name="chatbubble" size={14} color="#1BB4AD" />
          <Text style={styles.priceLabel}>{t('provider.chat')}</Text>
          <Text style={styles.priceValue}>{t('provider.free')}</Text>
        </View>

        {(provider.consultationModes?.audio ||
          provider.consultationModes?.video) && (
          <View style={styles.priceItem}>
            <View style={styles.callIcons}>
              <VectorIcon name="mic" size={12} color="#7C3AED" />
              <VectorIcon name="videocam" size={12} color="#DC2626" />
            </View>
            <Text style={styles.priceLabel}>{t('provider.audioAndVideo')}</Text>
            <Text style={styles.priceValue}>
              ₹
              {provider.rates?.perMinute?.audioVideo ??
                provider.rates?.perMinute?.audio ??
                provider.rates?.audio ??
                provider.rates?.video ??
                50}
              {t('provider.perMin')}
            </Text>
          </View>
        )}
      </View>

      {/* Quick Actions - Simplified */}
      <View style={styles.quickActionsRow}>
        {provider.consultationModes?.chat && (
          <TouchableOpacity
            style={[
              styles.quickActionBtn,
              styles.chatBtn,
              !isAvailable && styles.disabledBtn,
            ]}
            onPress={() =>
              isAvailable &&
              onConsultationPress &&
              onConsultationPress(provider, 'chat')
            }
            disabled={!isAvailable}
          >
            <VectorIcon name="chatbubble" size={16} color="#FFFFFF" />
            <Text
              style={[
                styles.actionBtnText,
                !isAvailable && styles.disabledText,
              ]}
            >
              {t('provider.chat')}
            </Text>
          </TouchableOpacity>
        )}

        {provider.consultationModes?.audio && (
          <TouchableOpacity
            style={[
              styles.quickActionBtn,
              styles.audioBtn,
              !isAvailable && styles.disabledBtn,
            ]}
            onPress={() =>
              isAvailable &&
              onConsultationPress &&
              onConsultationPress(provider, 'audio')
            }
            disabled={!isAvailable}
          >
            <VectorIcon name="mic" size={16} color="#FFFFFF" />
            <Text
              style={[
                styles.actionBtnText,
                !isAvailable && styles.disabledText,
              ]}
            >
              {t('provider.audio')}
            </Text>
          </TouchableOpacity>
        )}

        {provider.consultationModes?.video && (
          <TouchableOpacity
            style={[
              styles.quickActionBtn,
              styles.videoBtn,
              !isAvailable && styles.disabledBtn,
            ]}
            onPress={() =>
              isAvailable &&
              onConsultationPress &&
              onConsultationPress(provider, 'video')
            }
            disabled={!isAvailable}
          >
            <VectorIcon name="videocam" size={16} color="#FFFFFF" />
            <Text
              style={[
                styles.actionBtnText,
                !isAvailable && styles.disabledText,
              ]}
            >
              {t('provider.video')}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },

  // Header Section
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
  },
  avatarContainer: {
    position: 'relative',
    marginRight: SPACING.md,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: BORDER_RADIUS.xl,
    backgroundColor: '#F3F4F6',
  },
  avatarPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: BORDER_RADIUS.xl,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.success,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: COLORS.surface,
  },
  providerInfo: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  name: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  profession: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  starsContainer: {
    flexDirection: 'row',
    marginRight: SPACING.xs,
    alignItems: 'center',
  },
  ratingText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginRight: SPACING.xs,
  },
  reviewCount: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
  },
  recommendedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: BORDER_RADIUS.sm,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    alignSelf: 'flex-start',
    marginBottom: SPACING.xs,
  },
  recommendedText: {
    fontSize: FONT_SIZES.xs,
    color: '#92400E',
    fontWeight: '700',
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    marginLeft: SPACING.xs,
    flex: 1,
  },
  statusContainer: {
    alignItems: 'flex-end',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.lg,
  },
  available: {
    backgroundColor: '#10B981' + '20',
  },
  unavailable: {
    backgroundColor: '#EF4444' + '20',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: SPACING.xs,
  },
  availableDot: {
    backgroundColor: '#10B981',
  },
  unavailableDot: {
    backgroundColor: '#EF4444',
  },
  statusText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: 'bold',
  },
  availableText: {
    color: '#10B981',
  },
  unavailableText: {
    color: '#EF4444',
  },

  // Info Row (Skills & Languages)
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  infoSection: {
    flex: 1,
    marginHorizontal: SPACING.xs,
  },
  infoLabel: {
    fontSize: FONT_SIZES.xs,
    fontWeight: 'bold',
    color: COLORS.textSecondary,
    letterSpacing: 0.5,
    marginBottom: SPACING.xs,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  skillTag: {
    backgroundColor: COLORS.primary + '15',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.sm,
    marginRight: SPACING.xs,
    marginBottom: SPACING.xs,
  },
  skillText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.primary,
    fontWeight: '600',
  },
  languageTag: {
    backgroundColor: '#1AB5AF' + '15',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.sm,
    marginRight: SPACING.xs,
    marginBottom: SPACING.xs,
  },
  languageText: {
    fontSize: FONT_SIZES.xs,
    color: '#1AB5AF',
    fontWeight: '600',
  },

  // Pricing Row
  pricingRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#F0F9FF',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  priceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  callIcons: {
    flexDirection: 'row',
    gap: 2,
  },
  priceLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    marginLeft: SPACING.sm,
  },
  priceValue: {
    fontSize: FONT_SIZES.sm,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginLeft: SPACING.xs,
  },

  // Quick Actions Row
  quickActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    gap: SPACING.sm,
  },
  quickActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    flex: 1,
    justifyContent: 'center',
    gap: SPACING.xs,
  },
  chatBtn: {
    backgroundColor: '#1BB4AD',
  },
  audioBtn: {
    backgroundColor: '#7C3AED',
  },
  videoBtn: {
    backgroundColor: '#DC2626',
  },
  disabledBtn: {
    backgroundColor: '#9CA3AF',
    opacity: 0.6,
  },
  actionBtnText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});

export default ProviderCard;
