import { useId, useState, type ComponentProps } from 'react';
import type { IconType } from 'react-icons';
import { MdOutlineVisibility, MdOutlineVisibilityOff } from 'react-icons/md';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

type TextFieldProps = Omit<ComponentProps<'input'>, 'id'> & {
  label: string;
  /** Leading icon inside the field. */
  icon?: IconType;
  /** Renders as a password field with a show/hide toggle. */
  revealable?: boolean;
  /** Use the monospace face (codes and IDs). */
  mono?: boolean;
  invalid?: boolean;
  /** Inline validation message under the field. */
  errorMessage?: string;
};

/** Labelled input from the mockups: optional leading icon and reveal toggle. */
export function TextField({
  label,
  icon: Icon,
  revealable = false,
  mono = false,
  invalid = false,
  errorMessage,
  className,
  type,
  ...inputProps
}: TextFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const [revealed, setRevealed] = useState(false);
  const inputType = revealable ? (revealed ? 'text' : 'password') : type;

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative flex items-center">
        {Icon ? (
          <Icon
            aria-hidden="true"
            className="pointer-events-none absolute left-3 size-5 text-light-on-surface-variant"
          />
        ) : null}
        <Input
          id={id}
          type={inputType}
          aria-invalid={invalid || undefined}
          aria-describedby={errorMessage ? errorId : undefined}
          className={cn(
            Icon && 'pl-10',
            revealable && 'pr-11',
            mono && 'font-mono text-mono-md',
            className,
          )}
          {...inputProps}
        />
        {revealable ? (
          <button
            type="button"
            onClick={() => setRevealed((value) => !value)}
            aria-label={`${revealed ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
            aria-pressed={revealed}
            className="absolute right-1.5 inline-flex size-9 cursor-pointer items-center justify-center rounded text-light-on-surface-variant transition-colors duration-state-change hover:bg-light-surface-container-low hover:text-light-primary focus-visible:outline-2 focus-visible:outline-light-primary"
          >
            {revealed ? (
              <MdOutlineVisibilityOff aria-hidden="true" className="size-5" />
            ) : (
              <MdOutlineVisibility aria-hidden="true" className="size-5" />
            )}
          </button>
        ) : null}
      </div>
      {errorMessage ? (
        <span id={errorId} className="font-body text-body-sm text-light-error">
          {errorMessage}
        </span>
      ) : null}
    </div>
  );
}
