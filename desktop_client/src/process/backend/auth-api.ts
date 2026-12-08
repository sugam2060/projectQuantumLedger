import { z } from 'zod';
import { BackendError, type BackendClient } from './backend-client';

/*
 * Authentication endpoints (backend/endpoints-details.md and
 * backend/src/authentication/README.md). Every auth route the desktop app
 * uses lives here, so contract changes are made in one place.
 */

const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
});

const membershipSchema = z.object({
  businessId: z.string(),
  branchId: z.string().nullable(),
  isOwner: z.boolean(),
  roleId: z.string().nullable(),
  role: z.string().nullable().optional(),
});

const loginResponseSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1).optional(),
  user: userSchema,
  memberships: z.array(membershipSchema).default([]),
  effectivePermissions: z.array(z.string()).default([]),
  /** Returned by `terminal-login` (Round 1 plan). */
  terminal: z
    .object({ id: z.string(), branchId: z.string(), businessId: z.string() })
    .optional(),
});

const refreshResponseSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  user: userSchema.optional(),
  effectivePermissions: z.array(z.string()).optional(),
});

export type LoginResponse = z.output<typeof loginResponseSchema>;
export type RefreshResponse = z.output<typeof refreshResponseSchema>;
export type Membership = z.output<typeof membershipSchema>;

type Credentials = { email: string; password: string; remember: boolean };

/** This machine's terminal binding (Round 2: device-bound terminals). */
export type TerminalBinding = { terminalId: string; deviceKey: string };

/**
 * Staff sign-in bound to this terminal.
 *
 * Uses `POST /authentication/terminal-login` with `terminalId` and the
 * `deviceKey` from activation in the body. If that route is missing (404) it
 * falls back to `POST /authentication/login` with `X-Terminal-Id` and
 * `X-Device-Key`, which the backend holds to the same rules.
 *
 * Every failure (bad credentials, wrong or reset deviceKey, unknown or revoked
 * terminal, branch not covered) is the same generic 401 by contract.
 */
export async function terminalLogin(
  client: BackendClient,
  binding: TerminalBinding,
  credentials: Credentials,
): Promise<LoginResponse> {
  const { terminalId, deviceKey } = binding;
  try {
    const { data } = await client.json(
      {
        method: 'POST',
        path: '/authentication/terminal-login',
        clientType: 'desktop',
        terminalId,
        body: { ...credentials, terminalId, deviceKey },
      },
      loginResponseSchema,
    );
    return data;
  } catch (error) {
    if (!(error instanceof BackendError) || error.status !== 404) throw error;
  }

  const { data } = await client.json(
    {
      method: 'POST',
      path: '/authentication/login',
      clientType: 'desktop',
      terminalId,
      headers: { 'X-Device-Key': deviceKey },
      body: credentials,
    },
    loginResponseSchema,
  );
  return data;
}

/** Rotates the refresh token. Single use: callers must serialise refreshes. */
export async function refreshSession(
  client: BackendClient,
  terminalId: string,
  refreshToken: string,
): Promise<RefreshResponse> {
  const { data } = await client.json(
    {
      method: 'POST',
      path: '/authentication/refresh',
      clientType: 'desktop',
      terminalId,
      body: { refreshToken },
    },
    refreshResponseSchema,
  );
  return data;
}

/** Revokes a refresh token server-side. Best effort: never throws. */
export async function logout(
  client: BackendClient,
  clientType: 'desktop' | 'web',
  refreshToken: string,
  terminalId?: string,
): Promise<void> {
  try {
    await client.send({
      method: 'POST',
      path: '/authentication/logout',
      clientType,
      terminalId,
      body: { refreshToken },
      timeoutMs: 5_000,
    });
  } catch {
    // Offline sign-out still clears local state; the token expires on its own.
  }
}

/**
 * Short-lived sign-in of the manager who authorises a terminal activation.
 *
 * A terminal that is not active yet cannot be used for `X-Client-Type:
 * desktop` sign-in, so the manager signs in as a `web` client, which needs no
 * terminal. The access token comes back in the body; the refresh token comes
 * back only as a cookie, which is captured here so the caller can revoke it.
 */
export async function managerLogin(
  client: BackendClient,
  email: string,
  password: string,
): Promise<{ accessToken: string; refreshToken: string | null }> {
  const { data, headers } = await client.json(
    {
      method: 'POST',
      path: '/authentication/login',
      clientType: 'web',
      body: { email, password, remember: false },
    },
    loginResponseSchema,
  );
  return {
    accessToken: data.accessToken,
    refreshToken: readRefreshCookie(headers),
  };
}

function readRefreshCookie(headers: Headers): string | null {
  for (const cookie of headers.getSetCookie()) {
    const match = /^refresh_token=([^;]*)/.exec(cookie);
    if (match?.[1]) return decodeURIComponent(match[1]);
  }
  return null;
}

/** Always 202 with the same body: never reveals whether an account exists. */
export async function requestPasswordReset(
  client: BackendClient,
  email: string,
): Promise<void> {
  await client.expectOk({
    method: 'POST',
    path: '/authentication/forgot-password',
    clientType: 'desktop',
    body: { email },
  });
}
