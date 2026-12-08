import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { FortisLoader } from './FortisLoader';

type SubmitButtonProps = Omit<ComponentProps<typeof Button>, 'children'> & {
  label: string;
  pendingLabel: string;
  pending: boolean;
};

/** Full-width primary action (button-primary in the mockups) with a pending state. */
export function SubmitButton({
  label,
  pendingLabel,
  pending,
  className,
  type = 'submit',
  ...props
}: SubmitButtonProps) {
  return (
    <Button
      type={type}
      size="lg"
      disabled={pending}
      aria-busy={pending || undefined}
      className={cn('w-full', className)}
      {...props}
    >
      {pending ? <FortisLoader size={18} surface="dark" label="" /> : null}
      <span className="font-label text-label-lg">
        {pending ? pendingLabel : label}
      </span>
    </Button>
  );
}
