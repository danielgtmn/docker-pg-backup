import { jest } from '@jest/globals';

export const mockExecaResult = {
  stdout: 'mock pg_dump output',
  stderr: '',
  exitCode: 0,
  killed: false,
  failed: false,
  signal: undefined,
  signalDescription: undefined,
  cwd: '/tmp',
  command: 'pg_dump mock command',
  escapedCommand: 'pg_dump mock command',
};

export const mockExeca = jest.fn().mockResolvedValue(mockExecaResult);

// Mock execa module
jest.mock('execa', () => mockExeca);

export const resetExecaMocks = () => {
  mockExeca.mockReset();
};

export const setupExecaSuccessMocks = () => {
  mockExeca.mockResolvedValue(mockExecaResult);
};

export const setupExecaErrorMocks = () => {
  mockExeca.mockRejectedValue(new Error('pg_dump command failed'));
};
