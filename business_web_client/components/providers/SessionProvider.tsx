"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useStore } from "zustand";
import { fetchMeAction } from "@/app/(app)/actions";
import { createSessionStore, syncMe, type SessionState, type SessionStore } from "@/stores/session-store";
import type { SessionIdentity } from "@/types/session/schemas";

type SessionContextValue = { store: SessionStore; identity: SessionIdentity };

const SessionContext = createContext<SessionContextValue | null>(null);

/** Minimum gap between two light /me calls. A navigation, a focus and a mount can land together. */
const MIN_SYNC_GAP_MS = 5_000;

type Props = { identity: SessionIdentity; children: ReactNode };

/**
 * Owns the permission store for one signed-in user. Render it with `key={identity.userId}` so a different user
 * can never see the previous user's permissions. Leaving the signed-in tree (sign-out, session end) unmounts it,
 * and the next sign-in starts with `initialLoad = true` again.
 */
export function SessionProvider({ identity, children }: Props) {
  const [store] = useState<SessionStore>(createSessionStore);
  const [value] = useState<SessionContextValue>(() => ({ store, identity }));
  const pathname = usePathname();
  const inFlight = useRef(false);
  const lastSync = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (inFlight.current || Date.now() - lastSync.current < MIN_SYNC_GAP_MS) return;
      inFlight.current = true;
      try {
        await syncMe(store, fetchMeAction);
      } finally {
        lastSync.current = Date.now();
        inFlight.current = false;
      }
    };
    const onVisible = () => {
      if (!cancelled && document.visibilityState === "visible") void run();
    };
    void run();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
    // pathname: re-check on navigation so a role change is noticed on the next page.
  }, [store, pathname]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

function useSessionContext(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("Session hooks must be used inside <SessionProvider>");
  return value;
}

export function useSessionStore<T>(selector: (state: SessionState) => T): T {
  return useStore(useSessionContext().store, selector);
}

export function useSessionIdentity(): SessionIdentity {
  return useSessionContext().identity;
}
