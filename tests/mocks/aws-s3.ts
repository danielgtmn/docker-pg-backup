import { jest } from '@jest/globals';

export const mockS3Client = {
  send: jest.fn(),
};

export const mockGetSignedUrl = jest.fn();

export const mockPutObjectCommand = jest
  .fn()
  .mockImplementation((params: any) => ({
    ...params,
    commandType: 'PutObjectCommand',
  }));

export const mockHeadObjectCommand = jest
  .fn()
  .mockImplementation((params: any) => ({
    ...params,
    commandType: 'HeadObjectCommand',
  }));

export const mockListObjectsV2Command = jest
  .fn()
  .mockImplementation((params: any) => ({
    ...params,
    commandType: 'ListObjectsV2Command',
  }));

export const mockGetObjectCommand = jest
  .fn()
  .mockImplementation((params: any) => ({
    ...params,
    commandType: 'GetObjectCommand',
  }));

// Mock the AWS SDK modules
jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn().mockImplementation(() => mockS3Client),
  PutObjectCommand: mockPutObjectCommand,
  HeadObjectCommand: mockHeadObjectCommand,
  ListObjectsV2Command: mockListObjectsV2Command,
  GetObjectCommand: mockGetObjectCommand,
}));

jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: mockGetSignedUrl,
}));

export const resetS3Mocks = () => {
  mockS3Client.send.mockReset();
  mockGetSignedUrl.mockReset();
  mockPutObjectCommand.mockReset();
  mockHeadObjectCommand.mockReset();
  mockListObjectsV2Command.mockReset();
  mockGetObjectCommand.mockReset();
};

export const setupS3SuccessMocks = () => {
  // Mock successful S3 operations
  (mockS3Client.send as jest.MockedFunction<any>).mockResolvedValue({});

  // Mock list objects response
  (mockS3Client.send as jest.MockedFunction<any>).mockResolvedValueOnce({
    Contents: [
      {
        Key: 'postgres-backups/test-backup.sql.gz',
        Size: 1024,
        LastModified: new Date('2024-01-01T00:00:00Z'),
      },
    ],
  });

  // Mock presigned URL generation
  (mockGetSignedUrl as jest.MockedFunction<any>).mockResolvedValue(
    'https://presigned-url.example.com'
  );
};

export const setupS3ErrorMocks = () => {
  (mockS3Client.send as jest.MockedFunction<any>).mockRejectedValue(
    new Error('S3 operation failed')
  );
  (mockGetSignedUrl as jest.MockedFunction<any>).mockRejectedValue(
    new Error('Failed to generate signed URL')
  );
};
