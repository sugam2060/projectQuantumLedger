"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { updateBusinessAction } from "@/app/(app)/settings/actions";
import { ApiError } from "@/api/errors";
import { unwrap } from "@/lib/action-client";
import type { BusinessSettingsValues, BusinessProfileValues } from "@/types/settings/schemas";
import { buildUpdateForm } from "@/types/settings/schemas";

type Attempt = { signature: string; key: string };

function signatureOf(form: FormData): string {
  return JSON.stringify(
    [...form.entries()]
      .filter(([name]) => name !== "idempotencyKey")
      .map(([name, value]) => [name, value instanceof File ? `${value.name}:${value.size}:${value.lastModified}` : value]),
  );
}

/**
 * Idempotency: the backend replays the stored response for the same key + payload and answers 409 for
 * the same key with a different payload. So the key is reused only when the previous attempt ended in
 * an unknown state (network failure, 5xx) and the payload is unchanged; every other submit gets a new key.
 */
export function useUpdateBusiness(current: Record<keyof BusinessProfileValues, string>) {
  const router = useRouter();
  const unresolved = useRef<Attempt | null>(null);

  return useMutation({
    mutationFn: async (values: BusinessSettingsValues) => {
      const draft = buildUpdateForm(values, current, "pending");
      const signature = signatureOf(draft);
      const key = unresolved.current?.signature === signature ? unresolved.current.key : crypto.randomUUID();
      unresolved.current = { signature, key };

      draft.set("idempotencyKey", key);
      const result = await updateBusinessAction(draft);
      if (!result.ok && result.status > 0 && result.status < 500) unresolved.current = null;
      return unwrap(result);
    },
    onSuccess: () => {
      unresolved.current = null;
      router.refresh();
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status > 0 && error.status < 500) unresolved.current = null;
    },
  });
}
