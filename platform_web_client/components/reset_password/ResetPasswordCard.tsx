import { ResetPasswordForm } from "./ResetPasswordForm";

export function ResetPasswordCard({ token }: { token: string }) {
  return (
    <article className="flex w-full max-w-[440px] flex-col gap-gutter-lg rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl">
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-balance text-light-primary">
          Reset your password
        </h1>
        <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
          Choose a new password for your maintainer account. This signs you out on every device.
        </p>
      </header>

      <ResetPasswordForm token={token} />
    </article>
  );
}
