const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type ErrorBody = { message?: string | string[] };

type ApiRequestInit = Omit<RequestInit, "body"> & {
  body?: unknown;
  /** Sent as `Authorization: Bearer <token>` (server-side calls only; the token is httpOnly in the browser). */
  accessToken?: string;
};

/** Typed JSON call to the Fortis backend that also returns the response headers (for `Set-Cookie`). */
export async function apiRequest<T>(
  path: string,
  init: ApiRequestInit = {},
): Promise<{ data: T; headers: Headers }> {
  const { body, headers, accessToken, ...rest } = init;

  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      "x-client-type": "web",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as ErrorBody | null;
    const message = Array.isArray(error?.message)
      ? error.message.join(", ")
      : (error?.message ?? response.statusText);
    throw new ApiError(response.status, message);
  }

  const data = (await response.json().catch(() => ({}))) as T;
  return { data, headers: response.headers };
}

export async function apiFetch<T>(path: string, init: ApiRequestInit = {}): Promise<T> {
  return (await apiRequest<T>(path, init)).data;
}
