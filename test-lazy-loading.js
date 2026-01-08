/**
 * Test script to verify lazy loading functionality in mobile Find Person screen
 */

const testLazyLoading = () => {
  console.log('🧪 Testing Lazy Loading Functionality');
  console.log('=====================================');

  // Test pagination logic
  const mockProviders = Array.from({ length: 25 }, (_, i) => ({
    _id: `mock-${i + 1}`,
    fullName: `Provider ${i + 1}`,
    profession: 'Test Professional',
  }));

  console.log('📊 Mock Data Setup:');
  console.log(`   Total Providers: ${mockProviders.length}`);
  console.log(`   Expected Pages: ${Math.ceil(mockProviders.length / 10)}`);

  // Test pagination for different pages
  const testPagination = (page, limit = 10) => {
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedProviders = mockProviders.slice(startIndex, endIndex);
    const hasMore = endIndex < mockProviders.length;

    return {
      providers: paginatedProviders,
      pagination: {
        page,
        limit,
        total: mockProviders.length,
        hasMore,
      },
    };
  };

  console.log('\n📄 Testing Pagination:');

  // Test Page 1
  const page1 = testPagination(1);
  console.log(
    `   Page 1: ${page1.providers.length} providers, hasMore: ${page1.pagination.hasMore}`,
  );

  // Test Page 2
  const page2 = testPagination(2);
  console.log(
    `   Page 2: ${page2.providers.length} providers, hasMore: ${page2.pagination.hasMore}`,
  );

  // Test Page 3 (last page)
  const page3 = testPagination(3);
  console.log(
    `   Page 3: ${page3.providers.length} providers, hasMore: ${page3.pagination.hasMore}`,
  );

  // Test Load More Logic
  console.log('\n🔄 Testing Load More Logic:');

  const testLoadMore = (currentProviders, pagination, loading) => {
    const shouldShowLoadMore =
      !loading && currentProviders >= 10 && pagination.hasMore === true;

    const shouldTriggerOnEndReached =
      pagination.hasMore && !loading && currentProviders >= 10;

    return {
      shouldShowLoadMore,
      shouldTriggerOnEndReached,
    };
  };

  // Test scenarios
  const scenarios = [
    { providers: 10, hasMore: true, loading: false, name: 'First page loaded' },
    {
      providers: 20,
      hasMore: true,
      loading: false,
      name: 'Second page loaded',
    },
    { providers: 25, hasMore: false, loading: false, name: 'All pages loaded' },
    { providers: 5, hasMore: true, loading: false, name: 'Partial first page' },
    {
      providers: 10,
      hasMore: true,
      loading: true,
      name: 'Loading in progress',
    },
  ];

  scenarios.forEach(scenario => {
    const result = testLoadMore(
      scenario.providers,
      { hasMore: scenario.hasMore },
      scenario.loading,
    );

    console.log(`   ${scenario.name}:`);
    console.log(`     - Show Load More Button: ${result.shouldShowLoadMore}`);
    console.log(
      `     - Trigger onEndReached: ${result.shouldTriggerOnEndReached}`,
    );
  });

  console.log('\n✅ Lazy Loading Test Complete');
  console.log('\n📱 Expected Mobile Behavior:');
  console.log('   1. Initially shows 10 providers');
  console.log('   2. "Load More" button appears if hasMore = true');
  console.log('   3. Scrolling to bottom triggers onEndReached');
  console.log('   4. Button disappears when all providers loaded');
  console.log('   5. Debug info shows current page and total');
};

// Run the test
testLazyLoading();
