import type {
  MeCheck,
  PasswordResetInput,
  PasswordResetResult,
  SessionInfo,
  SignInInput,
} from '@shared/ipc';
import { unwrap } from './client';

/** Current operator session, resuming a remembered one when possible. */
export function restoreSession(): Promise<SessionInfo | null> {
  return unwrap(window.fortis.session.restore());
}

/** Terminal-scoped staff sign-in. Tokens stay in the main process. */
export function signIn(input: SignInInput): Promise<SessionInfo> {
  return unwrap(window.fortis.session.signIn(input));
}

export function signOut(): Promise<null> {
  return unwrap(window.fortis.session.signOut());
}

/** POST /authentication/forgot-password. Always succeeds with the same message. */
export function requestPasswordReset(
  input: PasswordResetInput,
): Promise<PasswordResetResult> {
  return unwrap(window.fortis.password.requestReset(input));
}

/**
 * GET /authentication/me. The main process picks `x-initial-load`; the result
 * has `effectivePermissions` only after a full load.
 */
export function checkMe(): Promise<MeCheck> {
  return unwrap(window.fortis.session.checkMe());
}
