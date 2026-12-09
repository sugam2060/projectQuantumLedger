"use client";

import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  cancelServiceRequestAction,
  createServiceRequestAction,
  getPricingAction,
  initiatePaymentAction,
  verifyPaymentAction,
} from "@/app/(app)/requests/actions";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { unwrap } from "@/lib/action-client";
import type { CreateServiceRequestBody } from "@/types/requests/schemas";
import type { PaymentProvider } from "@/types/shared/api";

/** Live unit prices for the request dialogs. Shared cache key, so every dialog reuses one fetch. */
export function usePricing(enabled = true) {
  return useQuery({
    queryKey: ["pricing"],
    queryFn: async () => unwrap(await getPricingAction()),
    enabled,
    staleTime: 60_000,
  });
}

/** Creates a request and opens its detail page, where the payment happens. */
export function useCreateServiceRequest() {
  const router = useRouter();
  const idempotency = useIdempotencyKey();
  return useMutation({
    mutationFn: async (body: CreateServiceRequestBody) => unwrap(await createServiceRequestAction(body, idempotency.keyFor(body))),
    onSuccess: (request) => {
      idempotency.settle();
      router.push(`/requests/${request.id}`);
    },
    onError: (error) => idempotency.settle(error),
  });
}

export function useCancelServiceRequest() {
  const router = useRouter();
  return useMutation({
    mutationFn: async (requestId: string) => unwrap(await cancelServiceRequestAction({ requestId })),
    onSuccess: () => router.refresh(),
  });
}

export function useInitiatePayment() {
  const idempotency = useIdempotencyKey();
  return useMutation({
    mutationFn: async (input: { requestId: string; provider: PaymentProvider }) =>
      unwrap(await initiatePaymentAction(input, idempotency.keyFor(input))),
    onSuccess: () => idempotency.settle(),
    onError: (error) => idempotency.settle(error),
  });
}

/** Runs once per return visit. The backend verifies idempotently, so no Idempotency-Key is sent. */
export function useVerifyPayment() {
  return useMutation({
    mutationFn: async (input: { requestId: string; paymentId: string; params: Record<string, string> }) =>
      unwrap(await verifyPaymentAction(input)),
  });
}
