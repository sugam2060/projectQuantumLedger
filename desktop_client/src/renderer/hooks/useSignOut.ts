import { useState } from 'react';
import { signOut } from '@/api/authentication';
import { usePermissionsStore } from '@/stores/permissions-store';

/** Signs the operator out. Local state is cleared even if the server can't be reached. */
export function useSignOut(onSignedOut: () => void) {
  const [pending, setPending] = useState(false);
  const clearPermissions = usePermissionsStore((state) => state.clear);

  const run = async () => {
    setPending(true);
    try {
      await signOut();
    } catch {
      // The main process always clears local tokens; nothing else to do here.
    } finally {
      setPending(false);
      clearPermissions();
      onSignedOut();
    }
  };

  return { signOut: run, pending };
}
