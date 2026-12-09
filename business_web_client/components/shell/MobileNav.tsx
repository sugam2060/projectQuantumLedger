"use client";

import { useState } from "react";
import { MdMenu } from "react-icons/md";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { NavItem } from "@/lib/nav";
import { NavLinks } from "./NavLinks";
import { UserMenu } from "./UserMenu";
import { ShellBrand } from "./ShellBrand";

type MobileNavProps = {
  items: NavItem[];
  businessName: string;
  user: { name: string; email: string; roleLabel: string };
};

/** Below `lg` the sidebar becomes a sheet opened from the top bar. */
export function MobileNav({ items, businessName, user }: MobileNavProps) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="ghost" size="icon" aria-label="Open navigation" />}>
        <MdMenu aria-hidden="true" className="size-5" />
      </SheetTrigger>
      <SheetContent
        side="left"
        className="w-72 gap-gutter-lg border-dark-outline-variant bg-dark-primary-container p-gutter-md text-dark-on-primary-container"
      >
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <ShellBrand businessName={businessName} />
        <div className="flex-1">
          <NavLinks items={items} onNavigate={() => setOpen(false)} />
        </div>
        <div className="border-t border-dark-outline-variant pt-gutter-md">
          <UserMenu {...user} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
