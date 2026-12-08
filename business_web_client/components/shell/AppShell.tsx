import type { ReactNode } from "react";
import type { NavItem } from "@/lib/nav";
import { MobileNav } from "./MobileNav";
import { NavLinks } from "./NavLinks";
import { ShellBrand } from "./ShellBrand";
import { UserMenu } from "./UserMenu";

type AppShellProps = {
  items: NavItem[];
  businessName: string;
  user: { name: string; email: string; roleLabel: string };
  children: ReactNode;
};

export function AppShell({ items, businessName, user, children }: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col justify-between gap-gutter-lg border-r border-dark-outline-variant bg-dark-primary-container p-gutter-lg text-dark-on-primary-container lg:flex">
        <div className="flex flex-col gap-gutter-lg">
          <ShellBrand businessName={businessName} />
          <NavLinks items={items} />
        </div>
        <div className="border-t border-dark-outline-variant pt-gutter-md">
          <UserMenu {...user} />
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex items-center gap-gutter-sm border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm lg:hidden">
        <MobileNav items={items} businessName={businessName} user={user} />
        <span className="truncate font-title text-title-md text-light-primary">{businessName}</span>
      </header>

      <main id="main" className="flex min-w-0 flex-1 flex-col bg-light-surface">
        {children}
      </main>
    </div>
  );
}
