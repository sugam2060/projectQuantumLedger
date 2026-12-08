"use client";

import { Suspense, useState, type ReactNode } from "react";
import { usePlatformSessionSync } from "@/hooks/usePlatformSessionSync";
import { createSessionStore } from "@/lib/session/store";
import { SessionStoreContext } from "./session-context";

/** Renders nothing. usePathname() needs a Suspense boundary on routes with dynamic segments. */
function SessionSync() {
  usePlatformSessionSync();
  return null;
}

/**
 * Owns the session store for the signed-in area. The store is created per mounted tree (useState
 * initialiser), so nothing is shared between users on the server. It is dropped on unmount: leaving
 * the (app) layout for /auth/sign-out, /sign-in or /auth/refresh starts the next session at
 * initialLoad = true.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createSessionStore);

  return (
    <SessionStoreContext value={store}>
      <Suspense fallback={null}>
        <SessionSync />
      </Suspense>
      {children}
    </SessionStoreContext>
  );
}
