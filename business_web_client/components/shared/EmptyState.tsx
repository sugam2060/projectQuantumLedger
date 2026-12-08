import type { ReactNode } from "react";
import type { IconType } from "react-icons";

type EmptyStateProps = {
  icon: IconType;
  title: string;
  description: string;
  action?: ReactNode;
};

/** Empty and restricted screens say what is missing and what to do next. */
export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-start gap-gutter-md rounded-lg border border-dashed border-light-outline bg-light-surface-container-lowest p-gutter-xl">
      <span className="flex size-10 items-center justify-center rounded bg-light-secondary-container text-light-on-secondary-container">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <div className="flex max-w-[60ch] flex-col gap-1">
        <h2 className="font-title text-title-md text-light-primary">{title}</h2>
        <p className="font-body text-body-md text-pretty text-light-on-surface-variant">{description}</p>
      </div>
      {action}
    </div>
  );
}
