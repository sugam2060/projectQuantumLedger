"use client";

import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { updateProfileAction } from "@/app/(app)/account/actions";
import { unwrap } from "@/lib/action-client";

export function useUpdateProfile() {
  const router = useRouter();
  return useMutation({
    mutationFn: async (name: string) => unwrap(await updateProfileAction({ name })),
    onSuccess: () => router.refresh(),
  });
}
