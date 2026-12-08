"use server";

import { z } from "zod";
import { updateBusiness } from "@/api/businesses";
import { invalidInput, runAction } from "@/lib/action";
import { getAppContext } from "@/lib/auth/context";
import type { ActionResult } from "@/types/shared/action";
import type { BusinessUpdateResult } from "@/types/shared/api";
import { businessProfileSchema, DOCUMENT_FIELDS, idempotencyKeySchema } from "@/types/settings/schemas";
import { documentSchema } from "@/types/request_business/schemas";

const reasonSchema = z.string().trim().min(1).max(500);
const partialProfile = businessProfileSchema.partial();

/**
 * PATCH /businesses/:id. The business comes from the session. `Idempotency-Key` is required by the
 * API: the client keeps one key per logical attempt so a retry after a network failure replays the
 * stored result instead of applying the change twice.
 */
export async function updateBusinessAction(form: FormData): Promise<ActionResult<BusinessUpdateResult>> {
  const key = idempotencyKeySchema.safeParse(form.get("idempotencyKey"));
  const reason = reasonSchema.safeParse(form.get("reason"));
  if (!key.success || !reason.success) return invalidInput;

  const fields: Record<string, string> = {};
  for (const name of Object.keys(businessProfileSchema.shape)) {
    const value = form.get(name);
    if (typeof value === "string") fields[name] = value;
  }
  const profile = partialProfile.safeParse(fields);
  if (!profile.success) return invalidInput;

  const body = new FormData();
  body.append("reason", reason.data);
  for (const [name, value] of Object.entries(profile.data)) body.append(name, value);
  for (const name of DOCUMENT_FIELDS) {
    const file = form.get(name);
    if (file === null) continue;
    const parsed = documentSchema.safeParse(file);
    if (!parsed.success) return invalidInput;
    body.append(name, parsed.data, parsed.data.name);
  }
  if ([...body.keys()].length === 1) return invalidInput;

  const { businessId } = await getAppContext();
  // The backend enforces business:update and answers 403.
  return runAction(() => updateBusiness(businessId, body, key.data));
}
