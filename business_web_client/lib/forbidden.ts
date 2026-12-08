import "server-only";

import { ApiError } from "@/api/errors";

export type Allowed<T> = { allowed: true; data: T } | { allowed: false };

/**
 * Pages no longer know the user's permissions on the server (they live in the browser store), so the backend
 * decides: a 403 becomes a restricted state instead of an error.
 */
export async function whenAllowed<T>(work: Promise<T>): Promise<Allowed<T>> {
  try {
    return { allowed: true, data: await work };
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) return { allowed: false };
    throw error;
  }
}
