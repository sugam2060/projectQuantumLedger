"use client";

import { useMutation } from "@tanstack/react-query";
import { submitBusinessRequestAction } from "@/app/(auth)/request-business/actions";
import { unwrap } from "@/lib/action-client";
import { toFormData, type BusinessRequestValues } from "@/types/request_business/schemas";

export function useSubmitBusinessRequest() {
  return useMutation({
    mutationFn: async (values: BusinessRequestValues) =>
      unwrap(await submitBusinessRequestAction(toFormData(values))),
  });
}
