import Link from "next/link";
import { MdOutlineArrowForward } from "react-icons/md";
import { SignInForm } from "./SignInForm";

export function SignInCard() {
  return (
    <article className="flex w-full max-w-[440px] flex-col gap-gutter-lg rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl">
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-balance text-light-primary">Sign in</h1>
        <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
          Sign in to manage branches, staff, sales reports, and inventory.
        </p>
      </header>

      <SignInForm />

      <footer className="flex flex-col gap-gutter-sm border-t border-light-outline-variant pt-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
        <span className="font-body text-body-sm text-light-on-surface-variant">New organization?</span>
        <Link
          href="/request-business"
          className="inline-flex items-center gap-1 rounded-sm font-label text-label-md text-light-secondary hover:text-light-primary hover:underline"
        >
          <span>Request business creation</span>
          <MdOutlineArrowForward aria-hidden="true" className="size-4" />
        </Link>
        </div>
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="font-body text-body-sm text-light-on-surface-variant">Have a redeem code?</span>
          <Link
            href="/register-owner"
            className="inline-flex items-center gap-1 rounded-sm font-label text-label-md text-light-secondary hover:text-light-primary hover:underline"
          >
            <span>Register as owner</span>
            <MdOutlineArrowForward aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </footer>
    </article>
  );
}
