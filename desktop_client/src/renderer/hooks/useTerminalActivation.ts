import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toApiError } from '@/api/client';
import { activateTerminal } from '@/api/terminals';
import type { StatusBannerState } from '@/types/shared/status-banner';
import type { TerminalInfo } from '@shared/ipc';
import {
  activationFormSchema,
  type ActivationFormInput,
  type ActivationFormValues,
} from '@/types/terminal_activation/form';
import { statusChip } from '@/lib/status-chip';

/** Fields that identify the terminal; marked invalid together on a 404. */
const IDENTITY_FIELDS = ['terminalCode', 'businessId', 'branchId'] as const;
const MANAGER_FIELDS = ['managerEmail', 'managerPassword'] as const;

/** Form state, submission and result banner for the terminal activation card. */
export function useTerminalActivation() {
  const [banner, setBanner] = useState<StatusBannerState | null>(null);
  const [activated, setActivated] = useState<TerminalInfo | null>(null);

  const form = useForm<ActivationFormInput, unknown, ActivationFormValues>({
    resolver: zodResolver(activationFormSchema),
    defaultValues: {
      terminalCode: '',
      businessId: '',
      branchId: '',
      managerEmail: '',
      managerPassword: '',
    },
  });

  const onInvalid = () => {
    setBanner({
      kind: 'error',
      code: 'Required',
      title: 'Complete all registration fields',
      message:
        'Enter the terminal activation code, Business ID, Branch ID, and the authorizing manager sign-in before sending.',
    });
  };

  const onValid = async (values: ActivationFormValues) => {
    setBanner(null);
    try {
      const terminal = await activateTerminal(values);
      form.resetField('managerPassword');
      setActivated(terminal);
      setBanner({
        kind: 'success',
        code: '200 Active',
        title: 'Terminal activated and audited',
        message: `Register "${terminal.name}" is linked to this branch. Subsequent launches open directly to sign-in.`,
      });
    } catch (error) {
      const apiError = toApiError(error);
      const markInvalid = (fields: readonly (keyof ActivationFormInput)[]) => {
        for (const field of fields) {
          form.setError(field, { type: 'server' });
        }
      };
      if (apiError.code === 'not_found') markInvalid(IDENTITY_FIELDS);
      if (apiError.code === 'conflict') markInvalid(['terminalCode']);
      if (apiError.code === 'unauthorized') markInvalid(MANAGER_FIELDS);

      const title: Partial<Record<typeof apiError.code, string>> = {
        not_found: 'Unknown business, branch, or activation code',
        conflict: 'Terminal cannot be activated',
        unauthorized: 'Authorization failed',
        forbidden: 'Not allowed at this branch',
        network: 'Fortis server unreachable',
        rate_limited: 'Too many attempts',
      };
      setBanner({
        kind: 'error',
        code: statusChip(apiError.status),
        title: title[apiError.code] ?? 'Activation failed',
        message: apiError.message,
      });
    }
  };

  return {
    form,
    banner,
    activated,
    submit: form.handleSubmit(onValid, onInvalid),
  };
}
