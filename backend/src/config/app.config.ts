import { registerAs } from '@nestjs/config';
import { readInt, readString, splitList } from './env.util';
import { parseTrustProxy } from './trust-proxy';
import type { AppConfig } from './types';

export const API_PREFIX = '/api/v1';
const DEFAULT_PORT = 8000;

/** Process-level settings: environment, port, API prefix, origins and proxy trust. */
export const appConfig = registerAs('app', (): AppConfig => {
  const nodeEnv = readString('NODE_ENV') ?? 'development';
  const platformFrontendBaseUrl = readString('PLATFORM_FRONTEND_BASE_URL');
  const businessFrontendBaseUrl = readString('BUSINESS_FRONTEND_BASE_URL');
  const corsOrigins = [
    ...(platformFrontendBaseUrl
      ? [new URL(platformFrontendBaseUrl).origin]
      : []),
    ...(businessFrontendBaseUrl
      ? [new URL(businessFrontendBaseUrl).origin]
      : []),
    ...splitList(readString('CORS_ALLOWED_ORIGINS')),
  ];
  return {
    nodeEnv,
    isProduction: nodeEnv === 'production',
    port: readInt('PORT', DEFAULT_PORT),
    apiPrefix: API_PREFIX,
    platformFrontendBaseUrl,
    businessFrontendBaseUrl,
    corsOrigins: [...new Set(corsOrigins)],
    trustProxy: parseTrustProxy(readString('TRUST_PROXY')),
    // Off in production unless SWAGGER_ENABLED=true; on elsewhere unless SWAGGER_ENABLED=false.
    swaggerEnabled:
      readString('SWAGGER_ENABLED') === undefined
        ? nodeEnv !== 'production'
        : readString('SWAGGER_ENABLED') === 'true',
  };
});
