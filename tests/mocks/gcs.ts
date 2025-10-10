import { jest } from '@jest/globals';

export const mockGCSBucket = {
  file: jest.fn(),
  getFiles: jest.fn(),
};

export const mockGCSFile = {
  save: jest.fn(),
  getSignedUrl: jest.fn(),
  exists: jest.fn(),
  metadata: {
    updated: new Date().toISOString(),
    size: '1024',
  },
};

export const mockGCStorage = {
  bucket: jest.fn().mockReturnValue(mockGCSBucket),
};

export const mockStorage = jest.fn().mockImplementation(() => mockGCStorage);

// Mock the GCS module
jest.mock('@google-cloud/storage', () => ({
  Storage: mockStorage,
}));

export const resetGCSMocks = () => {
  mockGCSBucket.file.mockReset();
  mockGCSBucket.getFiles.mockReset();
  mockGCSFile.save.mockReset();
  mockGCSFile.getSignedUrl.mockReset();
  mockGCSFile.exists.mockReset();
  mockStorage.mockReset();
};

export const setupGCSSuccessMocks = () => {
  // Mock bucket creation
  mockGCSBucket.file.mockReturnValue(mockGCSFile);

  // Mock successful file operations
  mockGCSFile.save.mockResolvedValue(undefined);
  mockGCSFile.exists.mockResolvedValue([true]);
  mockGCSFile.getSignedUrl.mockResolvedValue([
    'https://signed-url.example.com',
  ]);

  // Mock list files
  mockGCSBucket.getFiles.mockResolvedValue([[mockGCSFile]]);
};

export const setupGCSErrorMocks = () => {
  mockGCSFile.save.mockRejectedValue(new Error('GCS upload failed'));
  mockGCSFile.exists.mockRejectedValue(new Error('GCS file check failed'));
  mockGCSFile.getSignedUrl.mockRejectedValue(
    new Error('Failed to generate GCS signed URL')
  );
  mockGCSBucket.getFiles.mockRejectedValue(
    new Error('Failed to list GCS files')
  );
};
