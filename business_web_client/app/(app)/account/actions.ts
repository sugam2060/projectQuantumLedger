"use server";

import { updateProfile } from "@/api/profile";
import { invalidInput, runAction } from "@/lib/action";
import type { ActionResult } from "@/types/shared/action";
import { accountSchema } from "@/types/account/schemas";

export async function updateProfileAction(input: unknown): Promise<ActionResult<{ name: string }>> {
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const result = await runAction(() => updateProfile(parsed.data.name));
  return result.ok ? { ok: true, data: { name: result.data.user.name } } : result;
}
