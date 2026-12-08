import { useCallback, useEffect, useState } from 'react';
import { checkConnectivity } from '@/api/app';

export type ConnectivityStatus = 'checking' | 'online' | 'offline';

const POLL_INTERVAL_MS = 30_000;

/** Polls backend reachability for the status footer and re-checks on network changes. */
export function useConnectivity(): ConnectivityStatus {
  const [status, setStatus] = useState<ConnectivityStatus>('checking');

  const check = useCallback(async () => {
    try {
      const result = await checkConnectivity();
      setStatus(result.online ? 'online' : 'offline');
    } catch {
      setStatus('offline');
    }
  }, []);

  useEffect(() => {
    void check();
    const timer = window.setInterval(() => void check(), POLL_INTERVAL_MS);
    const onChange = () => void check();
    window.addEventListener('online', onChange);
    window.addEventListener('offline', onChange);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', onChange);
      window.removeEventListener('offline', onChange);
    };
  }, [check]);

  return status;
}
