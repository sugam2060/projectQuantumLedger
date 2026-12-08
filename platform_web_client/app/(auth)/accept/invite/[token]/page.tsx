import type { Metadata } from "next";
import { Suspense } from "react";
import { AcceptInvitationCard } from "@/components/accept_invitation/AcceptInvitationCard";
import { AuthShell } from "@/components/shared/AuthShell";
import { FortisLoader } from "@/components/shared/FortisLoader";

export const metadata: Metadata = {
  title: "Accept invitation — Fortis",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

// The backend emails invitation links as <FRONTEND_BASE_URL>/accept/invite/<token>; this route
// serves that shape next to the /accept-invitation?token= page.
export default function AcceptInviteLinkPage({ params }: PageProps<"/accept/invite/[token]">) {
  return (
    <AuthShell>
      <Suspense fallback={<FortisLoader label="Checking your invitation" />}>
        <Card params={params} />
      </Suspense>
    </AuthShell>
  );
}

async function Card({ params }: Pick<PageProps<"/accept/invite/[token]">, "params">) {
  const { token } = await params;
  return <AcceptInvitationCard token={token} />;
}
