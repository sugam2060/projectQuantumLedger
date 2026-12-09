import type { BackendClient } from './backend-client';

/**
 * Reachability probe for the status footer. Uses `GET /health/live` (Round 1
 * plan); any HTTP answer, even a 404 from an older backend, means the server
 * is reachable.
 */
export async function isBackendReachable(
  client: BackendClient,
): Promise<boolean> {
  try {
    await client.send({
      method: 'GET',
      path: '/health/live',
      clientType: 'desktop',
      timeoutMs: 4_000,
    });
    return true;
  } catch {
    return false;
  }
}
