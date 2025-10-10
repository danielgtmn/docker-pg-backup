import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { env } from '../env';

export interface AuthenticatedRequest extends FastifyRequest {
  user?: {
    apiKey: string;
  };
}

/**
 * API Key Authentication Middleware
 * Validates API key from Authorization header
 */
export async function authenticateApiKey(
  request: AuthenticatedRequest,
  reply: FastifyReply
): Promise<void> {
  // Skip authentication for certain routes
  if (
    request.url === '/' ||
    request.url === '/api/health' ||
    request.url.startsWith('/docs')
  ) {
    return;
  }

  const apiKey = env.API_KEY;

  if (!apiKey) {
    request.log.warn('API_KEY environment variable not set');
    return reply.code(500).send({
      error: 'Authentication configuration error',
      message: 'Server authentication not configured',
    });
  }

  const authHeader = request.headers.authorization;

  if (!authHeader) {
    return reply.code(401).send({
      error: 'Authentication required',
      message: 'API key required in Authorization header',
    });
  }

  // Check if header starts with "Bearer " or just contains the API key
  let providedKey = authHeader;
  if (authHeader.startsWith('Bearer ')) {
    providedKey = authHeader.substring(7); // Remove "Bearer " prefix
  }

  if (providedKey !== apiKey) {
    return reply.code(401).send({
      error: 'Invalid API key',
      message: 'The provided API key is invalid',
    });
  }

  // Add user info to request for potential future use
  request.user = {
    apiKey: providedKey,
  };
}

/**
 * Register authentication plugin
 */
export async function authPlugin(fastify: FastifyInstance) {
  // Add authentication hook to all routes
  fastify.addHook('preHandler', authenticateApiKey);
}
