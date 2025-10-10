import Fastify from 'fastify';
import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { authPlugin } from './middleware/auth.js';
import { backupRoutes } from './routes/backup.js';
const fastify = Fastify({
    logger: true,
    disableRequestLogging: false,
});
await fastify.register(cors, {
    origin: true,
});
await fastify.register(swagger, {
    openapi: {
        info: {
            title: 'PostgreSQL Backup API',
            description: 'REST API for PostgreSQL database backups with multi-cloud storage support',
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
                    description: 'API Key authentication. Include your API key in the Authorization header as "Bearer {your-api-key}" or just "{your-api-key}".',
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
await fastify.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
        docExpansion: 'full',
        deepLinking: false,
    },
    staticCSP: true,
    transformStaticCSP: (header) => header,
});
await fastify.register(authPlugin);
await fastify.register(backupRoutes, { prefix: '/api' });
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
                    config: { type: 'string' }
                }
            }
        }
    },
    handler: async (request, reply) => {
        return {
            message: 'PostgreSQL Backup API',
            version: '1.0.0',
            docs: '/docs',
            health: '/api/health',
            config: '/api/config',
        };
    }
});
fastify.setErrorHandler((error, request, reply) => {
    fastify.log.error(error);
    reply.status(500).send({
        error: 'Internal Server Error',
        message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong',
    });
});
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
const start = async () => {
    try {
        const port = parseInt(process.env.PORT || '3000');
        const host = process.env.HOST || '0.0.0.0';
        await fastify.listen({ port, host });
        fastify.log.info(`Server running on http://${host}:${port}`);
        fastify.log.info(`API Documentation available at http://${host}:${port}/docs`);
    }
    catch (err) {
        fastify.log.error(err);
        process.exit(1);
    }
};
start();
