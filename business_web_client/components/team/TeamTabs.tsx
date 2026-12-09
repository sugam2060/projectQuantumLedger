"use client";

import { TabLinks, type TabItem } from "@/components/shared/TabLinks";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermissions } from "@/hooks/usePermissions";
import { Permission } from "@/lib/permissions";

export function TeamTabs() {
  const { ready, can } = usePermissions();
  if (!ready) return <Skeleton aria-hidden="true" className="h-11 w-72" />;
  const items: TabItem[] = [];
  if (can(Permission.MEMBER_READ)) {
    items.push({ href: "/team", label: "Members" }, { href: "/team/invitations", label: "Invitations" });
  }
  if (can(Permission.ROLE_READ)) items.push({ href: "/team/roles", label: "Roles" });
  return <TabLinks items={items} label="Team sections" />;
}
