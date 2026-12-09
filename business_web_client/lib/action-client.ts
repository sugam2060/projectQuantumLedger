import { ApiError } from "@/api/errors";
import type { ActionResult } from "@/types/shared/action";

/** For `useMutation`: turns a failed ActionResult into a thrown ApiError so `onError` handles it. */
export function unwrap<T>(result: ActionResult<T>): T {
  if (!result.ok) throw new ApiError(result.status, result.message);
  return result.data;
}
