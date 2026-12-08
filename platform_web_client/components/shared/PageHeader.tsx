import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  subtitle?: string;
  /** Right-aligned controls (status chip, primary action). */
  actions?: ReactNode;
};

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <header className="sticky top-0 z-20 flex flex-col justify-between gap-gutter-md border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-md sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-col gap-0.5">
        <h1 className="font-headline text-headline-md text-balance text-light-primary">{title}</h1>
        {subtitle ? (
          <p className="max-w-[70ch] font-body text-body-sm text-pretty text-light-on-surface-variant">
            {subtitle}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-gutter-sm">{actions}</div> : null}
    </header>
  );
}
