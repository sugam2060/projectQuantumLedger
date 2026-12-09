import { MdOutlineVerifiedUser } from "react-icons/md";
import { SignInForm } from "./SignInForm";

export function SignInCard() {
  return (
    <article className="flex w-full max-w-[440px] flex-col gap-gutter-lg rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl">
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-balance text-light-primary">
          Platform sign in
        </h1>
        <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
          Sign in with your maintainer credentials to access the platform console.
        </p>
      </header>

      <SignInForm />

      <footer className="flex items-center justify-between gap-gutter-sm border-t border-light-outline-variant pt-gutter-md">
        <span className="inline-flex items-center gap-1.5 text-light-on-surface-variant">
          <MdOutlineVerifiedUser aria-hidden="true" className="size-4 shrink-0 text-light-secondary" />
          <span className="font-body text-body-sm">Invite-only maintainer access</span>
        </span>
        <span className="font-mono text-mono-sm text-light-on-surface-variant">Internal</span>
      </footer>
    </article>
  );
}
