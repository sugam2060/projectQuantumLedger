"use client";

import type { ReactNode } from "react";
import { usePermissions } from "@/hooks/usePermissions";
import type { PermissionKey } from "@/lib/permissions";

type Props = {
  permission: PermissionKey;
  /** Shown when the permission is missing. Nothing renders while the permissions are still loading. */
  fallback?: ReactNode;
  children: ReactNode;
};

/** Renders server-built children only for users holding the permission (read from the client store). */
export function Can({ permission, fallback = null, children }: Props) {
  const { ready, can } = usePermissions();
  if (!ready) return null;
  return can(permission) ? children : fallback;
}
