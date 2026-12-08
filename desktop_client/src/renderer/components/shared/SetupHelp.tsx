import { MdHelpOutline } from 'react-icons/md';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover';

const STEPS = [
  'An owner or manager adds this terminal to a branch. Fortis emails its activation code.',
  'Enter the code with the Business ID and Branch ID, then sign in as a manager with terminal activation rights to authorize it.',
  'After activation, staff sign in with their own email and password.',
] as const;

/** "Setup help" button in the header. */
export function SetupHelp() {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="secondary"
            size="sm"
            className="rounded bg-light-surface-container-low"
          />
        }
      >
        <MdHelpOutline
          aria-hidden="true"
          className="size-4 text-light-secondary"
        />
        <span className="font-label text-label-md">Setup help</span>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8}>
        <PopoverHeader>
          <PopoverTitle>Setting up this terminal</PopoverTitle>
          <PopoverDescription>
            You need the activation email and an authorizing manager.
          </PopoverDescription>
        </PopoverHeader>
        <ol className="flex flex-col gap-gutter-sm">
          {STEPS.map((step, index) => (
            <li key={step} className="flex gap-gutter-sm">
              <span className="font-mono text-mono-sm text-light-secondary tabular-nums">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="font-body text-body-sm text-light-on-surface">
                {step}
              </span>
            </li>
          ))}
        </ol>
      </PopoverContent>
    </Popover>
  );
}
