/**
 * Test script to verify mock provider count and pagination
 */

// Simulate the mock providers array (copy from providerActions.js)
const mockProviders = [
  { _id: 'mock-1', fullName: 'Dr. Priya Sharma' },
  { _id: 'mock-2', fullName: 'Raj Kumar' },
  { _id: 'mock-3', fullName: 'Dr. Anita Desai' },
  { _id: 'mock-4', fullName: 'Dr. Vikram Singh' },
  { _id: 'mock-5', fullName: 'Meera Patel' },
  { _id: 'mock-6', fullName: 'Dr. Arjun Reddy' },
  { _id: 'mock-7', fullName: 'Sanya Kapoor' },
  { _id: 'mock-8', fullName: 'Dr. Kavita Joshi' },
  { _id: 'mock-9', fullName: 'Rohit Sharma' },
  { _id: 'mock-10', fullName: 'Dr. Deepika Rao' },
  { _id: 'mock-11', fullName: 'Dr. Amit Gupta' },
  { _id: 'mock-12', fullName: 'Priya Nair' },
  { _id: 'mock-13', fullName: 'Dr. Rajesh Kumar' },
  { _id: 'mock-14', fullName: 'Sneha Sharma' },
  { _id: 'mock-15', fullName: 'Dr. Suresh Reddy' },
];

console.log('🧪 Mock Provider Test');
console.log('===================');
console.log(`Total Mock Providers: ${mockProviders.length}`);

// Test pagination scenarios
const testPagination = (page, limit = 10) => {
  const startIndex = (page - 1) * limit;
  const endIndex = startIndex + limit;
  const paginatedProviders = mockProviders.slice(startIndex, endIndex);
  const hasMore = endIndex < mockProviders.length;

  console.log(`\nPage ${page}:`);
  console.log(`  Start Index: ${startIndex}`);
  console.log(`  End Index: ${endIndex}`);
  console.log(`  Returned: ${paginatedProviders.length} providers`);
  console.log(`  Has More: ${hasMore}`);
  console.log(
    `  Calculation: ${endIndex} < ${mockProviders.length} = ${hasMore}`,
  );

  return { paginatedProviders, hasMore };
};

// Test all pages
testPagination(1); // Should return 10 providers, hasMore = true
testPagination(2); // Should return 5 providers, hasMore = false

console.log('\n✅ Expected behavior:');
console.log('  - Page 1: 10 providers, hasMore = true');
console.log('  - Page 2: 5 providers, hasMore = false');
console.log('  - Debug should show: Page 1/2, HasMore: Yes, Total: 15');
