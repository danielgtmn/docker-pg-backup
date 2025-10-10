import { BackupService } from '../services/BackupService.js';
const backupRequestSchema = {
    type: 'object',
    required: ['databaseUrl'],
    properties: {
        databaseUrl: {
            type: 'string',
            description: 'PostgreSQL connection string',
            pattern: '^postgresql://.+:.+@.+:.+/.+$',
            minLength: 1
        },
        backupName: {
            type: 'string',
            description: 'Custom backup filename (optional)',
            minLength: 1
        }
    },
    additionalProperties: false
};
export async function backupRoutes(fastify) {
    const backupService = new BackupService();
    fastify.post('/backup', {
        preHandler: async (request, reply) => {
            const contentType = request.headers['content-type'];
            if (!contentType || !contentType.includes('application/json')) {
                return reply.code(400).send({
                    success: false,
                    error: 'Invalid Content-Type',
                    message: 'Content-Type header must be application/json'
                });
            }
            if (!request.body || typeof request.body !== 'object') {
                return reply.code(400).send({
                    success: false,
                    error: 'Invalid request body',
                    message: 'Request body must be a valid JSON object with databaseUrl field'
                });
            }
        },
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
                                timestamp: { type: 'string', format: 'date-time' }
                            }
                        }
                    }
                },
                400: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', const: false },
                        error: { type: 'string' },
                        details: { type: 'array', items: { type: 'string' } }
                    }
                },
                401: {
                    type: 'object',
                    properties: {
                        error: { type: 'string' },
                        message: { type: 'string' }
                    }
                },
                500: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', const: false },
                        error: { type: 'string' }
                    }
                }
            }
        },
        handler: async (request, reply) => {
            try {
                const body = request.body;
                const errors = [];
                if (!body.databaseUrl) {
                    errors.push('databaseUrl is required');
                }
                else if (!body.databaseUrl.startsWith('postgresql://')) {
                    errors.push('databaseUrl must be a valid PostgreSQL connection string starting with postgresql://');
                }
                if (errors.length > 0) {
                    return reply.code(400).send({
                        success: false,
                        error: 'Validation failed',
                        details: errors
                    });
                }
                const s3Bucket = process.env.S3_BUCKET;
                const s3Prefix = process.env.S3_PREFIX || 'postgres-backups';
                const awsRegion = process.env.AWS_REGION || 'us-east-1';
                const awsAccessKeyId = process.env.AWS_ACCESS_KEY_ID;
                const awsSecretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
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
                        message: 'S3 storage is not properly configured'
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
        schema: {
            description: 'List available backups for local storage',
            tags: ['backup'],
            summary: 'List backups',
            querystring: {
                type: 'object',
                properties: {
                    storageType: {
                        type: 'string',
                        enum: ['local'],
                        default: 'local',
                        description: 'Storage type (currently only local is supported)'
                    },
                    limit: {
                        type: 'number',
                        minimum: 1,
                        maximum: 100,
                        default: 10,
                        description: 'Maximum number of backups to return'
                    }
                }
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
                                    modified: { type: 'string', format: 'date-time' }
                                }
                            }
                        }
                    }
                },
                400: {
                    type: 'object',
                    properties: {
                        error: { type: 'string' }
                    }
                },
                500: {
                    type: 'object',
                    properties: {
                        error: { type: 'string' }
                    }
                }
            }
        },
        handler: async (request, reply) => {
            const { storageType = 'local', limit = 10 } = request.query;
            if (storageType !== 'local') {
                return reply.code(400).send({
                    error: 'Backup listing only supported for local storage',
                });
            }
            try {
                const fs = await import('fs/promises');
                const path = await import('path');
                const backupDir = process.env.BACKUP_DIR || '/backups';
                const files = await fs.readdir(backupDir);
                const backupFiles = await Promise.all(files
                    .filter(file => file.endsWith('.sql.gz'))
                    .sort((a, b) => b.localeCompare(a))
                    .slice(0, limit)
                    .map(async (file) => {
                    const filePath = path.join(backupDir, file);
                    const stats = await fs.stat(filePath);
                    return {
                        name: file,
                        size: stats.size,
                        modified: stats.mtime.toISOString(),
                    };
                }));
                return reply.code(200).send({
                    backups: backupFiles,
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
                        uptime: { type: 'number' }
                    }
                }
            }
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
                            items: { type: 'string' }
                        },
                        configuredStorage: { type: 'string' }
                    }
                }
            }
        },
        handler: async (request, reply) => {
            const configuredStorage = process.env.STORAGE_TYPE || 's3';
            return reply.code(200).send({
                storageTypes: ['s3', 'gcs', 'azure', 'local'],
                configuredStorage,
            });
        },
    });
}
