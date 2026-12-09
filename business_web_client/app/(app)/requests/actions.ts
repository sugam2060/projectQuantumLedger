"use server";

import { z } from "zod";
import {
  cancelServiceRequest,
  createServiceRequest,
  getPricing,
  initiatePayment,
  verifyPayment,
} from "@/api/requests";
import { invalidInput, runAction } from "@/lib/action";
import { getAppContext } from "@/lib/auth/context";
import {
  createServiceRequestSchema,
  idempotencyKeySchema,
  initiatePaymentSchema,
  paymentInitiationSchema,
  verifyPaymentSchema,
} from "@/types/requests/schemas";
import type { ActionResult } from "@/types/shared/action";
import type { PaymentInitiation, PaymentVerification, Pricing, ServiceRequest } from "@/types/shared/api";

// The business always comes from the session. The backend enforces request:create / request:read (403).

export async function getPricingAction(): Promise<ActionResult<Pricing>> {
  const { businessId } = await getAppContext();
  return runAction(() => getPricing(businessId));
}

export async function createServiceRequestAction(input: unknown, idempotencyKey: unknown): Promise<ActionResult<ServiceRequest>> {
  const body = createServiceRequestSchema.safeParse(input);
  const key = idempotencyKeySchema.safeParse(idempotencyKey);
  if (!body.success || !key.success) return invalidInput;
  const { businessId } = await getAppContext();
  return runAction(() => createServiceRequest(businessId, body.data, key.data));
}

export async function cancelServiceRequestAction(input: unknown): Promise<ActionResult<ServiceRequest>> {
  const parsed = z.object({ requestId: z.uuid() }).safeParse(input);
  if (!parsed.success) return invalidInput;
  const { businessId } = await getAppContext();
  return runAction(() => cancelServiceRequest(businessId, parsed.data.requestId));
}

export async function initiatePaymentAction(input: unknown, idempotencyKey: unknown): Promise<ActionResult<PaymentInitiation>> {
  const parsed = initiatePaymentSchema.safeParse(input);
  const key = idempotencyKeySchema.safeParse(idempotencyKey);
  if (!parsed.success || !key.success) return invalidInput;
  const { businessId } = await getAppContext();
  return runAction(async () => {
    const result = await initiatePayment(businessId, parsed.data.requestId, parsed.data.provider, key.data);
    // Never hand the browser a redirect target that is not a plain http(s) URL with string fields.
    return paymentInitiationSchema.parse(result);
  });
}

export async function verifyPaymentAction(input: unknown): Promise<ActionResult<PaymentVerification>> {
  const parsed = verifyPaymentSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const { businessId } = await getAppContext();
  return runAction(() => verifyPayment(businessId, parsed.data.requestId, parsed.data.paymentId, parsed.data.params));
}
