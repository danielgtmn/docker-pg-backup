import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import 'dotenv/config';
import Fastify from 'fastify';
import { env } from './env.js';
import { authPlugin } from './middleware/auth.js';
import {
  versionMiddleware,
  DEFAULT_VERSION_CONFIG,
} from './middleware/versioning.js';
import { compatibilityMiddleware } from './middleware/compatibility.js';
import { v1Routes } from './routes/v1/index.js';

// Environment variables loaded via T3 Env

const fastify = Fastify({
  logger: true,
  // Enable JSON body parsing
  disableRequestLogging: false,
});

// Register CORS
await fastify.register(cors, {
  origin: true, // Allow all origins in development
});

// Register Swagger/OpenAPI documentation
await fastify.register(swagger, {
  openapi: {
    info: {
      title: 'PostgreSQL Backup API',
      description:
        'REST API for PostgreSQL database backups with multi-cloud storage support - Multi-version API',
      version: '1.0.0',
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: 'Development server',
      },
    ],
    components: {
      securitySchemes: {
        apiKey: {
          type: 'apiKey',
          name: 'Authorization',
          in: 'header',
          description:
            'API Key authentication. Include your API key in the Authorization header as "Bearer {your-api-key}" or just "{your-api-key}".',
        },
      },
    },
    security: [
      {
        apiKey: [],
      },
    ],
  },
});

// Register auth plugin
await fastify.register(authPlugin);

// Register compatibility middleware (must be before version middleware)
fastify.addHook('onRequest', compatibilityMiddleware);

// Register version middleware (must be before routes)
fastify.addHook('onRequest', versionMiddleware);

// Register Swagger UI
await fastify.register(swaggerUi, {
  routePrefix: '/docs',
  uiConfig: {
    docExpansion: 'full',
    deepLinking: false,
  },
  staticCSP: true,
  transformStaticCSP: header => header,
});

// Register v1 API routes
await fastify.register(v1Routes, { prefix: '/v1' });

// Root endpoint - API information
fastify.get('/', {
  schema: {
    description: 'Get API information and available endpoints',
    tags: ['system'],
    summary: 'API information',
    response: {
      200: {
        type: 'object',
        properties: {
          message: { type: 'string' },
          version: { type: 'string' },
          docs: { type: 'string' },
          health: { type: 'string' },
          config: { type: 'string' },
          supportedVersions: {
            type: 'array',
            items: { type: 'string' },
          },
          currentVersion: { type: 'string' },
          versionedEndpoints: {
            type: 'object',
            additionalProperties: { type: 'string' },
          },
        },
      },
    },
  },
  handler: async (_request, _reply) => {
    return {
      message: 'PostgreSQL Backup API',
      version: '1.0.0',
      docs: '/docs',
      health: '/v1/api/health',
      config: '/v1/api/config',
      supportedVersions: DEFAULT_VERSION_CONFIG.supportedVersions,
      currentVersion: DEFAULT_VERSION_CONFIG.currentVersion,
      versionedEndpoints: {
        v1: {
          backup: '/v1/api/backup',
          backups: '/v1/api/backups',
          health: '/v1/api/health',
          config: '/v1/api/config',
        },
      },
    };
  },
});

// Error handler
fastify.setErrorHandler((error, request, reply) => {
  fastify.log.error(error);

  reply.status(500).send({
    error: 'Internal Server Error',
    message:
      env.NODE_ENV === 'development' ? error.message : 'Something went wrong',
  });
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  fastify.log.info('SIGTERM received, shutting down gracefully');
  await fastify.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  fastify.log.info('SIGINT received, shutting down gracefully');
  await fastify.close();
  process.exit(0);
});

// Start server
const start = async () => {
  try {
    await fastify.listen({ port: env.PORT, host: env.HOST });
    fastify.log.info(`Server running on http://${env.HOST}:${env.PORT}`);
    fastify.log.info(
      `API Documentation available at http://${env.HOST}:${env.PORT}/docs`
    );
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
