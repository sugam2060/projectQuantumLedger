import type { FormEventHandler } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { MdOutlineMail } from 'react-icons/md';
import { TextField } from '@/components/shared/TextField';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type {
  PasswordResetFormInput,
  PasswordResetFormValues,
} from '@/types/sign_in/form';

type ForgotPasswordDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: UseFormReturn<PasswordResetFormInput, unknown, PasswordResetFormValues>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  requestError: string | null;
};

/** "Reset password" dialog from designs/sign_in.html. */
export function ForgotPasswordDialog({
  open,
  onOpenChange,
  form,
  onSubmit,
  requestError,
}: ForgotPasswordDialogProps) {
  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  return (
    <Dialog open={open} onOpenChange={(next) => onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset password</DialogTitle>
          <DialogDescription>
            Enter your account email and we will send you a password reset link.
          </DialogDescription>
        </DialogHeader>

        <form
          className="flex flex-col gap-gutter-md"
          noValidate
          onSubmit={onSubmit}
        >
          <TextField
            label="Email"
            icon={MdOutlineMail}
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="alex.rivera@fortispos.com"
            autoFocus
            invalid={Boolean(errors.email)}
            errorMessage={errors.email?.message ?? requestError ?? undefined}
            {...register('email')}
          />
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>
              Cancel
            </DialogClose>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Sending' : 'Send reset link'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
