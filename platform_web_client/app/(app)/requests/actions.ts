"use server";

import { approveRevokeServiceRequest, provisionServiceRequest, rejectServiceRequest } from "@/api/platform-service-requests";
import { runAction } from "@/lib/actions/run";
import { verifySession } from "@/lib/auth/dal";
import {
  idempotentRequestActionSchema,
  rejectServiceRequestActionSchema,
  type ServiceRequest,
} from "@/types/requests/api";
import type { ActionResult } from "@/types/shared/api";
import type { z } from "zod";

const INVALID: ActionResult<never> = {
  ok: false,
  status: 400,
  message: "Some details are invalid. Check the form and try again.",
};

/** Every Server Action is a public endpoint: session + validation first; the backend enforces the permission and payment. */
export async function provisionServiceRequestAction(
  input: z.input<typeof idempotentRequestActionSchema>,
): Promise<ActionResult<ServiceRequest>> {
  await verifySession("/requests");
  const parsed = idempotentRequestActionSchema.safeParse(input);
  if (!parsed.success) return INVALID;
  return runAction(() => provisionServiceRequest(parsed.data.requestId));
}

export async function approveRevokeServiceRequestAction(
  input: z.input<typeof idempotentRequestActionSchema>,
): Promise<ActionResult<ServiceRequest>> {
  await verifySession("/requests");
  const parsed = idempotentRequestActionSchema.safeParse(input);
  if (!parsed.success) return INVALID;
  return runAction(() => approveRevokeServiceRequest(parsed.data.requestId));
}

export async function rejectServiceRequestAction(
  input: z.input<typeof rejectServiceRequestActionSchema>,
): Promise<ActionResult<ServiceRequest>> {
  await verifySession("/requests");
  const parsed = rejectServiceRequestActionSchema.safeParse(input);
  if (!parsed.success) return INVALID;
  return runAction(() => rejectServiceRequest(parsed.data.requestId, parsed.data.notes));
}
