import type { FormEventHandler } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { MdLockOutline, MdOutlineKey, MdOutlineMail } from 'react-icons/md';
import { SubmitButton } from '@/components/shared/SubmitButton';
import { TextField } from '@/components/shared/TextField';
import type {
  ActivationFormInput,
  ActivationFormValues,
} from '@/types/terminal_activation/form';

type ActivationFormProps = {
  form: UseFormReturn<ActivationFormInput, unknown, ActivationFormValues>;
  onSubmit: FormEventHandler<HTMLFormElement>;
};

/** Terminal code, Business ID and Branch ID, plus the authorizing manager sign-in. */
export function ActivationForm({ form, onSubmit }: ActivationFormProps) {
  const {
    register,
    formState: { errors, isSubmitting },
  } = form;

  return (
    <form
      className="flex flex-col gap-gutter-md"
      noValidate
      onSubmit={onSubmit}
    >
      <TextField
        label="Terminal code"
        icon={MdOutlineKey}
        revealable
        mono
        autoComplete="off"
        spellCheck={false}
        placeholder="POS-8492-KLMN"
        invalid={Boolean(errors.terminalCode)}
        errorMessage={errors.terminalCode?.message}
        {...register('terminalCode')}
      />
      <TextField
        label="Business ID"
        revealable
        mono
        autoComplete="off"
        spellCheck={false}
        placeholder="8b6dd8d2-53d4-4f52-87a1-5e8187423d56"
        invalid={Boolean(errors.businessId)}
        errorMessage={errors.businessId?.message}
        {...register('businessId')}
      />
      <TextField
        label="Branch ID"
        revealable
        mono
        autoComplete="off"
        spellCheck={false}
        placeholder="01234567-89ab-4cde-8f01-23456789abcd"
        invalid={Boolean(errors.branchId)}
        errorMessage={errors.branchId?.message}
        {...register('branchId')}
      />

      <fieldset className="mt-gutter-xs flex flex-col gap-gutter-md border-t border-light-outline-variant pt-gutter-md">
        <legend className="sr-only">Authorizing manager</legend>
        <div className="flex flex-col gap-0.5">
          <span className="font-label text-label-lg text-light-primary">
            Authorized by
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            An owner or manager with terminal activation rights at this branch.
            Their sign-in is used once and never stored.
          </span>
        </div>
        <TextField
          label="Manager email"
          icon={MdOutlineMail}
          type="email"
          inputMode="email"
          autoComplete="off"
          placeholder="manager@example.com"
          invalid={Boolean(errors.managerEmail)}
          errorMessage={errors.managerEmail?.message}
          {...register('managerEmail')}
        />
        <TextField
          label="Manager password"
          icon={MdLockOutline}
          revealable
          autoComplete="off"
          placeholder="Enter the manager password"
          invalid={Boolean(errors.managerPassword)}
          errorMessage={errors.managerPassword?.message}
          {...register('managerPassword')}
        />
      </fieldset>

      <div className="pt-gutter-sm">
        <SubmitButton
          label="Activate terminal"
          pendingLabel="Activating terminal"
          pending={isSubmitting}
        />
      </div>
    </form>
  );
}
