import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/shared/AuthShell";
import { FortisLoader } from "@/components/shared/FortisLoader";
import { ResetPasswordCard } from "@/components/reset_password/ResetPasswordCard";
import { SIGN_IN_PATH } from "@/lib/auth/constants";

export const metadata: Metadata = {
  title: "Reset password — Fortis",
  // The reset token is in the URL: keep it out of Referer headers and search indexes.
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

type ResetPasswordPageProps = {
  searchParams: Promise<{ token?: string | string[] }>;
};

export default function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  return (
    <AuthShell>
      <Suspense fallback={<FortisLoader label="Checking your reset link" />}>
        <ResetPasswordGate searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

// No token means there is nothing to reset: go to sign-in. (proxy.ts redirects first; this is
// the fallback if the proxy is skipped.) The backend decides whether a token is valid.
async function ResetPasswordGate({ searchParams }: ResetPasswordPageProps) {
  const { token } = await searchParams;
  const value = (Array.isArray(token) ? token[0] : token)?.trim();
  if (!value) redirect(SIGN_IN_PATH);

  return <ResetPasswordCard token={value} />;
}
