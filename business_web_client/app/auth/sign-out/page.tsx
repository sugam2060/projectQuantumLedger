import { Suspense } from "react";
import type { Metadata } from "next";
import { SignOutForm } from "@/components/auth/SignOutForm";
import { FortisLoader } from "@/components/shared/FortisLoader";

export const metadata: Metadata = {
  title: "Sign out",
};

type SignOutPageProps = {
  searchParams: Promise<{ reason?: string | string[] }>;
};

// Lives under /auth because the refresh cookie is scoped to that path: a Server Action only
// receives it when it is posted from a page below /auth. This GET changes nothing; signing
// out requires pressing the button, so a link or prefetch cannot log anyone out.
export default function SignOutPage({ searchParams }: SignOutPageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-light-surface px-gutter-lg py-section">
      <article className="flex w-full max-w-[440px] flex-col gap-gutter-lg rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl">
        <Suspense fallback={<FortisLoader label="Loading" />}>
          <SignOutContent searchParams={searchParams} />
        </Suspense>
      </article>
    </main>
  );
}

async function SignOutContent({ searchParams }: SignOutPageProps) {
  const { reason } = await searchParams;
  const expired = (Array.isArray(reason) ? reason[0] : reason) === "expired";

  return (
    <>
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-balance text-light-primary">
          {expired ? "Your session has ended" : "Sign out"}
        </h1>
        <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
          {expired
            ? "Your access changed or the session was ended elsewhere. Sign in again to continue."
            : "End your session on this device. You will need to sign in again to use the business portal."}
        </p>
      </header>
      <SignOutForm label={expired ? "Sign in again" : "Sign out"} />
    </>
  );
}
