import { createStore, type StoreApi } from "zustand/vanilla";
import type { PlatformPermissionKey, PlatformRole } from "@/lib/auth/permissions";
import { PlatformPermission } from "@/lib/auth/permissions";

export type SessionUser = { name: string; email: string };

export type SessionState = {
  /** `loading` until the first /me result; `error` if it failed. */
  status: "loading" | "ready" | "error";
  /** Sent as `x-initial-load`. True until a /me call returned the permission list. */
  initialLoad: boolean;
  role: PlatformRole | null;
  permissions: readonly PlatformPermissionKey[];
  user: SessionUser | null;
};

export type SessionActions = {
  /** A /me response that carried the permission list: keep it and stop asking for it. */
  applyInitial: (payload: { role: PlatformRole; permissions: readonly string[]; user: SessionUser }) => void;
  /** A light /me response (no list): refresh the identity only. */
  applyLight: (user: SessionUser) => void;
  setError: () => void;
  /** Back to the signed-out state: initialLoad true, no role, no permissions. */
  reset: () => void;
};

export type SessionStore = StoreApi<SessionState & SessionActions>;

const KNOWN_PERMISSIONS: readonly string[] = Object.values(PlatformPermission);

const INITIAL: SessionState = {
  status: "loading",
  initialLoad: true,
  role: null,
  permissions: [],
  user: null,
};

/**
 * One store per mounted tree (see SessionProvider), never a module-level singleton: a singleton
 * would be shared by every request on the server and could leak one user's permissions to another.
 * Memory only: nothing is persisted to localStorage or cookies.
 */
export function createSessionStore(): SessionStore {
  return createStore<SessionState & SessionActions>()((set) => ({
    ...INITIAL,
    applyInitial: ({ role, permissions, user }) =>
      set({
        status: "ready",
        initialLoad: false,
        role,
        // Unknown permission strings are ignored: the UI only checks keys it knows about.
        permissions: permissions.filter((value): value is PlatformPermissionKey => KNOWN_PERMISSIONS.includes(value)),
        user,
      }),
    applyLight: (user) => set({ user }),
    setError: () => set({ status: "error" }),
    reset: () => set({ ...INITIAL }),
  }));
}
