import "server-only";

import { unstable_rethrow } from "next/navigation";
import { ApiError } from "@/api/errors";
import type { ActionResult } from "@/types/shared/action";

export const invalidInput: ActionResult<never> = { ok: false, status: 400, message: "" };

/** Runs a backend call and maps expected failures to an ActionResult. Redirects (session loss) pass through. */
export async function runAction<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ApiError) {
      return {
        ok: false,
        status: error.status,
        message: error.status < 500 ? error.message : "",
      };
    }
    return { ok: false, status: 0, message: "" };
  }
}
