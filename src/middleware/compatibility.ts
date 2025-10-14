import { FastifyRequest, FastifyReply } from 'fastify';

/**
 * Backward compatibility middleware for legacy API routes
 * Redirects /api/* requests to /v1/api/* for seamless migration
 */
export async function compatibilityMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const url = request.url;

  // Check if this is a legacy API route (starts with /api/)
  if (url.startsWith('/api/')) {
    // Extract the path after /api/
    const apiPath = url.substring(5); // Remove '/api/' prefix

    // Construct the new versioned URL
    const newUrl = `/v1/api/${apiPath}`;

    // Log the compatibility redirect for monitoring
    request.log.info(`Legacy API route detected: ${url} -> ${newUrl}`);

    // Redirect to the versioned endpoint
    return reply.redirect(newUrl);
  }
}

/**
 * Check if a URL is a legacy API route that needs compatibility handling
 */
export function isLegacyApiRoute(url: string): boolean {
  return url.startsWith('/api/') && !url.startsWith('/api/v');
}
