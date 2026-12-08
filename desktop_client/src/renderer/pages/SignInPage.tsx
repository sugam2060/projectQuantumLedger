import { AppShell } from '@/components/shared/AppShell';
import { showSuccessToast } from '@/components/shared/AppToast';
import { FormCard } from '@/components/shared/FormCard';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { ForgotPasswordDialog } from '@/components/sign_in/ForgotPasswordDialog';
import { SignInForm } from '@/components/sign_in/SignInForm';
import { TerminalChip } from '@/components/shared/TerminalChip';
import { usePasswordReset } from '@/hooks/usePasswordReset';
import { useSignIn } from '@/hooks/useSignIn';
import type { SessionInfo, TerminalInfo } from '@shared/ipc';

type SignInPageProps = {
  terminal: TerminalInfo;
  onSignedIn: (session: SessionInfo) => void;
  /** Main refused sign-in because the terminal identity is incomplete. */
  onNotActivated: () => void;
};

/** designs/sign_in.html */
export function SignInPage({
  terminal,
  onSignedIn,
  onNotActivated,
}: SignInPageProps) {
  const signIn = useSignIn(onSignedIn, onNotActivated);
  const reset = usePasswordReset({
    onSent: (message) => showSuccessToast('Reset link requested', message),
  });

  return (
    <AppShell>
      <FormCard
        eyebrow={<TerminalChip terminal={terminal} />}
        title="Sign in"
        description="Enter your operator credentials to open this terminal."
      >
        <StatusBanner banner={signIn.banner} />
        <SignInForm
          form={signIn.form}
          onSubmit={signIn.submit}
          onForgotPassword={() =>
            reset.openWith(signIn.form.getValues('email'))
          }
        />
      </FormCard>
      <ForgotPasswordDialog
        open={reset.open}
        onOpenChange={reset.setOpen}
        form={reset.form}
        onSubmit={reset.submit}
        requestError={reset.requestError}
      />
    </AppShell>
  );
}
