import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { requestPasswordReset } from '@/api/authentication';
import { toApiError } from '@/api/client';
import {
  passwordResetFormSchema,
  type PasswordResetFormInput,
  type PasswordResetFormValues,
} from '@/types/sign_in/form';

type Callbacks = {
  onSent: (message: string) => void;
};

/** Open state and form for the "Reset password" dialog on the sign-in card. */
export function usePasswordReset({ onSent }: Callbacks) {
  const [open, setOpen] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  const form = useForm<
    PasswordResetFormInput,
    unknown,
    PasswordResetFormValues
  >({
    resolver: zodResolver(passwordResetFormSchema),
    defaultValues: { email: '' },
  });

  /** Opens the dialog, pre-filled with the email typed on the sign-in form. */
  const openWith = (email: string) => {
    form.reset({ email: email.trim() });
    setRequestError(null);
    setOpen(true);
  };

  const submit = form.handleSubmit(async (values) => {
    setRequestError(null);
    try {
      const result = await requestPasswordReset(values);
      setOpen(false);
      onSent(result.message);
    } catch (error) {
      setRequestError(toApiError(error).message);
    }
  });

  return { open, setOpen, openWith, form, submit, requestError };
}
