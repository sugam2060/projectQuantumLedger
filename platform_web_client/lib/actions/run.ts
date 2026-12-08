import "server-only";

import { ApiError } from "@/api/client";
import type { ActionResult } from "@/types/shared/api";

const GENERIC_MESSAGE = "Something went wrong on our side. Try again in a moment.";

/**
 * Runs a backend call inside a Server Action and turns expected API failures into a result.
 * Anything that is not an ApiError (including Next's redirect signal) is rethrown untouched.
 * Backend messages are only passed through for 4xx; 5xx details stay on the server.
 */
export async function runAction<T>(call: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await call() };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    const message = error.status >= 500 || error.status === 401 ? GENERIC_MESSAGE : error.message;
    return { ok: false, status: error.status, message: error.status === 403 ? "You do not have permission to do this." : message };
  }
}
