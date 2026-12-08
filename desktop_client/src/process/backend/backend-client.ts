import type { z } from 'zod';
import type { IpcErrorCode } from '@shared/ipc';

/*
 * Minimal HTTP client for the Fortis backend. Runs only in the main process,
 * so tokens and credentials never reach the renderer. All responses are
 * validated with zod before use.
 */

const DEFAULT_TIMEOUT_MS = 15_000;

export type ClientType = 'desktop' | 'web';

export type BackendRequest = {
  method: 'GET' | 'POST';
  /** Path below the API root, e.g. `/authentication/login`. */
  path: string;
  clientType: ClientType;
  terminalId?: string;
  accessToken?: string;
  body?: unknown;
  /** Extra request headers, e.g. `x-initial-load`. */
  headers?: Record<string, string>;
  timeoutMs?: number;
};

export type BackendResponse = {
  status: number;
  body: unknown;
  headers: Headers;
};

/** A failed backend call, already mapped to a safe IPC error code. */
export class BackendError extends Error {
  constructor(
    readonly code: IpcErrorCode,
    readonly status: number | null,
    /** Message from the backend's `{ message }` body, if any (not shown verbatim). */
    readonly backendMessage: string | null,
  ) {
    super(backendMessage ?? code);
    this.name = 'BackendError';
  }
}

export function codeForStatus(status: number): IpcErrorCode {
  if (status === 400 || status === 422) return 'validation';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 429) return 'rate_limited';
  if (status >= 500) return 'server';
  return 'unknown';
}

function messageFromBody(body: unknown): string | null {
  if (typeof body !== 'object' || body === null || !('message' in body)) {
    return null;
  }
  const { message } = body;
  if (typeof message === 'string') return message;
  if (Array.isArray(message)) {
    return message.filter((item) => typeof item === 'string').join('; ');
  }
  return null;
}

export class BackendClient {
  constructor(private readonly baseUrl: string) {}

  /** Sends a request and returns any HTTP response. Throws only on network failure. */
  async send(request: BackendRequest): Promise<BackendResponse> {
    const headers: Record<string, string> = {
      ...request.headers,
      Accept: 'application/json',
      'X-Client-Type': request.clientType,
    };
    if (request.terminalId) headers['X-Terminal-Id'] = request.terminalId;
    if (request.accessToken) {
      headers.Authorization = `Bearer ${request.accessToken}`;
    }
    if (request.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${request.path}`, {
        method: request.method,
        headers,
        body:
          request.body === undefined ? undefined : JSON.stringify(request.body),
        redirect: 'error',
        signal: AbortSignal.timeout(request.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      });
    } catch {
      throw new BackendError('network', null, null);
    }

    const text = await response.text().catch(() => '');
    let body: unknown = null;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = null;
      }
    }
    return { status: response.status, body, headers: response.headers };
  }

  /** Sends a request, fails on a non-2xx status and validates the JSON body. */
  async json<Schema extends z.ZodType>(
    request: BackendRequest,
    schema: Schema,
  ): Promise<{ data: z.output<Schema>; headers: Headers }> {
    const response = await this.send(request);
    if (response.status < 200 || response.status >= 300) {
      throw new BackendError(
        codeForStatus(response.status),
        response.status,
        messageFromBody(response.body),
      );
    }
    const parsed = schema.safeParse(response.body);
    if (!parsed.success) {
      console.error(
        `[backend] Unexpected response shape from ${request.method} ${request.path}`,
      );
      throw new BackendError('server', response.status, null);
    }
    return { data: parsed.data, headers: response.headers };
  }

  /** Sends a request and only checks for a 2xx status. */
  async expectOk(request: BackendRequest): Promise<BackendResponse> {
    const response = await this.send(request);
    if (response.status < 200 || response.status >= 300) {
      throw new BackendError(
        codeForStatus(response.status),
        response.status,
        messageFromBody(response.body),
      );
    }
    return response;
  }
}
