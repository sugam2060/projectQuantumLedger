"use client";

import Link from "next/link";
import { MdOutlineLogout, MdOutlineManageAccounts, MdOutlineUnfoldMore } from "react-icons/md";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SIGN_OUT_PATH } from "@/lib/auth/constants";

function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase());
  return letters.join("") || "?";
}

type UserMenuProps = { name: string; email: string; roleLabel: string };

export function UserMenu({ name, email, roleLabel }: UserMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex w-full cursor-pointer items-center justify-between gap-gutter-sm rounded p-1.5 text-left transition-colors duration-state-change outline-none hover:bg-dark-surface-container focus-visible:outline-2 focus-visible:outline-fortis-sage"
        aria-label={`Account menu for ${name}`}
      >
        <span className="flex min-w-0 items-center gap-gutter-sm">
          <Avatar>
            <AvatarFallback>{initials(name)}</AvatarFallback>
          </Avatar>
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-label text-label-md text-fortis-offwhite">{name}</span>
            <span className="truncate font-body text-body-sm text-dark-on-surface-variant">{roleLabel}</span>
          </span>
        </span>
        <MdOutlineUnfoldMore aria-hidden="true" className="size-[18px] shrink-0 text-dark-on-surface-variant" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="min-w-56">
        <div className="px-gutter-sm py-2">
          <p className="truncate font-label text-label-md text-light-on-surface">{name}</p>
          <p className="truncate font-body text-body-sm text-light-on-surface-variant">{email}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/account" />}>
          <MdOutlineManageAccounts aria-hidden="true" />
          Account
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href={SIGN_OUT_PATH} prefetch={false} />} variant="destructive">
          <MdOutlineLogout aria-hidden="true" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
