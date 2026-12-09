import type { IconType } from "react-icons";
import {
  MdOutlineAnalytics,
  MdOutlineAssignment,
  MdOutlineCreditCard,
  MdOutlineDomain,
  MdOutlineGroup,
  MdOutlineHome,
  MdOutlineTerminal,
} from "react-icons/md";
import { PlatformPermission, type PlatformPermissionKey } from "@/lib/auth/permissions";

export type NavItem = {
  label: string;
  href: string;
  icon: IconType;
  /** Hidden when the signed-in role lacks it. */
  permission?: PlatformPermissionKey;
  /** Shown disabled with a "Soon" tag; not a link. */
  comingSoon?: boolean;
};

export const NAV_ITEMS: readonly NavItem[] = [
  { label: "Dashboard", href: "/", icon: MdOutlineHome, permission: PlatformPermission.DASHBOARD_READ },
  {
    label: "Businesses",
    href: "/businesses",
    icon: MdOutlineDomain,
    permission: PlatformPermission.BUSINESS_READ,
  },
  {
    label: "Team",
    href: "/team",
    icon: MdOutlineGroup,
    permission: PlatformPermission.PLATFORM_USER_READ,
  },
  {
    label: "Requests",
    href: "/requests",
    icon: MdOutlineAssignment,
    permission: PlatformPermission.REQUEST_READ,
  },
  {
    label: "Pricing",
    href: "/pricing",
    icon: MdOutlineCreditCard,
    permission: PlatformPermission.PRICING_READ,
  },
  { label: "Logs", href: "/logs", icon: MdOutlineTerminal, comingSoon: true },
  { label: "Analytics", href: "/analytics", icon: MdOutlineAnalytics, comingSoon: true },
];
