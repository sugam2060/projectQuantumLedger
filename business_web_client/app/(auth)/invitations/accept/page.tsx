import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ApiError } from "@/api/errors";
import { previewInvitation } from "@/api/auth";
import { AcceptInvitationCard } from "@/components/accept_invitation/AcceptInvitationCard";
import { AuthShell } from "@/components/shared/AuthShell";
import { FortisLoader } from "@/components/shared/FortisLoader";
import { SIGN_IN_PATH } from "@/lib/auth/constants";
import { invitationTokenSchema } from "@/types/accept_invitation/schemas";

export const metadata: Metadata = {
  title: "Accept invitation",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

type AcceptInvitationPageProps = {
  searchParams: Promise<{ token?: string | string[] }>;
};

export default function AcceptInvitationPage({ searchParams }: AcceptInvitationPageProps) {
  return (
    <AuthShell>
      <Suspense fallback={<FortisLoader label="Checking your invitation" />}>
        <AcceptInvitationGate searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

function InvalidInvitation({ detail }: { detail: string }) {
  return (
    <article className="flex w-full max-w-[440px] flex-col gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl">
      <h1 className="font-headline text-headline-md text-balance text-light-primary">
        This invitation cannot be used
      </h1>
      <p className="font-body text-body-md text-pretty text-light-on-surface-variant">{detail}</p>
      <Link href={SIGN_IN_PATH} className="font-label text-label-md text-light-secondary hover:underline">
        Go to sign in
      </Link>
    </article>
  );
}

async function AcceptInvitationGate({ searchParams }: AcceptInvitationPageProps) {
  const { token: raw } = await searchParams;
  const parsed = invitationTokenSchema.safeParse((Array.isArray(raw) ? raw[0] : raw)?.trim());
  if (!parsed.success) {
    return <InvalidInvitation detail="The link is incomplete. Open the link from your invitation email again." />;
  }

  let preview;
  try {
    preview = await previewInvitation(parsed.data);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) {
      return <InvalidInvitation detail="It may have expired, been revoked, or already been accepted. Ask the person who invited you to send a new one." />;
    }
    throw error;
  }
  return <AcceptInvitationCard token={parsed.data} preview={preview} />;
}
