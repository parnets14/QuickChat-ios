// Document Upload Configuration

export const documentConfig = {
  // Allowed file types
  allowedTypes: {
    images: ['image/jpeg', 'image/png', 'image/jpg'],
    documents: ['application/pdf'],
  },

  // File size limits (in bytes)
  maxFileSize: {
    image: 5 * 1024 * 1024, // 5MB
    document: 10 * 1024 * 1024, // 10MB
  },

  // Upload endpoints
  endpoints: {
    profile: '/documents/upload/profile',
    aadhar: '/documents/upload/aadhar',
    certificate: '/documents/upload/certificate',
  },
};
