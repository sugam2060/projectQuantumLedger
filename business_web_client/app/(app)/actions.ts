"use server";

import { fetchMe } from "@/api/me";
import { invalidInput, runAction } from "@/lib/action";
import type { ActionResult } from "@/types/shared/action";
import { initialLoadSchema, type MeSnapshot } from "@/types/session/schemas";

/**
 * Forwards `initialLoad` as the `x-initial-load` header. The session cookie is httpOnly, so the server cannot
 * read the browser's permission store; the client tells it whether it still needs the permission list.
 */
export async function fetchMeAction(input: unknown): Promise<ActionResult<MeSnapshot>> {
  const parsed = initialLoadSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const result = await runAction(() => fetchMe(parsed.data));
  if (!result.ok) return result;
  const me = result.data;
  return {
    ok: true,
    data: {
      isOwner: me.is_owner,
      roleTemplate: me.role_template,
      roleTemplateVersion: me.role_template_version,
      permissions: me.effectivePermissions ?? null,
    },
  };
}
