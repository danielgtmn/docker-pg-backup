import { env } from '../env.js';
import { authenticateApiKey } from '../middleware/auth.js';
import { BackupService } from '../services/BackupService.js';
const backupRequestSchema = {
    type: 'object',
    required: ['databaseUrl'],
    properties: {
        databaseUrl: {
            type: 'string',
            description: 'PostgreSQL connection string',
            minLength: 1,
        },
        backupName: {
            type: 'string',
            description: 'Custom backup filename (optional)',
            minLength: 1,
        },
    },
    additionalProperties: false,
};
export async function backupRoutes(fastify) {
    const backupService = new BackupService();
    fastify.post('/backup', {
        preHandler: [
            authenticateApiKey,
            async (request, reply) => {
                const contentType = request.headers['content-type'];
                if (!contentType || !contentType.includes('application/json')) {
                    return reply.code(400).send({
                        success: false,
                        error: 'Invalid Content-Type',
                        message: 'Content-Type header must be application/json',
                    });
                }
                if (!request.body || typeof request.body !== 'object') {
                    return reply.code(400).send({
                        success: false,
                        error: 'Invalid request body',
                        message: 'Request body must be a valid JSON object with databaseUrl field',
                    });
                }
            },
        ],
        schema: {
            description: 'Create a PostgreSQL database backup and upload to S3. S3 configuration is read from environment variables.',
            tags: ['backup'],
            summary: 'Create database backup to S3',
            consumes: ['application/json'],
            body: backupRequestSchema,
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', const: true },
                        data: {
                            type: 'object',
                            properties: {
                                backupPath: { type: 'string' },
                                fileSize: { type: 'number' },
                                duration: { type: 'number' },
                                timestamp: { type: 'string', format: 'date-time' },
                            },
                        },
                    },
                },
                400: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', const: false },
                        error: { type: 'string' },
                        details: { type: 'array', items: { type: 'string' } },
                    },
                },
                401: {
                    type: 'object',
                    properties: {
                        error: { type: 'string' },
                        message: { type: 'string' },
                    },
                },
                500: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', const: false },
                        error: { type: 'string' },
                    },
                },
            },
        },
        handler: async (request, reply) => {
            try {
                const body = request.body;
                const errors = [];
                if (!body.databaseUrl) {
                    errors.push('databaseUrl is required');
                }
                else if (!body.databaseUrl.startsWith('postgresql://') &&
                    !body.databaseUrl.startsWith('postgres://')) {
                    errors.push('databaseUrl must start with postgresql:// or postgres://');
                }
                if (errors.length > 0) {
                    return reply.code(400).send({
                        success: false,
                        error: 'Validation failed',
                        details: errors,
                    });
                }
                const s3Bucket = env.S3_BUCKET;
                const s3Prefix = env.S3_PREFIX;
                const awsRegion = env.AWS_REGION;
                const awsAccessKeyId = env.AWS_ACCESS_KEY_ID;
                const awsSecretAccessKey = env.AWS_SECRET_ACCESS_KEY;
                const envErrors = [];
                if (!s3Bucket)
                    envErrors.push('S3_BUCKET environment variable is not configured');
                if (!awsAccessKeyId)
                    envErrors.push('AWS_ACCESS_KEY_ID environment variable is not configured');
                if (!awsSecretAccessKey)
                    envErrors.push('AWS_SECRET_ACCESS_KEY environment variable is not configured');
                if (envErrors.length > 0) {
                    fastify.log.error('S3 configuration missing: %j', envErrors);
                    return reply.code(500).send({
                        success: false,
                        error: 'Server configuration error',
                        message: 'S3 storage is not properly configured',
                    });
                }
                const config = {
                    databaseUrl: body.databaseUrl,
                    storageType: 's3',
                    backupName: body.backupName,
                    s3Bucket: s3Bucket,
                    s3Prefix: s3Prefix,
                    awsRegion: awsRegion,
                    awsAccessKeyId: awsAccessKeyId,
                    awsSecretAccessKey: awsSecretAccessKey,
                    gcsBucket: undefined,
                    gcsPrefix: undefined,
                    googleApplicationCredentials: undefined,
                    azureAccount: undefined,
                    azureContainer: undefined,
                    azurePrefix: undefined,
                    azureAccountKey: undefined,
                    backupDir: undefined,
                };
                const result = await backupService.createBackup(config);
                if (result.success) {
                    return reply.code(200).send({
                        success: true,
                        data: {
                            backupPath: result.backupPath,
                            fileSize: result.fileSize,
                            duration: result.duration,
                            timestamp: result.timestamp,
                        },
                    });
                }
                else {
                    return reply.code(500).send({
                        success: false,
                        error: result.error || 'Backup failed',
                    });
                }
            }
            catch (error) {
                const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
                fastify.log.error('Backup creation error: %s', errorMessage);
                return reply.code(500).send({
                    success: false,
                    error: errorMessage,
                });
            }
        },
    });
    fastify.get('/backups', {
        preHandler: authenticateApiKey,
        schema: {
            description: 'List available backups from the configured storage type (STORAGE_TYPE environment variable)',
            tags: ['backup'],
            summary: 'List backups',
            querystring: {
                type: 'object',
                properties: {
                    limit: {
                        type: 'number',
                        minimum: 1,
                        maximum: 100,
                        default: 10,
                        description: 'Maximum number of backups to return',
                    },
                    prefix: {
                        type: 'string',
                        description: 'Custom prefix for storage (optional, uses environment default if not provided)',
                    },
                },
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        backups: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    name: { type: 'string' },
                                    size: { type: 'number' },
                                    modified: { type: 'string', format: 'date-time' },
                                    downloadUrl: { type: 'string' },
                                },
                            },
                        },
                        storageType: { type: 'string' },
                    },
                },
                400: {
                    type: 'object',
                    properties: {
                        error: { type: 'string' },
                    },
                },
                500: {
                    type: 'object',
                    properties: {
                        error: { type: 'string' },
                    },
                },
            },
        },
        handler: async (request, reply) => {
            const { limit = 10, prefix } = request.query;
            const storageType = env.STORAGE_TYPE;
            try {
                const backups = await backupService.listBackups(storageType, limit, prefix);
                return reply.code(200).send({
                    backups,
                    storageType,
                });
            }
            catch (error) {
                const errorMessage = error instanceof Error ? error.message : 'Failed to list backups';
                fastify.log.error('Backup listing error: %s', errorMessage);
                return reply.code(500).send({
                    error: errorMessage,
                });
            }
        },
    });
    fastify.get('/health', {
        schema: {
            description: 'Check if the API is running and healthy',
            tags: ['system'],
            summary: 'Health check',
            response: {
                200: {
                    type: 'object',
                    properties: {
                        status: { type: 'string', const: 'healthy' },
                        timestamp: { type: 'string', format: 'date-time' },
                        uptime: { type: 'number' },
                    },
                },
            },
        },
        handler: async (request, reply) => {
            const uptime = process.uptime();
            return reply.code(200).send({
                status: 'healthy',
                timestamp: new Date().toISOString(),
                uptime: Math.floor(uptime),
            });
        },
    });
    fastify.get('/config', {
        preHandler: authenticateApiKey,
        schema: {
            description: 'Get current configuration (without sensitive data)',
            tags: ['system'],
            summary: 'Get configuration',
            response: {
                200: {
                    type: 'object',
                    properties: {
                        storageTypes: {
                            type: 'array',
                            items: { type: 'string' },
                        },
                        configuredStorage: { type: 'string' },
                    },
                },
            },
        },
        handler: async (request, reply) => {
            const configuredStorage = env.STORAGE_TYPE;
            return reply.code(200).send({
                storageTypes: ['s3', 'gcs', 'azure', 'local'],
                configuredStorage,
            });
        },
    });
}
