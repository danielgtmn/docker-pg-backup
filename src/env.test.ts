/* eslint-disable @typescript-eslint/no-require-imports */
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';

// Mock process.env
const originalEnv = process.env;

describe('Environment Configuration', () => {
  beforeEach(() => {
    // Reset process.env before each test
    process.env = { ...originalEnv };
    // Clear the require cache for env.js to re-evaluate
    delete require.cache[require.resolve('./env.js')];
  });

  afterEach(() => {
    // Restore original process.env
    process.env = originalEnv;
  });

  describe('Required Environment Variables', () => {
    it.skip('should require API_KEY', () => {
      delete process.env.API_KEY;

      expect(() => {
        require('./env.js');
      }).toThrow('API_KEY is required');
    });

    it.skip('should accept valid API_KEY', () => {
      process.env.API_KEY = 'test-api-key-123';

      // Should not throw
      const { env: testEnv } = require('./env.js');
      expect(testEnv.API_KEY).toBe('test-api-key-123');
    });
  });

  describe('Optional Environment Variables with Defaults', () => {
    it.skip('should default NODE_ENV to development', () => {
      delete process.env.NODE_ENV;
      process.env.API_KEY = 'test-key';

      const { env: testEnv } = require('./env.js');
      expect(testEnv.NODE_ENV).toBe('development');
    });

    it.skip('should accept custom NODE_ENV', () => {
      process.env.NODE_ENV = 'production';
      process.env.API_KEY = 'test-key';

      const { env: testEnv } = require('./env.js');
      expect(testEnv.NODE_ENV).toBe('production');
    });

    it.skip('should reject invalid NODE_ENV', () => {
      process.env.NODE_ENV = 'invalid';
      process.env.API_KEY = 'test-key';

      expect(() => {
        require('./env.js');
      }).toThrow();
    });

    it.skip('should default PORT to 3000', () => {
      delete process.env.PORT;
      process.env.API_KEY = 'test-key';

      const { env: testEnv } = require('./env.js');
      expect(testEnv.PORT).toBe(3000);
    });

    it.skip('should parse string PORT to number', () => {
      process.env.PORT = '8080';
      process.env.API_KEY = 'test-key';

      const { env: testEnv } = require('./env.js');
      expect(testEnv.PORT).toBe(8080);
      expect(typeof testEnv.PORT).toBe('number');
    });

    it.skip('should default HOST to 0.0.0.0', () => {
      delete process.env.HOST;
      process.env.API_KEY = 'test-key';

      const { env: testEnv } = require('./env.js');
      expect(testEnv.HOST).toBe('0.0.0.0');
    });
  });

  describe.skip('Storage Configuration', () => {
    beforeEach(() => {
      process.env.API_KEY = 'test-key';
    });

    it('should default STORAGE_TYPE to s3', () => {
      delete process.env.STORAGE_TYPE;

      const { env: testEnv } = require('./env.js');
      expect(testEnv.STORAGE_TYPE).toBe('s3');
    });

    it('should accept valid STORAGE_TYPE values', () => {
      const validTypes = ['s3', 'gcs', 'azure', 'local'];

      validTypes.forEach(type => {
        process.env.STORAGE_TYPE = type;
        delete require.cache[require.resolve('./env.js')];

        const { env: testEnv } = require('./env.js');
        expect(testEnv.STORAGE_TYPE).toBe(type);
      });
    });

    it('should reject invalid STORAGE_TYPE', () => {
      process.env.STORAGE_TYPE = 'invalid';

      expect(() => {
        require('./env.js');
      }).toThrow();
    });
  });

  describe.skip('S3 Configuration', () => {
    beforeEach(() => {
      process.env.API_KEY = 'test-key';
      process.env.STORAGE_TYPE = 's3';
    });

    it('should default S3_PREFIX', () => {
      delete process.env.S3_PREFIX;

      const { env: testEnv } = require('./env.js');
      expect(testEnv.S3_PREFIX).toBe('postgres-backups');
    });

    it('should default AWS_REGION to us-east-1', () => {
      delete process.env.AWS_REGION;

      const { env: testEnv } = require('./env.js');
      expect(testEnv.AWS_REGION).toBe('us-east-1');
    });

    it('should accept optional S3_BUCKET', () => {
      process.env.S3_BUCKET = 'test-bucket';

      const { env: testEnv } = require('./env.js');
      expect(testEnv.S3_BUCKET).toBe('test-bucket');
    });

    it('should handle undefined S3_BUCKET', () => {
      delete process.env.S3_BUCKET;

      const { env: testEnv } = require('./env.js');
      expect(testEnv.S3_BUCKET).toBeUndefined();
    });
  });

  describe.skip('GCS Configuration', () => {
    beforeEach(() => {
      process.env.API_KEY = 'test-key';
      process.env.STORAGE_TYPE = 'gcs';
    });

    it('should default GCS_PREFIX', () => {
      delete process.env.GCS_PREFIX;

      const { env: testEnv } = require('./env.js');
      expect(testEnv.GCS_PREFIX).toBe('postgres-backups');
    });
  });

  describe.skip('Azure Configuration', () => {
    beforeEach(() => {
      process.env.API_KEY = 'test-key';
      process.env.STORAGE_TYPE = 'azure';
    });

    it('should default AZURE_PREFIX', () => {
      delete process.env.AZURE_PREFIX;

      const { env: testEnv } = require('./env.js');
      expect(testEnv.AZURE_PREFIX).toBe('postgres-backups');
    });
  });

  describe.skip('Local Storage Configuration', () => {
    beforeEach(() => {
      process.env.API_KEY = 'test-key';
      process.env.STORAGE_TYPE = 'local';
    });

    it('should default BACKUP_DIR', () => {
      delete process.env.BACKUP_DIR;

      const { env: testEnv } = require('./env.js');
      expect(testEnv.BACKUP_DIR).toBe('/backups');
    });
  });

  describe.skip('URL Validation', () => {
    beforeEach(() => {
      process.env.API_KEY = 'test-key';
    });

    it('should accept valid S3_ENDPOINT URL', () => {
      process.env.S3_ENDPOINT = 'https://minio.example.com';

      const { env: testEnv } = require('./env.js');
      expect(testEnv.S3_ENDPOINT).toBe('https://minio.example.com');
    });

    it('should reject invalid S3_ENDPOINT URL', () => {
      process.env.S3_ENDPOINT = 'not-a-url';

      expect(() => {
        require('./env.js');
      }).toThrow();
    });
  });

  describe.skip('Empty String Handling', () => {
    it('should convert empty strings to undefined', () => {
      process.env.API_KEY = 'test-key';
      process.env.S3_BUCKET = '';
      process.env.AWS_ACCESS_KEY_ID = '';

      const { env: testEnv } = require('./env.js');
      expect(testEnv.S3_BUCKET).toBeUndefined();
      expect(testEnv.AWS_ACCESS_KEY_ID).toBeUndefined();
    });
  });
});
