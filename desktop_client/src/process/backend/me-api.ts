import { z } from 'zod';
import type { BackendRequest } from './backend-client';

/*
 * GET /authentication/me (backend/endpoints-details.md). With
 * `x-initial-load: true` the response includes `effectivePermissions`; with
 * `false` that field is omitted and no permission lookup is done, but
 * `role_template` / `role_template_version` are always returned.
 */

export const meResponseSchema = z.object({
  user: z.object({ id: z.string(), name: z.string() }),
  activeContext: z
    .object({ businessId: z.string(), branchId: z.string().nullable() })
    .nullable(),
  is_owner: z.boolean(),
  role_template: z.string().nullable(),
  role_template_version: z.string().nullable(),
  effectivePermissions: z.array(z.string()).optional(),
});

export type MeResponse = z.output<typeof meResponseSchema>;

/**
 * Request for /me. `clientType: desktop`, `X-Terminal-Id` and the bearer
 * token are added by SessionService.authorizedJson.
 */
export function meRequest(
  initialLoad: boolean,
): Omit<BackendRequest, 'accessToken' | 'terminalId' | 'clientType'> {
  return {
    method: 'GET',
    path: '/authentication/me',
    headers: { 'x-initial-load': initialLoad ? 'true' : 'false' },
  };
}
