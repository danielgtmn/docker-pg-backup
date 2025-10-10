export async function authenticateApiKey(request, reply) {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
        request.log.warn('API_KEY environment variable not set');
        return reply.code(500).send({
            error: 'Authentication configuration error',
            message: 'Server authentication not configured'
        });
    }
    const authHeader = request.headers.authorization;
    if (!authHeader) {
        return reply.code(401).send({
            error: 'Authentication required',
            message: 'API key required in Authorization header'
        });
    }
    let providedKey = authHeader;
    if (authHeader.startsWith('Bearer ')) {
        providedKey = authHeader.substring(7);
    }
    if (providedKey !== apiKey) {
        return reply.code(401).send({
            error: 'Invalid API key',
            message: 'The provided API key is invalid'
        });
    }
    request.user = {
        apiKey: providedKey,
    };
}
export async function authPlugin(fastify) {
    fastify.addHook('preHandler', authenticateApiKey);
    fastify.addHook('preHandler', async (request, reply) => {
        if (request.url === '/' ||
            request.url === '/health' ||
            request.url.startsWith('/docs')) {
            return;
        }
    });
}
