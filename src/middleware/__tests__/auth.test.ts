import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { authenticateApiKey, authPlugin } from '../auth.js';

// Mock the env module before importing
const mockEnv = {
  API_KEY: 'test-api-key-123',
  NODE_ENV: 'test',
};

jest.doMock('../../env.js', () => ({
  env: mockEnv,
}));

describe('Authentication Middleware', () => {
  let mockRequest: any;
  let mockReply: any;

  beforeEach(() => {
    mockRequest = {
      headers: {},
      url: '/api/test',
      log: {
        warn: jest.fn(),
        error: jest.fn(),
        info: jest.fn(),
      },
    };

    mockReply = {
      code: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
    };
  });

  describe('authenticateApiKey', () => {
    it('should allow access to public routes without authentication', async () => {
      mockRequest.url = '/';
      await authenticateApiKey(
        mockRequest as FastifyRequest,
        mockReply as FastifyReply
      );

      expect(mockReply.code).not.toHaveBeenCalled();
      expect(mockReply.send).not.toHaveBeenCalled();
    });

    it('should allow access to health endpoint without authentication', async () => {
      mockRequest.url = '/api/health';
      await authenticateApiKey(
        mockRequest as FastifyRequest,
        mockReply as FastifyReply
      );

      expect(mockReply.code).not.toHaveBeenCalled();
      expect(mockReply.send).not.toHaveBeenCalled();
    });

    it('should allow access to docs endpoints without authentication', async () => {
      mockRequest.url = '/docs';
      await authenticateApiKey(
        mockRequest as FastifyRequest,
        mockReply as FastifyReply
      );

      expect(mockReply.code).not.toHaveBeenCalled();
      expect(mockReply.send).not.toHaveBeenCalled();
    });

    it('should return 500 when API_KEY is not configured', async () => {
      const originalApiKey = mockEnv.API_KEY;
      mockEnv.API_KEY = '';

      await authenticateApiKey(
        mockRequest as FastifyRequest,
        mockReply as FastifyReply
      );

      expect(mockReply.code).toHaveBeenCalledWith(500);
      expect(mockReply.send).toHaveBeenCalledWith({
        error: 'Authentication configuration error',
        message: 'Server authentication not configured',
      });

      mockEnv.API_KEY = originalApiKey;
    });

    it('should return 401 when Authorization header is missing', async () => {
      await authenticateApiKey(
        mockRequest as FastifyRequest,
        mockReply as FastifyReply
      );

      expect(mockReply.code).toHaveBeenCalledWith(401);
      expect(mockReply.send).toHaveBeenCalledWith({
        error: 'Authentication required',
        message: 'API key required in Authorization header',
      });
    });

    it('should accept API key in Bearer format', async () => {
      mockRequest.headers = {
        authorization: 'Bearer test-api-key-123',
      };

      await authenticateApiKey(
        mockRequest as FastifyRequest,
        mockReply as FastifyReply
      );

      expect(mockReply.code).not.toHaveBeenCalled();
      expect(mockReply.send).not.toHaveBeenCalled();
      expect(mockRequest.user).toEqual({ apiKey: 'test-api-key-123' });
    });

    it('should accept API key directly in Authorization header', async () => {
      mockRequest.headers = {
        authorization: 'test-api-key-123',
      };

      await authenticateApiKey(
        mockRequest as FastifyRequest,
        mockReply as FastifyReply
      );

      expect(mockReply.code).not.toHaveBeenCalled();
      expect(mockReply.send).not.toHaveBeenCalled();
      expect(mockRequest.user).toEqual({ apiKey: 'test-api-key-123' });
    });

    it('should return 401 for invalid API key in Bearer format', async () => {
      mockRequest.headers = {
        authorization: 'Bearer invalid-key',
      };

      await authenticateApiKey(
        mockRequest as FastifyRequest,
        mockReply as FastifyReply
      );

      expect(mockReply.code).toHaveBeenCalledWith(401);
      expect(mockReply.send).toHaveBeenCalledWith({
        error: 'Invalid API key',
        message: 'The provided API key is invalid',
      });
    });

    it('should return 401 for invalid API key directly', async () => {
      mockRequest.headers = {
        authorization: 'invalid-key',
      };

      await authenticateApiKey(
        mockRequest as FastifyRequest,
        mockReply as FastifyReply
      );

      expect(mockReply.code).toHaveBeenCalledWith(401);
      expect(mockReply.send).toHaveBeenCalledWith({
        error: 'Invalid API key',
        message: 'The provided API key is invalid',
      });
    });

    it('should handle case-insensitive Bearer prefix', async () => {
      mockRequest.headers = {
        authorization: 'bearer test-api-key-123',
      };

      await authenticateApiKey(
        mockRequest as FastifyRequest,
        mockReply as FastifyReply
      );

      expect(mockReply.code).not.toHaveBeenCalled();
      expect(mockReply.send).not.toHaveBeenCalled();
    });

    it('should add user info to request on successful authentication', async () => {
      mockRequest.headers = {
        authorization: 'test-api-key-123',
      };

      await authenticateApiKey(
        mockRequest as FastifyRequest,
        mockReply as FastifyReply
      );

      expect(mockRequest.user).toEqual({
        apiKey: 'test-api-key-123',
      });
    });
  });

  describe('authPlugin', () => {
    it('should register preHandler hook', () => {
      const mockFastify = {
        addHook: jest.fn(),
      };

      authPlugin(mockFastify as any);

      expect(mockFastify.addHook).toHaveBeenCalledWith(
        'preHandler',
        authenticateApiKey
      );
    });
  });
});
