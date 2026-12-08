import type { ReactNode } from 'react';

type FormCardProps = {
  title: string;
  description: string;
  /** Optional element above the title (e.g. the branch chip on sign-in). */
  eyebrow?: ReactNode;
  children: ReactNode;
};

/** Elevated card centred on the blueprint stage (card-elevated in the mockups). */
export function FormCard({
  title,
  description,
  eyebrow,
  children,
}: FormCardProps) {
  return (
    <article className="relative z-10 flex w-full max-w-[460px] flex-col gap-gutter-lg rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl animate-in fade-in-0 slide-in-from-bottom-1 duration-surface-enter ease-surface-enter">
      <header className="flex flex-col gap-gutter-xs">
        {eyebrow ? (
          <div className="mb-1 flex items-center justify-between gap-gutter-sm">
            {eyebrow}
          </div>
        ) : null}
        <h1 className="font-headline text-headline-lg text-balance text-light-primary">
          {title}
        </h1>
        <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
          {description}
        </p>
      </header>
      {children}
    </article>
  );
}
