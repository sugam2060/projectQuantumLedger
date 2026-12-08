"use server";

import { createBranch, provisionBusiness } from "@/api/platform-businesses";
import { rejectBusinessRequest } from "@/api/platform-business-requests";
import { runAction } from "@/lib/actions/run";
import { verifySession } from "@/lib/auth/dal";
import {
  createBranchActionSchema,
  provisionBusinessSchema,
  type ProvisionBusinessValues,
} from "@/types/businesses/schemas";
import { rejectRequestActionSchema, type BusinessRequestDetail } from "@/types/businesses/requests";
import type { CreateBranchResponse, ProvisionBusinessResponse } from "@/types/businesses/api";
import type { ActionResult } from "@/types/shared/api";
import type { z } from "zod";

const INVALID: ActionResult<never> = {
  ok: false,
  status: 400,
  message: "Some details are invalid. Check the form and try again.",
};

/** Approves a business request. Every Server Action is a public endpoint: session + validation first. */
export async function provisionBusinessAction(
  input: ProvisionBusinessValues,
): Promise<ActionResult<ProvisionBusinessResponse>> {
  await verifySession("/businesses");
  const parsed = provisionBusinessSchema.safeParse(input);
  if (!parsed.success) return INVALID;

  const { requestId, pan, ownerEmail, idempotencyKey } = parsed.data;
  return runAction(() =>
    provisionBusiness(requestId, { pan, ...(ownerEmail ? { ownerEmail } : {}) }, idempotencyKey),
  );
}

export async function createBranchAction(
  input: z.input<typeof createBranchActionSchema>,
): Promise<ActionResult<CreateBranchResponse>> {
  await verifySession("/businesses");
  const parsed = createBranchActionSchema.safeParse(input);
  if (!parsed.success) return INVALID;

  const { businessId, idempotencyKey, values } = parsed.data;
  return runAction(() => createBranch(businessId, values, idempotencyKey));
}

export async function rejectBusinessRequestAction(
  input: z.input<typeof rejectRequestActionSchema>,
): Promise<ActionResult<BusinessRequestDetail>> {
  await verifySession("/businesses?view=requests");
  const parsed = rejectRequestActionSchema.safeParse(input);
  if (!parsed.success) return INVALID;
  return runAction(() => rejectBusinessRequest(parsed.data.requestId, parsed.data.notes));
}
