import "server-only";

import { headers as requestHeaders } from "next/headers";
import { ApiError } from "./errors";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

type ErrorBody = { message?: string | string[] };

export type ApiRequestInit = Omit<RequestInit, "body"> & {
  /** JSON-serialised unless it is a FormData (multipart: the boundary header is set by fetch). */
  body?: unknown;
  /** Sent as `Authorization: Bearer <token>`. The token is httpOnly in the browser, so calls are server-side. */
  accessToken?: string;
};

/**
 * Best-effort client IP for the backend's per-IP rate limits. Every browser reaches the API through
 * this server, so without this header they would all share one bucket. The backend only honours
 * `X-Forwarded-For` when its TRUST_PROXY is set (see AGENTS.md).
 */
async function forwardedFor(): Promise<Record<string, string>> {
  try {
    const value = (await requestHeaders()).get("x-forwarded-for");
    return value ? { "X-Forwarded-For": value } : {};
  } catch {
    return {};
  }
}

/** Typed call to the Fortis backend that also returns the response headers (for `Set-Cookie`). */
export async function apiRequest<T>(
  path: string,
  init: ApiRequestInit = {},
): Promise<{ data: T; headers: Headers }> {
  const { body, headers, accessToken, ...rest } = init;
  const isForm = body instanceof FormData;

  const response = await fetch(`${API_URL}${path}`, {
    cache: "no-store",
    ...rest,
    headers: {
      ...(isForm || body === undefined ? {} : { "Content-Type": "application/json" }),
      "x-client-type": "web",
      ...(await forwardedFor()),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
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
