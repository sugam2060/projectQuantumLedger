import "server-only";

import { ApiError } from "@/api/errors";

/** Optional data for a page that can still render without it (for example branch names for a label). */
export async function orFallback<T>(work: Promise<T>, fallback: T): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 403 || error.status === 404)) return fallback;
    throw error;
  }
}
