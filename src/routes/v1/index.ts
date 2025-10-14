import { FastifyInstance } from 'fastify';
import { v1BackupRoutes } from './backup.js';

/**
 * Register all v1 API routes
 */
export async function v1Routes(fastify: FastifyInstance) {
  // Register v1 backup routes
  await fastify.register(v1BackupRoutes, { prefix: '/api' });
}
