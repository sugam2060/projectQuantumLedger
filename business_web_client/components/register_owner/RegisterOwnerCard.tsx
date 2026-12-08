import Link from "next/link";
import { SIGN_IN_PATH } from "@/lib/auth/constants";
import { RegisterOwnerForm } from "./RegisterOwnerForm";

type Prefill = React.ComponentProps<typeof RegisterOwnerForm>["prefill"];

export function RegisterOwnerCard({ prefill }: { prefill: Prefill }) {
  return (
    <article className="flex w-full max-w-[520px] flex-col gap-gutter-lg rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl">
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-balance text-light-primary">
          Register as business owner
        </h1>
        <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
          Fortis verified your business. Enter the details from your registration email to create
          your owner account and activate the business.
        </p>
      </header>

      <RegisterOwnerForm prefill={prefill} />

      <footer className="flex items-center justify-between gap-gutter-sm border-t border-light-outline-variant pt-gutter-md">
        <span className="font-body text-body-sm text-light-on-surface-variant">Already registered?</span>
        <Link href={SIGN_IN_PATH} className="rounded-sm font-label text-label-md text-light-secondary hover:text-light-primary hover:underline">
          Sign in
        </Link>
      </footer>
    </article>
  );
}
