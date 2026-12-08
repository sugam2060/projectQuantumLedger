import Link from "next/link";
import type { InvitationPreview } from "@/types/shared/api";
import { SIGN_IN_PATH } from "@/lib/auth/constants";
import { AcceptInvitationForm } from "./AcceptInvitationForm";

const expiryFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export function AcceptInvitationCard({ token, preview }: { token: string; preview: InvitationPreview }) {
  return (
    <article className="flex w-full max-w-[480px] flex-col gap-gutter-lg rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl">
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-balance text-light-primary">
          Join {preview.businessName}
        </h1>
        <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
          You were invited as <strong className="font-label text-light-on-surface">{preview.roleName}</strong>
          {preview.branchName ? (
            <>
              {" "}at <strong className="font-label text-light-on-surface">{preview.branchName}</strong>
            </>
          ) : null}
          .
        </p>
      </header>

      <dl className="grid grid-cols-[auto_1fr] gap-x-gutter-md gap-y-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-md">
        <dt className="font-body text-body-sm text-light-on-surface-variant">Invited email</dt>
        <dd className="font-mono text-mono-md break-all text-light-on-surface">{preview.email}</dd>
        <dt className="font-body text-body-sm text-light-on-surface-variant">Expires</dt>
        <dd className="font-body text-body-sm text-light-on-surface">{expiryFormat.format(new Date(preview.expiresAt))} UTC</dd>
      </dl>

      <AcceptInvitationForm token={token} accountExists={preview.accountExists} />

      <footer className="border-t border-light-outline-variant pt-gutter-md">
        <Link href={SIGN_IN_PATH} className="rounded-sm font-label text-label-md text-light-secondary hover:text-light-primary hover:underline">
          Back to sign in
        </Link>
      </footer>
    </article>
  );
}
