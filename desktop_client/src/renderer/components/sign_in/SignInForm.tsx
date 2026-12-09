import type { FormEventHandler } from 'react';
import { Controller, type UseFormReturn } from 'react-hook-form';
import { MdLockOutline, MdOutlineMail } from 'react-icons/md';
import { SubmitButton } from '@/components/shared/SubmitButton';
import { TextField } from '@/components/shared/TextField';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import type { SignInFormInput, SignInFormValues } from '@/types/sign_in/form';

type SignInFormProps = {
  form: UseFormReturn<SignInFormInput, unknown, SignInFormValues>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onForgotPassword: () => void;
};

/** Operator email, password and "Remember me", per designs/sign_in.html. */
export function SignInForm({
  form,
  onSubmit,
  onForgotPassword,
}: SignInFormProps) {
  const {
    register,
    control,
    formState: { errors, isSubmitting },
  } = form;

  return (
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
        errorMessage={errors.email?.message}
        {...register('email')}
      />
      <TextField
        label="Password"
        icon={MdLockOutline}
        revealable
        autoComplete="current-password"
        placeholder="Enter your password"
        invalid={Boolean(errors.password)}
        errorMessage={errors.password?.message}
        {...register('password')}
      />

      <div className="flex items-center justify-between gap-gutter-sm pt-0.5">
        <Controller
          control={control}
          name="remember"
          render={({ field }) => (
            <label className="inline-flex cursor-pointer items-center gap-gutter-sm select-none">
              <Checkbox
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked)}
                onBlur={field.onBlur}
                inputRef={field.ref}
              />
              <span className="font-body text-body-sm text-light-on-surface">
                Remember me for 7 days
              </span>
            </label>
          )}
        />
        <Button
          type="button"
          variant="link"
          size="link"
          onClick={onForgotPassword}
        >
          Forgot password?
        </Button>
      </div>

      <div className="pt-gutter-sm">
        <SubmitButton
          label="Sign in"
          pendingLabel="Signing in"
          pending={isSubmitting}
        />
      </div>
    </form>
  );
}
