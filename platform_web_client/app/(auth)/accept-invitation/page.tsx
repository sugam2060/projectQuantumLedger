import type { Metadata } from "next";
import { Suspense } from "react";
import { AcceptInvitationCard } from "@/components/accept_invitation/AcceptInvitationCard";
import { AuthShell } from "@/components/shared/AuthShell";
import { FortisLoader } from "@/components/shared/FortisLoader";

export const metadata: Metadata = {
  title: "Accept invitation — Fortis",
  // The invitation token is in the URL: keep it out of Referer headers and search indexes.
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function AcceptInvitationPage({ searchParams }: PageProps<"/accept-invitation">) {
  return (
    <AuthShell>
      <Suspense fallback={<FortisLoader label="Checking your invitation" />}>
        <Card searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function Card({ searchParams }: Pick<PageProps<"/accept-invitation">, "searchParams">) {
  const { token } = await searchParams;
  return <AcceptInvitationCard token={(Array.isArray(token) ? token[0] : token)?.trim()} />;
}
