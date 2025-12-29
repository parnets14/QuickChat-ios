import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  FlatList,
  TextInput,
  Modal,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS } from '../../config/constants';
import { searchProviders, getCategories } from '../../store/actions/providerActions';
import {
  selectProviders,
  selectCategories,
  selectProviderLoading,
  selectPagination,
  selectSearchParams,
} from '../../store/slices/providerSlice';
import { selectUser, selectIsAuthenticated } from '../../store/slices/authSlice';

// Import components
import ProviderCard from '../../components/provider/ProviderCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Button from '../../components/common/Button';
import VectorIcon from '../../components/common/VectorIcon';

const SearchScreen = ({ route, navigation }) => {
  const dispatch = useDispatch();
  const { category, quickChat } = route.params || {};
  
  // Selectors
  const providers = useSelector(selectProviders);
  const categories = useSelector(selectCategories);
  const loading = useSelector(selectProviderLoading);
  const pagination = useSelector(selectPagination);
  const searchParams = useSelector(selectSearchParams);
  const user = useSelector(selectUser);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  
  // State
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('fees'); // Default to fees like web
  const [showFilters, setShowFilters] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [availableLanguages, setAvailableLanguages] = useState([]);
  const [filters, setFilters] = useState({
    profession: '',
    language: '',
    maxPrice: '',
    consultationType: quickChat ? 'chat' : '',
  });
  const [tempFilters, setTempFilters] = useState(filters);

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (category || quickChat) {
      handleSearch();
    }
  }, [category, quickChat]);

  // Debounced search like web version
  useEffect(() => {
    const searchTimeout = setTimeout(() => {
      handleSearch();
    }, 500); // Debounce search

    return () => clearTimeout(searchTimeout);
  }, [searchQuery, filters, sortBy]);

  const loadInitialData = useCallback(async () => {
    try {
      console.log('🔄 Loading initial data...');
      await dispatch(getCategories());
      await handleSearch();
      console.log('✅ Initial data loaded');
    } catch (error) {
      console.error('❌ Error loading initial data:', error);
    }
  }, [dispatch, handleSearch]);

  const handleSearch = useCallback(async (loadMore = false) => {
    try {
      const searchFilters = {
        page: loadMore ? (pagination?.page || 1) + 1 : 1,
        limit: 20,
      };

      // Add search query
      if (searchQuery.trim()) {
        searchFilters.q = searchQuery.trim();
      }

      // Add filters (matching web API)
      if (filters.profession) {
        searchFilters.profession = filters.profession;
      }
      if (filters.language) {
        searchFilters.language = filters.language;
      }
      if (filters.maxPrice) {
        searchFilters.maxPrice = filters.maxPrice;
      }
      if (filters.consultationType) {
        searchFilters.consultationType = filters.consultationType;
      }

      console.log('🔍 Searching with filters:', searchFilters);
      
      const result = await dispatch(searchProviders(searchFilters));
      
      console.log('🔍 Search result:', result);
      
      // Extract languages from results for filter dropdown (like web)
      if (result.payload && result.payload.providers) {
        const allLanguages = new Set();
        result.payload.providers.forEach(provider => {
          if (provider.languagesKnown && Array.isArray(provider.languagesKnown)) {
            provider.languagesKnown.forEach(lang => {
              if (lang && lang.trim()) {
                allLanguages.add(lang.trim());
              }
            });
          }
        });
        setAvailableLanguages(Array.from(allLanguages).sort());
      }
    } catch (error) {
      console.error('Error searching providers:', error);
      Alert.alert('Error', 'Failed to search advisors. Please try again.');
    }
  }, [dispatch, searchQuery, filters, pagination?.page]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await handleSearch();
    setRefreshing(false);
  }, [handleSearch]);

  const handleConsultationPress = useCallback((provider, mode) => {
    // Check if provider is available
    if (provider.consultationStatus !== 'available') {
      Alert.alert(
        'Provider Unavailable',
        `${provider.fullName || provider.name} is currently ${provider.consultationStatus}. Please try again later or choose another provider.`
      );
      return;
    }

    // Check authentication like web version
    if (!isAuthenticated) {
      Alert.alert(
        'Authentication Required',
        'Please log in or continue as guest to send consultation requests.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Login', onPress: () => navigation.navigate('Auth') },
        ]
      );
      return;
    }

    // Handle different consultation types
    if (mode === 'chat') {
      // Navigate to chat (free)
      navigation.navigate('Chat', {
        providerId: provider._id,
        providerName: provider.fullName || provider.name,
      });
    } else if (mode === 'audio' || mode === 'video') {
      // Navigate to provider profile for paid consultations
      navigation.navigate('ProviderProfile', {
        providerId: provider._id,
        selectedMode: mode,
      });
    }
  }, [isAuthenticated, navigation]);

  // Sort providers like web version - memoized to prevent re-renders
  const sortedProviders = useMemo(() => {
    let sorted = [...providers];
    
    switch (sortBy) {
      case 'name':
        sorted.sort((a, b) => (a.fullName || a.name || '').localeCompare(b.fullName || b.name || ''));
        break;
      case 'language':
        sorted.sort((a, b) => {
          const aLang = (a.languagesKnown && a.languagesKnown[0]) || '';
          const bLang = (b.languagesKnown && b.languagesKnown[0]) || '';
          return aLang.localeCompare(bLang);
        });
        break;
      case 'rating':
        sorted.sort((a, b) => (b.rating?.average || 0) - (a.rating?.average || 0));
        break;
      case 'fees':
        // Sort by lowest fees (like web)
        sorted.sort((a, b) => {
          const getMainRate = (provider) => {
            const rates = provider.rates || {};
            return rates.perMinute?.audioVideo ?? rates.audio ?? rates.video ?? rates.chat ?? 0;
          };
          return getMainRate(a) - getMainRate(b);
        });
        break;
      default:
        break;
    }
    
    return sorted;
  }, [providers, sortBy]);

  const handleProviderPress = (provider) => {
    console.log('🔍 Navigating to provider profile:', provider._id);
    navigation.navigate('ProviderProfile', { 
      providerId: provider._id,
      provider: provider // Pass the provider data as well for immediate display
    });
  };

  const handleApplyFilters = () => {
    setFilters(tempFilters);
    setShowFilters(false);
    handleSearch();
  };

  const handleClearFilters = () => {
    const clearedFilters = {
      profession: '',
      language: '',
      maxPrice: '',
      consultationType: '',
    };
    setTempFilters(clearedFilters);
    setFilters(clearedFilters);
    setSearchQuery('');
    handleSearch();
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => navigation.goBack()}
      >
        <VectorIcon name="arrow-back" size={24} color={COLORS.textPrimary} />
      </TouchableOpacity>
      
      <Text style={styles.headerTitle}>Find Advisors</Text>
      
      <TouchableOpacity
        style={styles.filterButton}
        onPress={() => setShowFilters(true)}
      >
        <VectorIcon name="analytics" size={20} color={COLORS.primary} />
        {(filters.profession || filters.language || filters.maxPrice || filters.consultationType) && (
          <View style={styles.filterIndicator} />
        )}
      </TouchableOpacity>
    </View>
  );

  const renderSearchSection = () => (
    <View style={styles.searchSection}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <VectorIcon name="search" size={20} color={COLORS.primary} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by anything, name, profession"
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
            placeholderTextColor={COLORS.textSecondary}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              style={styles.clearButton}
              onPress={() => setSearchQuery('')}
            >
              <VectorIcon name="close" size={16} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Filter and Sort Row */}
      <View style={styles.filterSortRow}>
        <TouchableOpacity
          style={styles.filterToggleButton}
          onPress={() => setShowFilters(!showFilters)}
        >
          <VectorIcon name="analytics" size={16} color={COLORS.primary} />
          <Text style={styles.filterToggleText}>Filters</Text>
          {(filters.profession || filters.language || filters.maxPrice || filters.consultationType) && (
            <View style={styles.filterDot} />
          )}
        </TouchableOpacity>
        
        {/* Inline Sort Options */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sortScrollView}>
          <View style={styles.inlineSortOptions}>
            {[
              { value: 'name', label: 'Name', icon: 'person' },
              { value: 'language', label: 'Language', icon: 'chatbubble' },
              { value: 'rating', label: 'Rating', icon: 'star' },
              { value: 'fees', label: 'Fees (Low to High)', icon: 'wallet' }
            ].map((option) => (
              <TouchableOpacity
                key={option.value}
                onPress={() => setSortBy(option.value)}
                style={[
                  styles.inlineSortOption,
                  sortBy === option.value && styles.inlineSortOptionActive
                ]}
              >
                <VectorIcon 
                  name={option.icon} 
                  size={12} 
                  color={sortBy === option.value ? COLORS.surface : COLORS.primary} 
                />
                <Text style={[
                  styles.inlineSortOptionText,
                  sortBy === option.value && styles.inlineSortOptionTextActive
                ]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>
    </View>
  );

  const renderSortOptions = () => (
    <View style={styles.sortSection}>
      <View style={styles.sortHeader}>
        <VectorIcon name="analytics" size={16} color={COLORS.primary} />
        <Text style={styles.sortTitle}>Sort by:</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sortScrollView}>
        <View style={styles.sortOptions}>
          {[
            { value: 'name', label: 'Name', icon: 'person' },
            { value: 'language', label: 'Language', icon: 'chatbubble' },
            { value: 'rating', label: 'Rating', icon: 'star' },
            { value: 'fees', label: 'Fees (Low to High)', icon: 'wallet' }
          ].map((option) => (
            <TouchableOpacity
              key={option.value}
              onPress={() => setSortBy(option.value)}
              style={[
                styles.sortOption,
                sortBy === option.value && styles.sortOptionActive
              ]}
            >
              <VectorIcon 
                name={option.icon} 
                size={14} 
                color={sortBy === option.value ? COLORS.surface : COLORS.primary} 
              />
              <Text style={[
                styles.sortOptionText,
                sortBy === option.value && styles.sortOptionTextActive
              ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );

  const renderResultsHeader = () => (
    <View style={styles.resultsHeader}>
      <Text style={styles.resultsCount}>
        {loading ? 'Searching...' : `Showing all ${sortedProviders.length} advisors`}
      </Text>
    </View>
  );

  const renderProvidersList = () => {
    if (loading && (sortedProviders?.length || 0) === 0) {
      return (
        <View style={styles.loadingContainer}>
          <LoadingSpinner text="Loading advisors..." />
        </View>
      );
    }

    if ((sortedProviders?.length || 0) === 0) {
      return (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}>
            <VectorIcon name="search" size={48} color={COLORS.textSecondary} />
          </View>
          <Text style={styles.emptyStateTitle}>No advisors found</Text>
          <Text style={styles.emptyStateSubtitle}>
            Try adjusting your search terms or browse different categories
          </Text>
          <Button
            title="Clear Search"
            onPress={handleClearFilters}
            style={styles.clearButton}
          />
        </View>
      );
    }

    return (
      <FlatList
        data={sortedProviders}
        renderItem={({ item }) => (
          <ProviderCard
            provider={item}
            onPress={handleProviderPress}
            onConsultationPress={handleConsultationPress}
            style={styles.providerCard}
          />
        )}
        keyExtractor={(item) => item._id}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[COLORS.primary]}
            tintColor={COLORS.primary}
          />
        }
        onEndReached={() => {
          if (pagination.hasMore && !loading) {
            handleSearch(true);
          }
        }}
        onEndReachedThreshold={0.1}
        ListFooterComponent={() => {
          if (loading && (sortedProviders?.length || 0) > 0) {
            return (
              <View style={styles.loadMoreContainer}>
                <LoadingSpinner text="Loading more..." />
              </View>
            );
          }
          return <View style={styles.listFooter} />;
        }}
      />
    );
  };

  const renderFiltersModal = () => (
    <Modal
      visible={showFilters}
      animationType="slide"
      transparent
      onRequestClose={() => setShowFilters(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.filtersModal}>
          <View style={styles.filtersHeader}>
            <Text style={styles.filtersTitle}>Filters</Text>
            <TouchableOpacity onPress={() => setShowFilters(false)}>
              <VectorIcon name="close" size={24} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>
          
          <ScrollView style={styles.filtersContent}>
            {/* Profession Filter */}
            <View style={styles.filterSection}>
              <Text style={styles.filterLabel}>Profession</Text>
              <TextInput
                style={styles.filterInput}
                placeholder="e.g. Doctor, Engineer"
                value={tempFilters.profession}
                onChangeText={(text) => setTempFilters(prev => ({ ...prev, profession: text }))}
              />
            </View>

            {/* Language Filter */}
            <View style={styles.filterSection}>
              <Text style={styles.filterLabel}>Language</Text>
              <TextInput
                style={styles.filterInput}
                placeholder="Enter language..."
                value={tempFilters.language}
                onChangeText={(text) => setTempFilters(prev => ({ ...prev, language: text }))}
              />
            </View>

            {/* Max Price Filter */}
            <View style={styles.filterSection}>
              <Text style={styles.filterLabel}>Max Fees (₹/min)</Text>
              <TextInput
                style={styles.filterInput}
                placeholder="e.g. 100"
                value={tempFilters.maxPrice}
                onChangeText={(text) => setTempFilters(prev => ({ ...prev, maxPrice: text }))}
                keyboardType="numeric"
              />
            </View>

            {/* Consultation Type Filter */}
            <View style={styles.filterSection}>
              <Text style={styles.filterLabel}>Service Type</Text>
              <View style={styles.filterOptions}>
                {['', 'chat', 'audio', 'video'].map((type) => (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.filterOption,
                      tempFilters.consultationType === type && styles.filterOptionActive
                    ]}
                    onPress={() => setTempFilters(prev => ({ ...prev, consultationType: type }))}
                  >
                    <Text style={[
                      styles.filterOptionText,
                      tempFilters.consultationType === type && styles.filterOptionTextActive
                    ]}>
                      {type === '' ? 'All Types' : type.charAt(0).toUpperCase() + type.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </ScrollView>
          
          <View style={styles.filtersActions}>
            <Button
              title="Clear All"
              onPress={() => setTempFilters({
                profession: '',
                language: '',
                maxPrice: '',
                consultationType: '',
              })}
              variant="outline"
              style={styles.filterActionButton}
            />
            <Button
              title="Apply Filters"
              onPress={handleApplyFilters}
              style={styles.filterActionButton}
            />
          </View>
        </View>
      </View>
    </Modal>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      
      {renderHeader()}
      {renderSearchSection()}
      {renderResultsHeader()}
      
      <View style={styles.content}>
        {renderProvidersList()}
      </View>
      
      {renderFiltersModal()}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  
  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.surface,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  backButton: {
    padding: SPACING.sm,
  },
  headerTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  filterButton: {
    padding: SPACING.sm,
    position: 'relative',
  },
  filterIndicator: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
  },
  
  // Search Section
  searchSection: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
  },
  searchContainer: {
    marginBottom: SPACING.md,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.xl,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  searchIcon: {
    marginRight: SPACING.md,
  },
  searchInput: {
    flex: 1,
    fontSize: FONT_SIZES.lg,
    color: COLORS.textPrimary,
    paddingVertical: SPACING.xs,
  },
  clearButton: {
    padding: SPACING.sm,
    marginLeft: SPACING.sm,
  },
  filterSortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  filterToggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  filterToggleText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: SPACING.sm,
  },
  filterDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.primary,
    marginLeft: SPACING.sm,
  },
  sortScrollView: {
    flex: 1,
  },
  inlineSortOptions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  inlineSortOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: SPACING.xs,
  },
  inlineSortOptionActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  inlineSortOptionText: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  inlineSortOptionTextActive: {
    color: COLORS.surface,
  },
  
  // Results
  resultsHeader: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: '#F8FAFC',
  },
  resultsCount: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    fontWeight: '500',
  },
  
  // Content
  content: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  providerCard: {
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.md,
  },
  
  // Loading & Empty States
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: SPACING.xxl,
  },
  loadMoreContainer: {
    paddingVertical: SPACING.lg,
    alignItems: 'center',
  },
  listFooter: {
    height: SPACING.xl,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xxl,
  },
  emptyIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  emptyStateTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  emptyStateSubtitle: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.xl,
    lineHeight: 22,
  },
  
  // Filters Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  filtersModal: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: BORDER_RADIUS.xl,
    borderTopRightRadius: BORDER_RADIUS.xl,
    maxHeight: '80%',
  },
  filtersHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  filtersTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  filtersContent: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
  },
  filterSection: {
    marginBottom: SPACING.lg,
  },
  filterLabel: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  filterInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: BORDER_RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  filterOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  filterOption: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  filterOptionActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterOptionText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  filterOptionTextActive: {
    color: COLORS.surface,
  },
  filtersActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    gap: SPACING.md,
  },
  filterActionButton: {
    flex: 1,
  },
});

export default SearchScreen;
