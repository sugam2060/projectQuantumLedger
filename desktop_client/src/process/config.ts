import { app } from 'electron';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export type AppConfig = {
  /** Backend API root including the `/api/v1` prefix, without a trailing slash. */
  apiBaseUrl: string;
  isDevelopment: boolean;
};

/**
 * Resolves the backend URL: `FORTIS_API_BASE_URL` at runtime wins over the
 * build-time default (vite.main.config.mts). Packaged builds only accept HTTPS,
 * except for a loopback backend on the same machine.
 */
export function loadConfig(): AppConfig {
  const isDevelopment = !app.isPackaged;
  const raw =
    process.env.FORTIS_API_BASE_URL?.trim() || __FORTIS_DEFAULT_API_BASE_URL__;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`FORTIS_API_BASE_URL is not a valid URL: ${raw}`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('FORTIS_API_BASE_URL must use http or https.');
  }
  if (
    !isDevelopment &&
    url.protocol === 'http:' &&
    !LOOPBACK_HOSTS.has(url.hostname)
  ) {
    throw new Error(
      'FORTIS_API_BASE_URL must use https in packaged builds (http is only allowed for localhost).',
    );
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error(
      'FORTIS_API_BASE_URL must not contain credentials, a query or a fragment.',
    );
  }

  return {
    apiBaseUrl: url.toString().replace(/\/+$/, ''),
    isDevelopment,
  };
}
