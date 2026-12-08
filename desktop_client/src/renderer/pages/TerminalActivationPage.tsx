import { AppShell } from '@/components/shared/AppShell';
import { FormCard } from '@/components/shared/FormCard';
import { StatusBanner } from '@/components/shared/StatusBanner';
import { ActivationComplete } from '@/components/terminal_activation/ActivationComplete';
import { ActivationForm } from '@/components/terminal_activation/ActivationForm';
import { useTerminalActivation } from '@/hooks/useTerminalActivation';
import type { TerminalInfo } from '@shared/ipc';

type TerminalActivationPageProps = {
  onContinue: (terminal: TerminalInfo) => void;
};

/** designs/terminal_activation.html */
export function TerminalActivationPage({
  onContinue,
}: TerminalActivationPageProps) {
  const { form, banner, activated, submit } = useTerminalActivation();

  return (
    <AppShell>
      <FormCard
        title="Activate terminal"
        description="Enter your emailed code, business ID, and branch ID."
      >
        <StatusBanner banner={banner} />
        {activated ? (
          <ActivationComplete
            terminal={activated}
            onContinue={() => onContinue(activated)}
          />
        ) : (
          <ActivationForm form={form} onSubmit={submit} />
        )}
      </FormCard>
    </AppShell>
  );
}
