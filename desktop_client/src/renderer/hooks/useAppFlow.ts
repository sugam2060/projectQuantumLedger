import { useCallback, useEffect, useState } from 'react';
import { restoreSession } from '@/api/authentication';
import { getTerminalState } from '@/api/terminals';
import type { AppScreen } from '@/types/shared/app-flow';
import type { SessionInfo, TerminalInfo } from '@shared/ipc';

/** Keeps the boot loader up long enough to read as intentional, not a flicker. */
const MIN_LOADER_MS = 600;

const delay = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Decides the first screen (activation, sign-in or home) and moves between them. */
export function useAppFlow() {
  const [screen, setScreen] = useState<AppScreen>({ name: 'loading' });

  useEffect(() => {
    let cancelled = false;

    async function boot(): Promise<AppScreen> {
      const state = await getTerminalState();
      if (!state.activated) return { name: 'activation' };
      const session = await restoreSession().catch(() => null);
      return session
        ? { name: 'home', session }
        : { name: 'sign-in', terminal: state.terminal };
    }

    void Promise.all([
      boot().catch((): AppScreen => ({ name: 'activation' })),
      delay(MIN_LOADER_MS),
    ]).then(([next]) => {
      if (!cancelled) setScreen(next);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const showSignIn = useCallback((terminal: TerminalInfo) => {
    setScreen({ name: 'sign-in', terminal });
  }, []);

  const showHome = useCallback((session: SessionInfo) => {
    setScreen({ name: 'home', session });
  }, []);

  const showActivation = useCallback(() => {
    setScreen({ name: 'activation' });
  }, []);

  /** Sign-in when the terminal is still fully activated, otherwise activation. */
  const showSignInOrActivation = useCallback(() => {
    void getTerminalState()
      .then(
        (state): AppScreen =>
          state.activated
            ? { name: 'sign-in', terminal: state.terminal }
            : { name: 'activation' },
      )
      .catch((): AppScreen => ({ name: 'activation' }))
      .then(setScreen);
  }, []);

  return {
    screen,
    showSignIn,
    showHome,
    showActivation,
    showSignInOrActivation,
  };
}
