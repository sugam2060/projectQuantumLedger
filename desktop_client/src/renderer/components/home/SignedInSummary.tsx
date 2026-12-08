import { MdLogout } from 'react-icons/md';
import { Button } from '@/components/ui/button';
import { usePermissionsStore } from '@/stores/permissions-store';
import type { SessionInfo } from '@shared/ipc';

type SignedInSummaryProps = {
  session: SessionInfo;
  signingOut: boolean;
  onSignOut: () => void;
};

/** Minimal signed-in placeholder: who is signed in, on which terminal, and sign-out. */
export function SignedInSummary({
  session,
  signingOut,
  onSignOut,
}: SignedInSummaryProps) {
  const role = session.isOwner ? 'Owner' : (session.role ?? 'Staff');
  const permissionCount = usePermissionsStore((s) => s.permissions.length);
  const loadedAt = usePermissionsStore((s) => s.loadedAt);
  const isOwner = usePermissionsStore((s) => s.isOwner);
  const access = loadedAt
    ? isOwner
      ? 'Full access (owner)'
      : `${permissionCount} permissions`
    : 'Loading';
  const rows: [string, string][] = [
    ['Operator', session.user.name],
    ['Email', session.user.email],
    ['Role', role],
    ['Terminal', session.terminal.name],
    ['Access', access],
    ['Session', session.remember ? 'Remembered for 7 days' : 'This shift only'],
  ];

  return (
    <div className="flex flex-col gap-gutter-md">
      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-gutter-md gap-y-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-md">
        {rows.map(([term, value]) => (
          <div key={term} className="contents">
            <dt className="font-label text-label-md text-light-on-surface-variant">
              {term}
            </dt>
            <dd className="truncate font-body text-body-md text-light-on-surface">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="font-body text-body-sm text-light-on-surface-variant">
        Billing and inventory open here in an upcoming release.
      </p>
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="w-full"
        disabled={signingOut}
        aria-busy={signingOut || undefined}
        onClick={onSignOut}
      >
        <MdLogout aria-hidden="true" className="size-5" />
        <span className="font-label text-label-lg">
          {signingOut ? 'Signing out' : 'Sign out'}
        </span>
      </Button>
    </div>
  );
}
