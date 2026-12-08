import type { z } from 'zod';
import { activateTerminalInputSchema } from '@shared/ipc';

/** The activation form validates with the same schema the main process enforces. */
export const activationFormSchema = activateTerminalInputSchema;

export type ActivationFormInput = z.input<typeof activationFormSchema>;
export type ActivationFormValues = z.output<typeof activationFormSchema>;
