"use client";

import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { activateTerminalAction, resetTerminalActivationAction, revokeTerminalAction, updateTerminalAction } from "@/app/(app)/terminals/actions";
import { unwrap } from "@/lib/action-client";

function useRefreshing<TVariables, TData>(run: (variables: TVariables) => Promise<TData>) {
  const router = useRouter();
  return useMutation({ mutationFn: run, onSuccess: () => router.refresh() });
}

export const useUpdateTerminal = () =>
  useRefreshing(async (input: { terminalId: string; name?: string; status?: "active" | "maintenance" }) => unwrap(await updateTerminalAction(input)));
export const useRevokeTerminal = () => useRefreshing(async (terminalId: string) => unwrap(await revokeTerminalAction({ terminalId })));
export const useActivateTerminal = () =>
  useRefreshing(async (input: { branchId: string; terminalCode: string }) => unwrap(await activateTerminalAction(input)));
export const useResetTerminalActivation = () =>
  useRefreshing(async (terminalId: string) => unwrap(await resetTerminalActivationAction({ terminalId })));
