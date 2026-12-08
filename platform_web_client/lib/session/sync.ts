import type { ActionResult } from "@/types/shared/api";
import type { PlatformMe } from "@/types/session/api";
import type { SessionStore } from "./store";

export type FetchMe = (initialLoad: boolean) => Promise<ActionResult<PlatformMe>>;

function identity(me: PlatformMe) {
  return { name: me.user.name ?? me.user.displayName ?? me.user.email ?? "Platform user", email: me.user.email ?? "" };
}

/**
 * One /me round trip with the initialLoad protocol:
 * - Send the store's `initialLoad`. A response with the permission list is stored and flips it to false.
 * - A light response (initialLoad false) only refreshes the identity, unless the role differs from the
 *   stored one: then reset the store and ask once more with `true` to get the new permission list.
 */
export async function syncSession(store: SessionStore, fetchMe: FetchMe): Promise<void> {
  const first = await fetchMe(store.getState().initialLoad);
  if (!first.ok) {
    if (store.getState().status !== "ready") store.getState().setError();
    throw new Error(first.message);
  }

  const state = store.getState();
  const me = first.data;
  if (me.effectivePermissions) {
    state.applyInitial({ role: me.role, permissions: me.effectivePermissions, user: identity(me) });
    return;
  }

  if (state.role === me.role) {
    state.applyLight(identity(me));
    return;
  }

  // Role changed (or the list was missing): drop everything and refetch exactly once with true.
  state.reset();
  const second = await fetchMe(true);
  if (!second.ok || !second.data.effectivePermissions) {
    store.getState().setError();
    throw new Error(second.ok ? "Permission list missing from /me" : second.message);
  }
  store.getState().applyInitial({
    role: second.data.role,
    permissions: second.data.effectivePermissions,
    user: identity(second.data),
  });
}
