import type { Metadata } from "next";
import { SignOutForm } from "@/components/auth/SignOutForm";

export const metadata: Metadata = {
  title: "Sign out — Fortis",
};

// Lives under /auth because the refresh cookie is scoped to that path: a Server Action only
// receives it when it is posted from a page below /auth. This GET changes nothing; signing
// out requires pressing the button, so a link or prefetch cannot log anyone out.
export default function SignOutPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-light-surface px-gutter-lg py-section">
      <article className="flex w-full max-w-[440px] flex-col gap-gutter-lg rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl">
        <header className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-balance text-light-primary">
            Sign out
          </h1>
          <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
            End your session on this device. You will need to sign in again to use the platform
            console.
          </p>
        </header>
        <SignOutForm />
      </article>
    </main>
  );
}
