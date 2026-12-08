import type { z } from 'zod';
import { passwordResetInputSchema, signInInputSchema } from '@shared/ipc';

export const signInFormSchema = signInInputSchema;
export type SignInFormInput = z.input<typeof signInFormSchema>;
export type SignInFormValues = z.output<typeof signInFormSchema>;

export const passwordResetFormSchema = passwordResetInputSchema;
export type PasswordResetFormInput = z.input<typeof passwordResetFormSchema>;
export type PasswordResetFormValues = z.output<typeof passwordResetFormSchema>;
