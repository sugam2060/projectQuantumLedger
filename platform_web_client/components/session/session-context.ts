"use client";

import { createContext, useContext } from "react";
import { useStore } from "zustand";
import type { PlatformPermissionKey } from "@/lib/auth/permissions";
import type { SessionActions, SessionState, SessionStore } from "@/lib/session/store";

export const SessionStoreContext = createContext<SessionStore | null>(null);

export function useSessionStoreApi(): SessionStore {
  const store = useContext(SessionStoreContext);
  if (!store) throw new Error("useSession* must be used inside <SessionProvider>");
  return store;
}

export function useSession<T>(selector: (state: SessionState & SessionActions) => T): T {
  return useStore(useSessionStoreApi(), selector);
}

/** `true` once the permission list is loaded and contains `permission`. False while loading. */
export function useCan(permission: PlatformPermissionKey): boolean {
  return useSession((state) => state.status === "ready" && state.permissions.includes(permission));
}
