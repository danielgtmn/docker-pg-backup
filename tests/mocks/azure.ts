import { jest } from '@jest/globals';

export const mockBlobClient = {
  uploadFile: jest.fn(),
  exists: jest.fn(),
  generateSasUrl: jest.fn(),
};

export const mockContainerClient = {
  getContainerClient: jest.fn(),
  getBlockBlobClient: jest.fn().mockReturnValue(mockBlobClient),
  listBlobsFlat: jest.fn(),
};

export const mockBlobServiceClient = {
  getContainerClient: jest.fn().mockReturnValue(mockContainerClient),
};

export const mockBlobSASPermissions = {
  parse: jest.fn().mockReturnValue({
    read: true,
  }),
};

export const mockBlobServiceClientFromConnectionString = jest
  .fn()
  .mockReturnValue(mockBlobServiceClient);

// Mock the Azure module
jest.mock('@azure/storage-blob', () => ({
  BlobServiceClient: {
    fromConnectionString: mockBlobServiceClientFromConnectionString,
  },
  BlobSASPermissions: mockBlobSASPermissions,
}));

export const resetAzureMocks = () => {
  mockBlobClient.uploadFile.mockReset();
  mockBlobClient.exists.mockReset();
  mockBlobClient.generateSasUrl.mockReset();
  mockContainerClient.getBlockBlobClient.mockReset();
  mockContainerClient.listBlobsFlat.mockReset();
  mockBlobServiceClient.getContainerClient.mockReset();
  mockBlobServiceClientFromConnectionString.mockReset();
};

export const setupAzureSuccessMocks = () => {
  // Mock successful blob operations
  (mockBlobClient.uploadFile as jest.MockedFunction<any>).mockResolvedValue(
    undefined
  );
  (mockBlobClient.exists as jest.MockedFunction<any>).mockResolvedValue(true);
  (mockBlobClient.generateSasUrl as jest.MockedFunction<any>).mockResolvedValue(
    'https://sas-url.example.com'
  );

  // Mock list blobs
  const mockBlobs = [
    {
      name: 'postgres-backups/test-backup.sql.gz',
      properties: {
        contentLength: 1024,
        lastModified: new Date('2024-01-01T00:00:00Z'),
      },
    },
  ];

  const mockIterator = {
    async *[Symbol.asyncIterator]() {
      for (const blob of mockBlobs) {
        yield blob;
      }
    },
  };

  mockContainerClient.listBlobsFlat.mockReturnValue(mockIterator);
};

export const setupAzureErrorMocks = () => {
  (mockBlobClient.uploadFile as jest.MockedFunction<any>).mockRejectedValue(
    new Error('Azure upload failed')
  );
  (mockBlobClient.exists as jest.MockedFunction<any>).mockRejectedValue(
    new Error('Azure blob check failed')
  );
  (mockBlobClient.generateSasUrl as jest.MockedFunction<any>).mockRejectedValue(
    new Error('Failed to generate Azure SAS URL')
  );
  (
    mockContainerClient.listBlobsFlat as jest.MockedFunction<any>
  ).mockRejectedValue(new Error('Failed to list Azure blobs'));
};
