import type { TrustProxySetting } from '../trust-proxy';

/** Shape of the `app` config namespace (see `app.config.ts`). */
export type AppConfig = {
  nodeEnv: string;
  isProduction: boolean;
  port: number;
  apiPrefix: string;
  /** Platform web client (Fortis staff) base URL for emailed links. Optional: flows that need it fail safe. */
  platformFrontendBaseUrl: string | undefined;
  /** Business web client (owners and staff) base URL for emailed links. Optional: flows that need it fail safe. */
  businessFrontendBaseUrl: string | undefined;
  /** Browser origins allowed by CORS (both frontend origins plus CORS_ALLOWED_ORIGINS). */
  corsOrigins: string[];
  /** Express `trust proxy` setting from TRUST_PROXY. */
  trustProxy: TrustProxySetting;
  /** Serve Swagger UI at `/docs` and the OpenAPI JSON at `/docs-json`. Default: on outside production. */
  swaggerEnabled: boolean;
};
