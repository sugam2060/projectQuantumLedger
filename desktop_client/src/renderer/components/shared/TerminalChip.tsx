import { MdOutlineStorefront } from 'react-icons/md';
import type { TerminalInfo } from '@shared/ipc';

/** Pill above the sign-in title naming the activated terminal (branch chip in the mockup). */
export function TerminalChip({ terminal }: { terminal: TerminalInfo }) {
  return (
    <span
      className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-light-secondary-container px-2.5 py-1 text-light-on-secondary-container"
      title={`Branch ${terminal.branchId}`}
    >
      <MdOutlineStorefront
        aria-hidden="true"
        className="size-[15px] shrink-0"
      />
      <span className="truncate font-mono text-mono-sm">{terminal.name}</span>
    </span>
  );
}
