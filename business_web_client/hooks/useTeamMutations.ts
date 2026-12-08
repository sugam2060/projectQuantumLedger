"use client";

import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import {
  createRoleAction,
  deleteRoleAction,
  endMembershipAction,
  inviteAction,
  overrideAction,
  resendInvitationAction,
  revokeInvitationAction,
  updateMemberAction,
  updateRoleAction,
} from "@/app/(app)/team/actions";
import { unwrap } from "@/lib/action-client";

/**
 * Each hook wraps a Server Action in useMutation and refreshes the server-rendered page on success,
 * so the lists re-fetch (reads are request-time Server Component fetches, not a client cache).
 */
function useRefreshingMutation<TVariables, TData>(run: (variables: TVariables) => Promise<TData>) {
  const router = useRouter();
  return useMutation({
    mutationFn: run,
    onSuccess: () => router.refresh(),
  });
}

export const useInvite = () => useRefreshingMutation(async (input: unknown) => unwrap(await inviteAction(input)));
export const useResendInvitation = () => useRefreshingMutation(async (id: string) => unwrap(await resendInvitationAction({ id })));
export const useRevokeInvitation = () => useRefreshingMutation(async (id: string) => unwrap(await revokeInvitationAction({ id })));
export const useUpdateMember = () => useRefreshingMutation(async (input: { userId: string; roleId?: string; branchId?: string | null }) => unwrap(await updateMemberAction(input)));
export const useEndMembership = () => useRefreshingMutation(async (id: string) => unwrap(await endMembershipAction({ id })));
export const useSetOverride = () => useRefreshingMutation(async (input: { userId: string; permissionKey: string; effect: "allow" | "deny" | "inherit" }) => unwrap(await overrideAction(input)));
export const useCreateRole = () => useRefreshingMutation(async (input: unknown) => unwrap(await createRoleAction(input)));
export const useUpdateRole = () => useRefreshingMutation(async (input: unknown) => unwrap(await updateRoleAction(input)));
export const useDeleteRole = () => useRefreshingMutation(async (id: string) => unwrap(await deleteRoleAction({ id })));
