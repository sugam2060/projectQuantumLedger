import type { IpcError, IpcErrorCode } from '@shared/ipc';
import { BackendError } from './backend/backend-client';

/** A failure raised by main-process logic with a user-facing message. */
export class AppError extends Error {
  constructor(
    readonly code: IpcErrorCode,
    message: string,
    readonly status: number | null = null,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export type ErrorMessages = Partial<Record<IpcErrorCode, string>>;

const DEFAULT_MESSAGES: Record<IpcErrorCode, string> = {
  validation: 'Some details were not accepted. Check them and try again.',
  network:
    "Can't reach the Fortis server. Check the network connection and try again.",
  unauthorized: 'Your session has ended. Sign in again.',
  forbidden: "You don't have permission to do that.",
  not_found: 'The requested item was not found.',
  conflict: 'That action conflicts with the current state.',
  rate_limited: 'Too many attempts. Wait a moment and try again.',
  server: 'The Fortis server had a problem. Try again shortly.',
  not_activated: 'This terminal has not been activated yet.',
  storage: 'Secure storage on this computer failed.',
  unknown: 'Something went wrong. Try again.',
};

/**
 * Converts any thrown value into a safe IPC error. Backend messages are not
 * forwarded verbatim: the renderer only sees messages written here or by the
 * caller, so internal details and credentials can't leak.
 */
export function toIpcError(
  error: unknown,
  messages: ErrorMessages = {},
): IpcError {
  if (error instanceof AppError) {
    return { code: error.code, status: error.status, message: error.message };
  }
  if (error instanceof BackendError) {
    return {
      code: error.code,
      status: error.status,
      message: messages[error.code] ?? DEFAULT_MESSAGES[error.code],
    };
  }
  console.error('[main] Unexpected error', error);
  return {
    code: 'unknown',
    status: null,
    message: messages.unknown ?? DEFAULT_MESSAGES.unknown,
  };
}
