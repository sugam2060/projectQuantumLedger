import type { IpcError, IpcErrorCode, IpcResult } from '@shared/ipc';

/**
 * Renderer-side error for a failed bridge call. The message is already safe to
 * show to the operator.
 */
export class ApiError extends Error {
  readonly code: IpcErrorCode;
  readonly status: number | null;

  constructor(error: IpcError) {
    super(error.message);
    this.name = 'ApiError';
    this.code = error.code;
    this.status = error.status;
  }
}

/** Unwraps an IPC result, throwing an ApiError on failure. */
export async function unwrap<T>(call: Promise<IpcResult<T>>): Promise<T> {
  let result: IpcResult<T>;
  try {
    result = await call;
  } catch {
    throw new ApiError({
      code: 'unknown',
      status: null,
      message: 'The app could not complete that request. Try again.',
    });
  }
  if (!result.ok) throw new ApiError(result.error);
  return result.data;
}

export function toApiError(error: unknown): ApiError {
  return error instanceof ApiError
    ? error
    : new ApiError({
        code: 'unknown',
        status: null,
        message: 'Something went wrong. Try again.',
      });
}
