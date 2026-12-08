import { createStore, type StoreApi } from "zustand/vanilla";
import type { ActionResult } from "@/types/shared/action";
import type { MeSnapshot } from "@/types/session/schemas";

export type SessionStatus = "loading" | "ready" | "error";

export type SessionState = {
  /** True until a /me response has been stored. It is sent as `x-initial-load`. */
  initialLoad: boolean;
  status: SessionStatus;
  permissions: string[] | null;
  roleTemplate: string | null;
  roleTemplateVersion: string | null;
  /** A full /me response arrived: keep the permission list and stop asking for it. */
  applyFull: (me: MeSnapshot & { permissions: string[] }) => void;
  /** A light /me response matched the stored role version: nothing to update. */
  markLight: () => void;
  /** Back to the start state: the next /me asks for permissions again. */
  reset: () => void;
  fail: () => void;
};

export type SessionStore = StoreApi<SessionState>;

const EMPTY = { initialLoad: true, status: "loading", permissions: null, roleTemplate: null, roleTemplateVersion: null } as const;

/**
 * One store per signed-in tree, created inside a provider. Never a module-level singleton: on the server a
 * shared module would be shared by every user's requests. Memory only, nothing is persisted.
 */
export function createSessionStore(): SessionStore {
  return createStore<SessionState>()((set) => ({
    ...EMPTY,
    applyFull: (me) =>
      set({
        initialLoad: false,
        status: "ready",
        permissions: me.permissions,
        roleTemplate: me.roleTemplate,
        roleTemplateVersion: me.roleTemplateVersion,
      }),
    markLight: () => set({ initialLoad: false, status: "ready" }),
    reset: () => set({ ...EMPTY }),
    fail: () => set((state) => (state.permissions === null ? { status: "error" } : state)),
  }));
}

export type MeLoader = (initialLoad: boolean) => Promise<ActionResult<MeSnapshot>>;

/**
 * Loads /me according to the store. First call sends `initialLoad: true` and keeps the permissions. Later calls
 * send false; if the role template or its version moved (or nothing is stored) the store is reset and /me is fetched once more
 * with true.
 */
export async function syncMe(store: SessionStore, load: MeLoader): Promise<void> {
  const state = store.getState();
  const first = await load(state.initialLoad);
  if (!first.ok) return state.fail();

  const me = first.data;
  if (me.permissions) return store.getState().applyFull({ ...me, permissions: me.permissions });

  const stored = store.getState();
  const unchanged =
    stored.permissions !== null &&
    stored.roleTemplate === me.roleTemplate &&
    stored.roleTemplateVersion === me.roleTemplateVersion;
  if (unchanged) return stored.markLight();

  store.getState().reset();
  const full = await load(true);
  if (full.ok && full.data.permissions) store.getState().applyFull({ ...full.data, permissions: full.data.permissions });
  else store.getState().fail();
}
