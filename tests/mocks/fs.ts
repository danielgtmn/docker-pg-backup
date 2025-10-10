import { jest } from '@jest/globals';

export const mockWriteFile = jest.fn();
export const mockReadFile = jest.fn();
export const mockUnlink = jest.fn();
export const mockStat = jest.fn();
export const mockMkdir = jest.fn();
export const mockReaddir = jest.fn();
export const mockCopyFile = jest.fn();
export const mockAccess = jest.fn();

// Mock fs/promises
jest.mock('fs/promises', () => ({
  writeFile: mockWriteFile,
  readFile: mockReadFile,
  unlink: mockUnlink,
  stat: mockStat,
  mkdir: mockMkdir,
  readdir: mockReaddir,
  copyFile: mockCopyFile,
  access: mockAccess,
}));

export const resetFsMocks = () => {
  mockWriteFile.mockReset();
  mockReadFile.mockReset();
  mockUnlink.mockReset();
  mockStat.mockReset();
  mockMkdir.mockReset();
  mockReaddir.mockReset();
  mockCopyFile.mockReset();
  mockAccess.mockReset();
};

export const setupFsSuccessMocks = () => {
  // Mock successful file operations
  mockWriteFile.mockResolvedValue(undefined);
  mockReadFile.mockResolvedValue(Buffer.from('mock file content'));
  mockUnlink.mockResolvedValue(undefined);
  mockStat.mockResolvedValue({
    size: 1024,
    mtime: new Date('2024-01-01T00:00:00Z'),
    isFile: () => true,
    isDirectory: () => false,
  });
  mockMkdir.mockResolvedValue(undefined);
  mockCopyFile.mockResolvedValue(undefined);
  mockAccess.mockResolvedValue(undefined);

  // Mock directory listing
  mockReaddir.mockResolvedValue([
    'test-backup-1.sql.gz',
    'test-backup-2.sql.gz',
  ]);
};

export const setupFsErrorMocks = () => {
  mockWriteFile.mockRejectedValue(new Error('Write file failed'));
  mockReadFile.mockRejectedValue(new Error('Read file failed'));
  mockUnlink.mockRejectedValue(new Error('Unlink failed'));
  mockStat.mockRejectedValue(new Error('Stat failed'));
  mockMkdir.mockRejectedValue(new Error('Mkdir failed'));
  mockCopyFile.mockRejectedValue(new Error('Copy failed'));
  mockAccess.mockRejectedValue(new Error('Access failed'));
  mockReaddir.mockRejectedValue(new Error('Readdir failed'));
};
