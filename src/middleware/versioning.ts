import { FastifyRequest, FastifyReply } from 'fastify';

/**
 * API Version configuration
 */
export interface ApiVersionConfig {
  /** Supported API versions */
  supportedVersions: string[];
  /** Default version to use when none specified */
  defaultVersion: string;
  /** Current stable version */
  currentVersion: string;
}

/**
 * API Version information extracted from request
 */
export interface ApiVersionInfo {
  /** Version specified in the request (e.g., 'v1', 'v2') */
  version: string;
  /** Full version prefix (e.g., '/v1') */
  versionPrefix: string;
  /** Whether this is a versioned request */
  isVersioned: boolean;
}

/**
 * Default API versioning configuration
 */
export const DEFAULT_VERSION_CONFIG: ApiVersionConfig = {
  supportedVersions: ['v1'],
  defaultVersion: 'v1',
  currentVersion: 'v1',
};

/**
 * Extract API version from request URL
 */
export function extractApiVersion(url: string): ApiVersionInfo {
  // Match version pattern like /v1/, /v2/, etc.
  const versionMatch = url.match(/^\/(v\d+)\/(.+)$/);

  if (versionMatch) {
    const [, version] = versionMatch;
    return {
      version: version!,
      versionPrefix: `/${version}`,
      isVersioned: true,
    };
  }

  return {
    version: DEFAULT_VERSION_CONFIG.defaultVersion,
    versionPrefix: `/${DEFAULT_VERSION_CONFIG.defaultVersion}`,
    isVersioned: false,
  };
}

/**
 * Version validation middleware
 */
export async function versionMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const versionInfo = extractApiVersion(request.url);

  // Check if the requested version is supported
  if (
    versionInfo.isVersioned &&
    !DEFAULT_VERSION_CONFIG.supportedVersions.includes(versionInfo.version)
  ) {
    return reply.code(404).send({
      success: false,
      error: 'API version not found',
      message: `API version '${versionInfo.version}' is not supported. Supported versions: ${DEFAULT_VERSION_CONFIG.supportedVersions.join(', ')}`,
      supportedVersions: DEFAULT_VERSION_CONFIG.supportedVersions,
      currentVersion: DEFAULT_VERSION_CONFIG.currentVersion,
    });
  }

  // Add version info to request for downstream handlers
  (request as FastifyRequest & { apiVersion?: ApiVersionInfo }).apiVersion =
    versionInfo;
}

/**
 * Version-aware route prefix helper
 */
export function createVersionedRoute(version: string, route: string): string {
  return `/${version}${route}`;
}

/**
 * Get version-specific OpenAPI info
 */
export function getVersionedOpenApiInfo(version: string) {
  const baseInfo = {
    title: 'PostgreSQL Backup API',
    description:
      'REST API for PostgreSQL database backups with multi-cloud storage support',
  };

  switch (version) {
    case 'v1':
      return {
        ...baseInfo,
        version: '1.0.0',
        description: `${baseInfo.description} - Version 1.0 (Current)`,
      };
    default:
      return {
        ...baseInfo,
        version: '1.0.0',
        description: `${baseInfo.description} - Version 1.0`,
      };
  }
}
