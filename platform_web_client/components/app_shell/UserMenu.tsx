"use client";

import Link from "next/link";
import { MdOutlineLogout, MdUnfoldMore } from "react-icons/md";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SIGN_OUT_PATH } from "@/lib/auth/constants";

type UserMenuProps = {
  displayName: string;
  email: string;
  roleLabel: string;
};

function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase());
  return letters.join("") || "FP";
}

export function UserMenu({ displayName, email, roleLabel }: UserMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex w-full cursor-pointer items-center justify-between gap-gutter-sm rounded p-1.5 text-left transition-colors duration-state-change outline-none hover:bg-dark-surface-container focus-visible:outline-2 focus-visible:outline-fortis-sage"
      >
        <span className="flex min-w-0 items-center gap-gutter-sm">
          <span
            aria-hidden="true"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-dark-secondary-container font-label text-label-md text-dark-on-secondary-container"
          >
            {initials(displayName)}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-label text-label-md text-fortis-offwhite">{displayName}</span>
            <span className="truncate font-body text-body-sm text-dark-on-surface-variant">{roleLabel}</span>
          </span>
        </span>
        <MdUnfoldMore aria-hidden="true" className="size-[18px] shrink-0 text-dark-on-surface-variant" />
        <span className="sr-only">Open account menu</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="truncate font-body text-body-sm text-light-on-surface-variant">
            {email || displayName}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          render={<Link href={SIGN_OUT_PATH} prefetch={false} />}
        >
          <MdOutlineLogout aria-hidden="true" className="size-[18px]" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
