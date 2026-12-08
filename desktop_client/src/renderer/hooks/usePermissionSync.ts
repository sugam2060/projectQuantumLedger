import { useEffect, useRef } from 'react';
import { checkMe } from '@/api/authentication';
import { toApiError } from '@/api/client';
import { usePermissionsStore } from '@/stores/permissions-store';

/** Light /me checks while signed in (the endpoint allows 60 requests a minute). */
const RECHECK_INTERVAL_MS = 5 * 60_000;
/** Don't recheck more often than this when the window regains focus. */
const FOCUS_RECHECK_MIN_MS = 60_000;

/**
 * Keeps the permissions store in sync with `GET /authentication/me`. The first
 * call after sign-in or restore is a full load; later calls are light and the
 * main process refetches the full list only when the role version changed.
 */
export function usePermissionSync(onSessionEnded: () => void): void {
  const applyMe = usePermissionsStore((state) => state.applyMe);
  const clear = usePermissionsStore((state) => state.clear);
  const lastCheck = useRef(0);
  const endedRef = useRef(onSessionEnded);
  endedRef.current = onSessionEnded;

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      lastCheck.current = Date.now();
      try {
        const me = await checkMe();
        if (!cancelled) applyMe(me);
      } catch (error) {
        if (cancelled) return;
        if (toApiError(error).code === 'unauthorized') {
          clear();
          endedRef.current();
        }
        // Network and server errors keep the cached permissions.
      }
    };

    void run();
    const timer = window.setInterval(() => void run(), RECHECK_INTERVAL_MS);
    const onFocus = () => {
      if (Date.now() - lastCheck.current >= FOCUS_RECHECK_MIN_MS) void run();
    };
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [applyMe, clear]);
}
