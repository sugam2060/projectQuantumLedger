import Link from "next/link";
import { MdOutlineCheckCircle } from "react-icons/md";
import { buttonVariants } from "@/components/ui/button";
import { SIGN_IN_PATH } from "@/lib/auth/constants";

export function RequestSubmitted({ message, email }: { message: string; email: string }) {
  return (
    <article
      role="status"
      className="flex flex-col gap-gutter-lg rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl"
    >
      <MdOutlineCheckCircle aria-hidden="true" className="size-10 text-light-success" />
      <div className="flex flex-col gap-gutter-xs">
        <h2 className="font-headline text-headline-md text-balance text-light-primary">
          Application received
        </h2>
        <p className="font-body text-body-md text-pretty text-light-on-surface-variant">{message}</p>
        <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
          We will write to <span className="font-label text-light-on-surface">{email}</span> once the
          documents are verified. That email contains the code you need to register as the owner.
        </p>
      </div>
      <Link href={SIGN_IN_PATH} className={buttonVariants({ variant: "outline" })}>
        Back to sign in
      </Link>
    </article>
  );
}
