import { z } from 'zod';

/*
 * Typed IPC contract between the renderer and the main process.
 * Payload schemas are validated again in the main process (never trust the
 * renderer); the renderer reuses them for its forms.
 */

// ---------- Errors ----------

export const IPC_ERROR_CODES = [
  'validation',
  'network',
  'unauthorized',
  'forbidden',
  'not_found',
  'conflict',
  'rate_limited',
  'server',
  'not_activated',
  'storage',
  'unknown',
] as const;

export type IpcErrorCode = (typeof IPC_ERROR_CODES)[number];

export type IpcError = {
  code: IpcErrorCode;
  /** HTTP status from the backend, when there was one. */
  status: number | null;
  /** Safe, user-facing message. Never contains tokens or credentials. */
  message: string;
};

export type IpcResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: IpcError };

// ---------- App ----------

export type AppInfo = {
  version: string;
  platform: 'win32' | 'darwin' | 'linux' | 'other';
};

export type Connectivity = {
  online: boolean;
  checkedAt: string;
};

// ---------- Terminal ----------

export type TerminalInfo = {
  id: string;
  name: string;
  businessId: string;
  branchId: string;
  activatedAt: string;
};

export type TerminalState =
  | { activated: false }
  | { activated: true; terminal: TerminalInfo };

const uuidField = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter the ${label}.`)
    .pipe(z.guid(`${label} must be a valid ID (UUID).`));

export const activateTerminalInputSchema = z.object({
  terminalCode: z
    .string()
    .trim()
    .min(1, 'Enter the terminal activation code.')
    .max(64, 'The activation code is too long.'),
  businessId: uuidField('Business ID'),
  branchId: uuidField('Branch ID'),
  /** A manager or owner with `terminal:activate` at the branch authorises activation. */
  managerEmail: z
    .string()
    .trim()
    .min(1, 'Enter the authorizing manager email.')
    .pipe(z.email('Enter a valid email address.')),
  managerPassword: z
    .string()
    .min(1, 'Enter the authorizing manager password.')
    .max(256, 'The password is too long.'),
});

export type ActivateTerminalInput = z.output<
  typeof activateTerminalInputSchema
>;

// ---------- Session ----------

export type SessionUser = {
  id: string;
  email: string;
  name: string;
};

export type SessionInfo = {
  user: SessionUser;
  role: string | null;
  isOwner: boolean;
  permissions: string[];
  remember: boolean;
  terminal: TerminalInfo;
};

/** Non-secret persisted state from electron-store (src/process/store/app-store.ts). */
export type AppState = {
  terminalCode: string | null;
  initialLoad: boolean;
};

/**
 * Result of a `GET /authentication/me` check. `effectivePermissions` is set
 * only when a full load (`x-initial-load: true`) was made: after sign-in,
 * restore, or a changed `roleTemplateVersion`. Otherwise keep the cached list.
 */
export type MeCheck = {
  user: { id: string; name: string };
  isOwner: boolean;
  roleTemplate: string | null;
  roleTemplateVersion: string | null;
  effectivePermissions: string[] | null;
  checkedAt: string;
};

export const signInInputSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter your email.')
    .pipe(z.email('Enter a valid email address.')),
  password: z
    .string()
    .min(1, 'Enter your password.')
    .max(256, 'The password is too long.'),
  remember: z.boolean(),
});

export type SignInInput = z.output<typeof signInInputSchema>;

// ---------- Password reset ----------

export const passwordResetInputSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter a valid email address.')
    .max(254, 'Enter a valid email address.')
    .pipe(z.email('Enter a valid email address.')),
});

export type PasswordResetInput = z.output<typeof passwordResetInputSchema>;

export type PasswordResetResult = { message: string };
