import { z } from 'zod';
import type { BackendClient } from './backend-client';

/*
 * POST /businesses/:businessId/branches/:branchId/terminals/activate
 * (backend/src/businesses/terminals.controller.ts). Requires a user access
 * token with `terminal:activate` at the branch.
 */

/** 32 random bytes as unpadded base64url (backend Round 2 contract). */
export const deviceKeySchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

const activatedTerminalSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  status: z.string(),
  /**
   * Device-binding secret, returned once in this response only. Store it in
   * SecureStore; never log it, never send it to the renderer.
   */
  deviceKey: deviceKeySchema,
});

export type ActivatedTerminal = z.output<typeof activatedTerminalSchema>;

export async function activateTerminal(
  client: BackendClient,
  params: {
    businessId: string;
    branchId: string;
    terminalCode: string;
    accessToken: string;
  },
): Promise<ActivatedTerminal> {
  const businessId = encodeURIComponent(params.businessId);
  const branchId = encodeURIComponent(params.branchId);
  const { data } = await client.json(
    {
      method: 'POST',
      path: `/businesses/${businessId}/branches/${branchId}/terminals/activate`,
      clientType: 'web',
      accessToken: params.accessToken,
      body: { terminalCode: params.terminalCode },
    },
    activatedTerminalSchema,
  );
  return data;
}
