"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { fetchPlatformMeAction } from "@/app/(app)/session/actions";
import { useSessionStoreApi } from "@/components/session/session-context";
import { syncSession } from "@/lib/session/sync";

/**
 * Calls /platform/user/me through a Server Action on mount, on every route change and when the tab
 * regains focus. The first call asks for the permission list; later ones are light (see syncSession).
 * `gcTime: 0` so a cached result can never outlive the signed-in tree (the QueryClient is app-wide).
 */
export function usePlatformSessionSync() {
  const store = useSessionStoreApi();
  const pathname = usePathname();

  return useQuery({
    queryKey: ["platform-session", pathname],
    queryFn: async () => {
      await syncSession(store, (initialLoad) => fetchPlatformMeAction({ initialLoad }));
      return true;
    },
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: true,
  });
}
