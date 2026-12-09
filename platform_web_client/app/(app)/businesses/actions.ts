"use server";

import { getBranch, listBusinessLogs, provisionBusiness } from "@/api/platform-businesses";
import { rejectBusinessRequest } from "@/api/platform-business-requests";
import { runAction } from "@/lib/actions/run";
import { verifySession } from "@/lib/auth/dal";
import {
  logsScopeSchema,
  provisionBusinessSchema,
  type ProvisionBusinessValues,
} from "@/types/businesses/schemas";
import { rejectRequestActionSchema, type BusinessRequestDetail } from "@/types/businesses/requests";
import type {
  BranchDetailResponse,
  ProvisionBusinessResponse,
} from "@/types/businesses/api";
import type { BusinessLogsPage } from "@/types/businesses/logs";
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

export async function rejectBusinessRequestAction(
  input: z.input<typeof rejectRequestActionSchema>,
): Promise<ActionResult<BusinessRequestDetail>> {
  await verifySession("/businesses?view=requests");
  const parsed = rejectRequestActionSchema.safeParse(input);
  if (!parsed.success) return INVALID;
  return runAction(() => rejectBusinessRequest(parsed.data.requestId, parsed.data.notes));
}

/** One page of a business's logs (optionally narrowed to a branch or terminal). The backend enforces audit:read. */
export async function fetchBusinessLogsAction(
  input: z.input<typeof logsScopeSchema>,
): Promise<ActionResult<BusinessLogsPage>> {
  await verifySession("/businesses");
  const parsed = logsScopeSchema.safeParse(input);
  if (!parsed.success) return INVALID;
  return runAction(() => listBusinessLogs(parsed.data));
}

const branchScopeSchema = logsScopeSchema.pick({ businessId: true }).extend({ branchId: logsScopeSchema.shape.businessId });

export async function fetchBranchDetailAction(
  input: z.input<typeof branchScopeSchema>,
): Promise<ActionResult<BranchDetailResponse>> {
  await verifySession("/businesses");
  const parsed = branchScopeSchema.safeParse(input);
  if (!parsed.success) return INVALID;
  return runAction(() => getBranch(parsed.data.businessId, parsed.data.branchId));
}
