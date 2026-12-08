"use server";

import { submitBusinessRequest } from "@/api/auth";
import { invalidInput, runAction } from "@/lib/action";
import type { ActionResult } from "@/types/shared/action";
import { businessRequestSchema, toFormData } from "@/types/request_business/schemas";

function formToObject(form: FormData): Record<string, FormDataEntryValue> {
  const entries: Record<string, FormDataEntryValue> = {};
  for (const [key, value] of form.entries()) entries[key] = value;
  // An empty optional field is omitted from the multipart body.
  entries.addressLine2 ??= "";
  return entries;
}

export async function submitBusinessRequestAction(
  form: FormData,
): Promise<ActionResult<{ message: string }>> {
  const parsed = businessRequestSchema.safeParse(formToObject(form));
  if (!parsed.success) return invalidInput;
  return runAction(() => submitBusinessRequest(toFormData(parsed.data)));
}
