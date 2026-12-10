import type { Role } from "@prisma/client";
import { homePathForRole } from "@/lib/auth/roles";

export type IconName =
  | "grid" | "box" | "clock" | "bell" | "user" | "plus" | "table" | "alert" | "route"
  | "check" | "calendar" | "users" | "briefcase" | "chart" | "settings" | "more" | "logout";

export type NavItem = { label: string; href: string; icon: IconName };

export const NAV_ITEMS: Record<Role, NavItem[]> = {
  RESIDENT: [
    { label: "Overview", href: "/resident", icon: "grid" },
    { label: "My parcels", href: "/resident/parcels", icon: "box" },
    { label: "Delivery history", href: "/resident/history", icon: "clock" },
    { label: "Notifications", href: "/resident/notifications", icon: "bell" },
    { label: "Profile", href: "/resident/profile", icon: "user" },
  ],
  RECEIVING_STAFF: [
    { label: "Intake", href: "/receiving", icon: "plus" },
    { label: "Parcel desk", href: "/receiving/desk", icon: "table" },
    { label: "Exceptions", href: "/receiving/exceptions", icon: "alert" },
    { label: "Profile", href: "/receiving/profile", icon: "user" },
  ],
  RUNNER: [
    { label: "My route", href: "/runner", icon: "route" },
    { label: "Completed", href: "/runner/completed", icon: "check" },
    { label: "Profile", href: "/runner/profile", icon: "user" },
  ],
  SOCIETY_ADMIN: [
    { label: "Overview", href: "/admin", icon: "grid" },
    { label: "Parcels", href: "/admin/parcels", icon: "box" },
    { label: "Schedule", href: "/admin/schedule", icon: "calendar" },
    { label: "Residents & flats", href: "/admin/residents", icon: "users" },
    { label: "Team", href: "/admin/team", icon: "briefcase" },
    { label: "Reports", href: "/admin/reports", icon: "chart" },
    { label: "Settings", href: "/admin/settings", icon: "settings" },
  ],
};

export function profileHrefForRole(role: Role): string {
  return `${homePathForRole(role)}/profile`;
}

/** The root item (e.g. /resident) matches exactly; others match themselves and their sub-paths. */
export function isActive(pathname: string, href: string, root: string): boolean {
  if (href === root) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function sectionTitle(pathname: string, items: NavItem[], root: string, profileHref: string): string {
  if (pathname === profileHref) return "Profile";
  const matches = items
    .filter((i) => isActive(pathname, i.href, root))
    .sort((a, b) => b.href.length - a.href.length);
  return matches[0]?.label ?? "ParcelSlot";
}
