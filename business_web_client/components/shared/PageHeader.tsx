import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  children?: ReactNode;
};

/** Title block shared by every signed-in page. `children` slot is for tabs under the title. */
export function PageHeader({ title, description, actions, children }: PageHeaderProps) {
  return (
    <header className="border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg pt-gutter-lg">
      <div className="flex flex-col justify-between gap-gutter-md pb-gutter-md sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="font-headline text-headline-md text-balance text-light-primary">{title}</h1>
          {description ? (
            <p className="max-w-[70ch] font-body text-body-sm text-pretty text-light-on-surface-variant">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-gutter-sm">{actions}</div> : null}
      </div>
      {children}
    </header>
  );
}

export function PageBody({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-gutter-lg p-gutter-lg">{children}</div>;
}
