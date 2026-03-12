import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import VectorIcon from '../common/VectorIcon';
import Button from '../common/Button';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import api from '../../services/api';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const FilterModal = ({ visible, onClose, onApplyFilters, initialFilters = {} }) => {
  const { t } = useTranslation();
  
  // Filter states
  const [language, setLanguage] = useState(initialFilters.language || '');
  const [location, setLocation] = useState(initialFilters.location || '');
  const [skill, setSkill] = useState(initialFilters.skill || '');
  const [profession, setProfession] = useState(initialFilters.profession || '');

  // Dynamic data states
  const [availableLanguages, setAvailableLanguages] = useState([]);
  const [availableCities, setAvailableCities] = useState([]);
  const [availableSkills, setAvailableSkills] = useState([]);
  const [availableProfessions, setAvailableProfessions] = useState([]);
  const [loading, setLoading] = useState(false);

  // Fetch filter options from backend
  useEffect(() => {
    if (visible) {
      fetchFilterOptions();
    }
  }, [visible]);

  const fetchFilterOptions = async () => {
    setLoading(true);
    try {
      // Fetch all providers to extract unique values
      const response = await api.get('/users/search', {
        params: { limit: 1000 } // Get all providers
      });

      console.log('Filter API Response:', response.data);

      let providers = [];
      
      // Handle different response structures
      if (response.data?.success && response.data?.data?.providers) {
        providers = response.data.data.providers;
      } else if (response.data?.data) {
        providers = response.data.data;
      } else if (Array.isArray(response.data)) {
        providers = response.data;
      }

      console.log('Providers count:', providers.length);

      if (providers.length > 0) {
        // Extract unique languages
        const languagesSet = new Set();
        providers.forEach(provider => {
          if (provider.languagesKnown && Array.isArray(provider.languagesKnown)) {
            provider.languagesKnown.forEach(lang => {
              if (lang && lang.trim()) {
                languagesSet.add(lang.trim());
              }
            });
          }
        });

        // Extract unique cities
        const citiesSet = new Set();
        providers.forEach(provider => {
          if (provider.place?.city) {
            citiesSet.add(provider.place.city.trim());
          } else if (provider.location) {
            // Fallback to location field if place.city doesn't exist
            citiesSet.add(provider.location.trim());
          }
        });

        // Extract unique skills
        const skillsSet = new Set();
        providers.forEach(provider => {
          if (provider.skills && Array.isArray(provider.skills)) {
            provider.skills.forEach(skill => {
              if (skill && skill.trim()) {
                skillsSet.add(skill.trim());
              }
            });
          }
        });

        // Extract unique professions
        const professionsSet = new Set();
        providers.forEach(provider => {
          if (provider.profession && provider.profession.trim()) {
            professionsSet.add(provider.profession.trim());
          }
        });

        // Convert sets to sorted arrays
        const languages = Array.from(languagesSet).sort();
        const cities = Array.from(citiesSet).sort();
        const skills = Array.from(skillsSet).sort();
        const professions = Array.from(professionsSet).sort();

        console.log('Extracted filter options:', {
          languages: languages.length,
          cities: cities.length,
          skills: skills.length,
          professions: professions.length
        });

        setAvailableLanguages(languages);
        setAvailableCities(cities);
        setAvailableSkills(skills);
        setAvailableProfessions(professions);
      } else {
        console.log('No providers found, using fallback options');
        // Use fallback options if no providers
        setAvailableLanguages(['English', 'Hindi', 'Bengali', 'Tamil', 'Telugu', 'Marathi', 'Gujarati', 'Kannada', 'Malayalam', 'Punjabi']);
        setAvailableCities(['Mumbai', 'Delhi', 'Bangalore', 'Chennai', 'Hyderabad', 'Kolkata', 'Pune', 'Ahmedabad']);
        setAvailableSkills(['Counseling', 'Career Guidance', 'Life Coaching', 'Business Consulting', 'Legal Advice', 'Financial Planning']);
        setAvailableProfessions(['Psychologist', 'Career Counselor', 'Life Coach', 'Business Consultant', 'Lawyer', 'Financial Advisor']);
      }
    } catch (error) {
      console.error('Error fetching filter options:', error);
      console.error('Error details:', error.response?.data || error.message);
      
      // Set default fallback options if API fails
      setAvailableLanguages(['English', 'Hindi', 'Bengali', 'Tamil', 'Telugu', 'Marathi', 'Gujarati', 'Kannada', 'Malayalam', 'Punjabi']);
      setAvailableCities(['Mumbai', 'Delhi', 'Bangalore', 'Chennai', 'Hyderabad', 'Kolkata', 'Pune', 'Ahmedabad']);
      setAvailableSkills(['Counseling', 'Career Guidance', 'Life Coaching', 'Business Consulting', 'Legal Advice', 'Financial Planning']);
      setAvailableProfessions(['Psychologist', 'Career Counselor', 'Life Coach', 'Business Consultant', 'Lawyer', 'Financial Advisor']);
    } finally {
      setLoading(false);
    }
  };

  // Reset filters when modal opens
  useEffect(() => {
    if (visible) {
      setLanguage(initialFilters.language || '');
      setLocation(initialFilters.location || '');
      setSkill(initialFilters.skill || '');
      setProfession(initialFilters.profession || '');
    }
  }, [visible, initialFilters]);

  const handleApply = () => {
    const filters = {
      language: language.trim(),
      location: location.trim(),
      skill: skill.trim(),
      profession: profession.trim(),
    };
    onApplyFilters(filters);
    onClose();
  };

  const handleClear = () => {
    setLanguage('');
    setLocation('');
    setSkill('');
    setProfession('');
  };

  const hasActiveFilters = language || location || skill || profession;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <TouchableOpacity 
          style={styles.modalBackdrop} 
          activeOpacity={1} 
          onPress={onClose}
        />
        
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={styles.headerLeft}>
              <VectorIcon name="filter-cog-outline" size={24} color={COLORS.primary} />
              <Text style={styles.modalTitle}>{t('search.filters')}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <VectorIcon name="close" size={24} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>

          {/* Filters Content */}
          <ScrollView 
            style={styles.filtersScroll}
            showsVerticalScrollIndicator={false}
          >
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={COLORS.primary} />
                <Text style={styles.loadingText}>{t('common.loading')}</Text>
              </View>
            ) : (
              <>
                {/* Language Filter */}
                {availableLanguages.length > 0 && (
                  <View style={styles.filterSection}>
                    <View style={styles.filterHeader}>
                      <VectorIcon name="language" size={20} color={COLORS.primary} />
                      <Text style={styles.filterLabel}>{t('profile.languages')}</Text>
                      <Text style={styles.filterCount}>({availableLanguages.length})</Text>
                    </View>
                    <View style={styles.chipsContainer}>
                      {availableLanguages.map((lang) => (
                        <TouchableOpacity
                          key={lang}
                          style={[
                            styles.chip,
                            language === lang && styles.chipActive,
                          ]}
                          onPress={() => setLanguage(language === lang ? '' : lang)}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              language === lang && styles.chipTextActive,
                            ]}
                          >
                            {lang}
                          </Text>
                          {language === lang && (
                            <VectorIcon name="checkmark" size={14} color={COLORS.primary} />
                          )}
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}

                {/* Location Filter */}
                {availableCities.length > 0 && (
                  <View style={styles.filterSection}>
                    <View style={styles.filterHeader}>
                      <VectorIcon name="location" size={20} color={COLORS.primary} />
                      <Text style={styles.filterLabel}>{t('search.location')}</Text>
                      <Text style={styles.filterCount}>({availableCities.length})</Text>
                    </View>
                    <View style={styles.chipsContainer}>
                      {availableCities.map((city) => (
                        <TouchableOpacity
                          key={city}
                          style={[
                            styles.chip,
                            location === city && styles.chipActive,
                          ]}
                          onPress={() => setLocation(location === city ? '' : city)}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              location === city && styles.chipTextActive,
                            ]}
                          >
                            {city}
                          </Text>
                          {location === city && (
                            <VectorIcon name="checkmark" size={14} color={COLORS.primary} />
                          )}
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}

                {/* Skill Filter */}
                {availableSkills.length > 0 && (
                  <View style={styles.filterSection}>
                    <View style={styles.filterHeader}>
                      <VectorIcon name="bulb" size={20} color={COLORS.primary} />
                      <Text style={styles.filterLabel}>{t('search.skill')}</Text>
                      <Text style={styles.filterCount}>({availableSkills.length})</Text>
                    </View>
                    <View style={styles.chipsContainer}>
                      {availableSkills.map((skillItem) => (
                        <TouchableOpacity
                          key={skillItem}
                          style={[
                            styles.chip,
                            skill === skillItem && styles.chipActive,
                          ]}
                          onPress={() => setSkill(skill === skillItem ? '' : skillItem)}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              skill === skillItem && styles.chipTextActive,
                            ]}
                          >
                            {skillItem}
                          </Text>
                          {skill === skillItem && (
                            <VectorIcon name="checkmark" size={14} color={COLORS.primary} />
                          )}
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}

                {/* Profession Filter */}
                {availableProfessions.length > 0 && (
                  <View style={styles.filterSection}>
                    <View style={styles.filterHeader}>
                      <VectorIcon name="briefcase" size={20} color={COLORS.primary} />
                      <Text style={styles.filterLabel}>{t('search.profession')}</Text>
                      <Text style={styles.filterCount}>({availableProfessions.length})</Text>
                    </View>
                    <View style={styles.chipsContainer}>
                      {availableProfessions.map((prof) => (
                        <TouchableOpacity
                          key={prof}
                          style={[
                            styles.chip,
                            profession === prof && styles.chipActive,
                          ]}
                          onPress={() => setProfession(profession === prof ? '' : prof)}
                          activeOpacity={0.7}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              profession === prof && styles.chipTextActive,
                            ]}
                          >
                            {prof}
                          </Text>
                          {profession === prof && (
                            <VectorIcon name="checkmark" size={14} color={COLORS.primary} />
                          )}
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}

                {/* No data message */}
                {!loading && 
                 availableLanguages.length === 0 && 
                 availableCities.length === 0 && 
                 availableSkills.length === 0 && 
                 availableProfessions.length === 0 && (
                  <View style={styles.noDataContainer}>
                    <VectorIcon name="information-circle" size={48} color={COLORS.textSecondary} />
                    <Text style={styles.noDataText}>{t('search.noFilterOptionsAvailable')}</Text>
                  </View>
                )}
              </>
            )}
          </ScrollView>

          {/* Footer Actions */}
          <View style={styles.modalFooter}>
            {hasActiveFilters && (
              <TouchableOpacity 
                style={styles.clearButton} 
                onPress={handleClear}
              >
                <VectorIcon name="refresh" size={18} color={COLORS.primary} />
                <Text style={styles.clearButtonText}>{t('search.clearFilters')}</Text>
              </TouchableOpacity>
            )}
            
            <Button
              title={t('search.applyFilters')}
              onPress={handleApply}
              style={styles.applyButton}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalBackdrop: {
    flex: 1,
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: BORDER_RADIUS.xl,
    borderTopRightRadius: BORDER_RADIUS.xl,
    maxHeight: screenHeight * 0.85,
    paddingBottom: SPACING.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  modalTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  closeButton: {
    padding: SPACING.xs,
  },
  filtersScroll: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  filterSection: {
    marginBottom: SPACING.xl,
  },
  filterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  filterLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  filterCount: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    backgroundColor: '#F3F4F6',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    gap: SPACING.xs,
    minHeight: 38,
  },
  chipActive: {
    backgroundColor: COLORS.primary + '15',
    borderColor: COLORS.primary,
    borderWidth: 2,
  },
  chipText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  chipTextActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: SPACING.xxl * 2,
  },
  loadingText: {
    marginTop: SPACING.md,
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
  },
  noDataContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: SPACING.xxl * 2,
  },
  noDataText: {
    marginTop: SPACING.md,
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  modalFooter: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
    marginBottom: SPACING.sm,
    gap: SPACING.xs,
  },
  clearButtonText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.primary,
    fontWeight: '600',
  },
  applyButton: {
    marginTop: 0,
  },
});

export default FilterModal;
