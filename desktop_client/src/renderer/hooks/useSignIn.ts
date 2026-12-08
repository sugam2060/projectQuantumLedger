import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { signIn } from '@/api/authentication';
import { toApiError } from '@/api/client';
import type { SessionInfo } from '@shared/ipc';
import type { StatusBannerState } from '@/types/shared/status-banner';
import {
  signInFormSchema,
  type SignInFormInput,
  type SignInFormValues,
} from '@/types/sign_in/form';

/** Form state and submission for the terminal sign-in card. */
export function useSignIn(
  onSignedIn: (session: SessionInfo) => void,
  onNotActivated: () => void,
) {
  const [banner, setBanner] = useState<StatusBannerState | null>(null);

  const form = useForm<SignInFormInput, unknown, SignInFormValues>({
    resolver: zodResolver(signInFormSchema),
    defaultValues: { email: '', password: '', remember: false },
  });

  const onInvalid = () => {
    setBanner({
      kind: 'error',
      title: 'Missing credentials',
      message: 'Enter both your email and password to sign in.',
    });
  };

  const onValid = async (values: SignInFormValues) => {
    setBanner(null);
    try {
      const session = await signIn(values);
      onSignedIn(session);
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === 'not_activated') {
        onNotActivated();
        return;
      }
      form.resetField('password');
      if (apiError.code === 'unauthorized') {
        form.setError('email', { type: 'server' });
        form.setError('password', { type: 'server' });
      }
      setBanner({
        kind: 'error',
        title:
          apiError.code === 'unauthorized'
            ? 'Sign-in failed'
            : apiError.code === 'network'
              ? 'Fortis server unreachable'
              : 'Could not sign in',
        message: apiError.message,
      });
    }
  };

  return {
    form,
    banner,
    submit: form.handleSubmit(onValid, onInvalid),
  };
}
