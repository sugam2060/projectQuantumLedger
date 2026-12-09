import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SessionRefresher } from "@/components/auth/SessionRefresher";
import { FortisLoader } from "@/components/shared/FortisLoader";
import { SIGN_IN_PATH } from "@/lib/auth/constants";
import { safeNext, signInUrl } from "@/lib/auth/redirect";
import { hasValidAccessToken, readRefreshToken } from "@/lib/auth/session";

type RefreshPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

// A plain GET with no side effects (safe to prefetch): the actual rotation runs from
// <SessionRefresher /> in the browser, through a Server Action.
export default function RefreshPage({ searchParams }: RefreshPageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-light-surface">
      <Suspense fallback={<FortisLoader label="Restoring your session" />}>
        <RefreshGate searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function RefreshGate({ searchParams }: RefreshPageProps) {
  const { next } = await searchParams;
  const target = safeNext(Array.isArray(next) ? next[0] : next);

  // Another tab may already have refreshed the session.
  if (await hasValidAccessToken()) redirect(target);
  if (!(await readRefreshToken())) redirect(signInUrl(target));

  return (
    <>
      <FortisLoader label="Restoring your session" />
      <SessionRefresher next={target} />
      <noscript>
        <a
          href={SIGN_IN_PATH}
          className="font-body text-body-md text-light-secondary underline"
        >
          Continue to sign in
        </a>
      </noscript>
    </>
  );
}
