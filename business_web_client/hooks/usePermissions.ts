"use client";

import { useCallback } from "react";
import { useSessionIdentity, useSessionStore } from "@/components/providers/SessionProvider";
import type { PermissionKey } from "@/lib/permissions";

export type ClientAccess = {
  /** False until the first /me result is in the store. Gate with `ready` to avoid flashing the wrong UI. */
  ready: boolean;
  businessId: string;
  branchId: string | null;
  isOwner: boolean;
  can: (permission: PermissionKey) => boolean;
};

/** UI gating from the in-memory permission store. The backend still enforces every request. */
export function usePermissions(): ClientAccess {
  const { businessId, branchId, isOwner } = useSessionIdentity();
  const permissions = useSessionStore((state) => state.permissions);
  const ready = useSessionStore((state) => state.status !== "loading");
  const can = useCallback(
    (permission: PermissionKey) => isOwner || (permissions?.includes(permission) ?? false),
    [isOwner, permissions],
  );
  return { ready, businessId, branchId, isOwner, can };
}
