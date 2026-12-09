import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SIGN_IN_PATH } from "@/lib/auth/constants";
import { INVITATION_TOKEN_PATTERN } from "@/types/accept_invitation/schemas";
import { AcceptInvitationForm } from "./AcceptInvitationForm";

const CARD =
  "flex w-full max-w-[440px] flex-col gap-gutter-lg rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl";

/** Shows the form for a well-formed token, or a dead-end explanation. The backend validates the token itself. */
export function AcceptInvitationCard({ token }: { token: string | undefined }) {
  if (!token || !INVITATION_TOKEN_PATTERN.test(token)) {
    return (
      <article className={CARD}>
        <header className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-balance text-light-primary">Invitation link not valid</h1>
          <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
            The link is incomplete or was changed. Open it again from the invitation email, or ask a platform admin
            to send a new one.
          </p>
        </header>
        <Button render={<Link href={SIGN_IN_PATH} />} variant="outline" size="lg" className="w-full">
          Go to sign in
        </Button>
      </article>
    );
  }

  return (
    <article className={CARD}>
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-balance text-light-primary">Join the Fortis platform team</h1>
        <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
          Set a password for your staff account. You will sign in with your invited email.
        </p>
      </header>
      <AcceptInvitationForm token={token} />
    </article>
  );
}
