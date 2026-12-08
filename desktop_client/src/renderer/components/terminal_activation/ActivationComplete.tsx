import { MdOutlinePointOfSale } from 'react-icons/md';
import { Button } from '@/components/ui/button';
import type { TerminalInfo } from '@shared/ipc';

type ActivationCompleteProps = {
  terminal: TerminalInfo;
  onContinue: () => void;
};

/** Shown in place of the form once activation succeeds (the mockup's "200" state). */
export function ActivationComplete({
  terminal,
  onContinue,
}: ActivationCompleteProps) {
  return (
    <div className="flex flex-col gap-gutter-md">
      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-gutter-md gap-y-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-md">
        <dt className="font-label text-label-md text-light-on-surface-variant">
          Terminal
        </dt>
        <dd className="truncate font-mono text-mono-sm text-light-on-surface">
          {terminal.name}
        </dd>
        <dt className="font-label text-label-md text-light-on-surface-variant">
          Branch ID
        </dt>
        <dd className="truncate font-mono text-mono-sm text-light-on-surface">
          {terminal.branchId}
        </dd>
      </dl>
      <Button size="lg" className="w-full" onClick={onContinue} autoFocus>
        <MdOutlinePointOfSale aria-hidden="true" className="size-5" />
        <span className="font-label text-label-lg">Continue to sign in</span>
      </Button>
    </div>
  );
}
