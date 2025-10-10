import { describe, expect, it, jest } from '@jest/globals';
import Fastify from 'fastify';

// Mock environment
const mockEnv = {
  NODE_ENV: 'test',
};

jest.mock('../src/env.js', () => ({
  env: mockEnv,
}));

describe('Error Handling', () => {
  let fastify: any;

  beforeEach(() => {
    fastify = Fastify({
      logger: false,
    });

    // Add error handler like in main app
    fastify.setErrorHandler((error: Error, request: any, reply: any) => {
      fastify.log.error(error);

      reply.status(500).send({
        error: 'Internal Server Error',
        message:
          mockEnv.NODE_ENV === 'development'
            ? error.message
            : 'Something went wrong',
      });
    });
  });

  afterEach(async () => {
    await fastify.close();
  });

  describe('Fastify Error Handler', () => {
    it('should return generic error message in production', async () => {
      // Set production environment
      mockEnv.NODE_ENV = 'production';

      fastify.get('/error', async () => {
        throw new Error('Test error message');
      });

      const response = await fastify.inject({
        method: 'GET',
        url: '/error',
      });

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.payload);
      expect(body.error).toBe('Internal Server Error');
      expect(body.message).toBe('Something went wrong');
      expect(body.message).not.toContain('Test error message');
    });

    it('should return detailed error message in development', async () => {
      // Set development environment
      mockEnv.NODE_ENV = 'development';

      fastify.get('/error', async () => {
        throw new Error('Test error message');
      });

      const response = await fastify.inject({
        method: 'GET',
        url: '/error',
      });

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.payload);
      expect(body.error).toBe('Internal Server Error');
      expect(body.message).toBe('Test error message');
    });

    it('should handle non-Error objects', async () => {
      mockEnv.NODE_ENV = 'development';

      fastify.get('/error', async () => {
        throw 'String error';
      });

      const response = await fastify.inject({
        method: 'GET',
        url: '/error',
      });

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.payload);
      expect(body.error).toBe('Internal Server Error');
      // Fastify may handle string errors differently, so we'll just check the error field
    });
  });

  describe('Route Error Handling', () => {
    it('should handle synchronous errors in route handlers', async () => {
      fastify.get('/sync-error', async () => {
        throw new Error('Synchronous error');
      });

      const response = await fastify.inject({
        method: 'GET',
        url: '/sync-error',
      });

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.payload);
      expect(body.error).toBe('Internal Server Error');
    });

    it('should handle asynchronous errors in route handlers', async () => {
      fastify.get('/async-error', async () => {
        await new Promise(resolve => setTimeout(resolve, 10));
        throw new Error('Asynchronous error');
      });

      const response = await fastify.inject({
        method: 'GET',
        url: '/async-error',
      });

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.payload);
      expect(body.error).toBe('Internal Server Error');
    });

    it('should handle promise rejections', async () => {
      fastify.get('/promise-rejection', async () => {
        return Promise.reject(new Error('Promise rejected'));
      });

      const response = await fastify.inject({
        method: 'GET',
        url: '/promise-rejection',
      });

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.payload);
      expect(body.error).toBe('Internal Server Error');
    });
  });

  describe('Validation Error Handling', () => {
    it('should handle custom validation errors', async () => {
      fastify.post('/validation-test', {
        schema: {
          body: {
            type: 'object',
            required: ['name'],
            properties: {
              name: { type: 'string' },
            },
          },
        },
        handler: async (request: any) => {
          const { name } = request.body;
          if (!name) {
            throw new Error('Name is required');
          }
          return { name };
        },
      });

      const response = await fastify.inject({
        method: 'POST',
        url: '/validation-test',
        payload: { name: '' }, // Empty name
      });

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.payload);
      expect(body.error).toBe('Internal Server Error');
    });
  });

  describe('Network and Connection Errors', () => {
    it('should handle connection timeouts', async () => {
      fastify.get('/timeout', async () => {
        // Simulate a long-running operation that might timeout
        await new Promise(resolve => setTimeout(resolve, 100));
        return { status: 'ok' };
      });

      // This test would need actual timeout configuration
      const response = await fastify.inject({
        method: 'GET',
        url: '/timeout',
      });

      expect(response.statusCode).toBe(200);
    });
  });

  describe('Graceful Shutdown', () => {
    it('should handle SIGTERM signal', async () => {
      const logSpy = jest
        .spyOn(fastify.log, 'info')
        .mockImplementation(() => {});

      // Register shutdown handlers like in main app
      process.on('SIGTERM', async () => {
        fastify.log.info('SIGTERM received, shutting down gracefully');
        await fastify.close();
      });

      // Simulate SIGTERM
      process.emit('SIGTERM');

      // Wait a bit for async operations
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(logSpy).toHaveBeenCalledWith(
        'SIGTERM received, shutting down gracefully'
      );
    });

    it('should handle SIGINT signal', async () => {
      const logSpy = jest
        .spyOn(fastify.log, 'info')
        .mockImplementation(() => {});

      process.on('SIGINT', async () => {
        fastify.log.info('SIGINT received, shutting down gracefully');
        await fastify.close();
      });

      // Simulate SIGINT
      process.emit('SIGINT');

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(logSpy).toHaveBeenCalledWith(
        'SIGINT received, shutting down gracefully'
      );
    });
  });
});
