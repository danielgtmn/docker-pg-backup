import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
export interface AuthenticatedRequest extends FastifyRequest {
    user?: {
        apiKey: string;
    };
}
export declare function authenticateApiKey(request: AuthenticatedRequest, reply: FastifyReply): Promise<void>;
export declare function authPlugin(fastify: FastifyInstance): Promise<void>;
