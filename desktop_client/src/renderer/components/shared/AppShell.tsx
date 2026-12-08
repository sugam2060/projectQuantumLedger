import type { ReactNode } from 'react';
import { MdCloudOff, MdOutlineCloudDone, MdSync } from 'react-icons/md';
import { useAppVersion } from '@/hooks/useAppVersion';
import { useConnectivity } from '@/hooks/useConnectivity';
import { FortisEmblem, FortisLogo } from './FortisBrand';
import { SetupHelp } from './SetupHelp';

type AppShellProps = {
  children: ReactNode;
  /** Extra controls on the right of the header, before the version chip. */
  headerActions?: ReactNode;
  /** Hide "Setup help" once the terminal is set up and someone is signed in. */
  showSetupHelp?: boolean;
};

/**
 * Page frame shared by every screen (terminal_activation / sign_in mockups):
 * identity header, blueprint-grid stage with emblem watermarks, status footer.
 */
export function AppShell({
  children,
  headerActions,
  showSetupHelp = true,
}: AppShellProps) {
  const version = useAppVersion();

  return (
    <div className="flex min-h-screen flex-col justify-between">
      <header className="flex w-full items-center justify-between border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-xl py-gutter-lg">
        <div className="flex items-center">
          <FortisLogo className="h-7 w-auto" />
        </div>
        <div className="flex items-center gap-gutter-md">
          {headerActions}
          {version ? (
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              v{version}
            </span>
          ) : null}
          {showSetupHelp ? (
            <>
              <span
                className="h-4 w-px bg-light-outline-variant"
                aria-hidden="true"
              />
              <SetupHelp />
            </>
          ) : null}
        </div>
      </header>

      <main className="relative flex flex-1 items-center justify-center overflow-hidden bg-blueprint-grid px-gutter-lg py-section">
        <FortisEmblem
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -bottom-16 h-auto w-[460px] opacity-[0.045] select-none"
        />
        <FortisEmblem
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -left-20 h-auto w-[320px] opacity-[0.03] select-none"
        />
        {children}
      </main>

      <footer className="flex w-full items-center justify-between border-t border-light-outline-variant bg-light-surface-container-low px-gutter-xl py-gutter-md">
        <ConnectionStatus />
      </footer>
    </div>
  );
}

function ConnectionStatus() {
  const status = useConnectivity();
  const view = {
    checking: {
      Icon: MdSync,
      text: 'System: Checking',
      tone: 'text-light-on-surface-variant',
    },
    online: {
      Icon: MdOutlineCloudDone,
      text: 'System: Online',
      tone: 'text-light-secondary',
    },
    offline: {
      Icon: MdCloudOff,
      text: 'System: Offline',
      tone: 'text-light-error',
    },
  }[status];

  return (
    <div
      className="flex items-center text-light-on-surface-variant"
      role="status"
      aria-live="polite"
    >
      <span className="inline-flex items-center gap-1.5">
        <view.Icon aria-hidden="true" className={`size-4 ${view.tone}`} />
        <span className="font-mono text-mono-sm">{view.text}</span>
      </span>
    </div>
  );
}
