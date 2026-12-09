import { AppShell } from '@/components/shared/AppShell';
import { FormCard } from '@/components/shared/FormCard';
import { SignedInSummary } from '@/components/home/SignedInSummary';
import { TerminalChip } from '@/components/shared/TerminalChip';
import { usePermissionSync } from '@/hooks/usePermissionSync';
import { useSignOut } from '@/hooks/useSignOut';
import type { SessionInfo } from '@shared/ipc';

type HomePageProps = {
  session: SessionInfo;
  onSignedOut: () => void;
};

/** Signed-in placeholder until the billing and inventory screens exist. */
export function HomePage({ session, onSignedOut }: HomePageProps) {
  const { signOut, pending } = useSignOut(onSignedOut);
  usePermissionSync(onSignedOut);

  return (
    <AppShell showSetupHelp={false}>
      <FormCard
        eyebrow={<TerminalChip terminal={session.terminal} />}
        title={`Welcome, ${session.user.name.split(' ')[0] || session.user.name}`}
        description="You are signed in to this terminal."
      >
        <SignedInSummary
          session={session}
          signingOut={pending}
          onSignOut={() => void signOut()}
        />
      </FormCard>
    </AppShell>
  );
}
