"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { refreshSessionAction } from "@/lib/auth/actions";
import { NAVIGATOR_LOCK_NAME } from "@/lib/auth/constants";
import { signInUrl } from "@/lib/auth/redirect";

/**
 * Refreshes the session after the page renders. Rotation is a side effect, so it runs from a
 * Server Action on mount (never from the GET itself, which stays safe to prefetch). The Web
 * Lock serializes tabs of this browser; the action skips rotation if another tab already
 * refreshed. Web Locks only cover one browser, see "Deployment constraints" in AGENTS.md.
 */
export function SessionRefresher({ next }: { next: string }) {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      const run = () => refreshSessionAction(next);
      const result =
        typeof navigator !== "undefined" && navigator.locks
          ? await navigator.locks.request(NAVIGATOR_LOCK_NAME, run)
          : await run();

      if (cancelled) return;
      router.replace(result.ok ? result.next : signInUrl(next));
    }

    void refresh();
    return () => {
      cancelled = true;
    };
  }, [next, router]);

  return null;
}
