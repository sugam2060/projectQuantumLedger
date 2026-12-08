"use client";

import type { ReactNode } from "react";
import { useCan } from "@/components/session/session-context";
import type { PlatformPermissionKey } from "@/lib/auth/permissions";

type CanProps = { permission: PlatformPermissionKey; children: ReactNode; fallback?: ReactNode };

/**
 * Shows `children` only when the signed-in staff member holds `permission` (from the session store).
 * This is a UI convenience: the backend still enforces every action. Server-rendered children can be
 * passed through it.
 */
export function Can({ permission, children, fallback = null }: CanProps) {
  return useCan(permission) ? children : fallback;
}
