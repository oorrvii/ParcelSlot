import type { ReactNode } from "react";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import type { PlatformContext } from "@/lib/auth/types";
import type { NavItem } from "@/lib/navigation";

export function PlatformShell({ ctx, children }: { ctx: PlatformContext; children: ReactNode }) {
  const items: NavItem[] = [
    { label: "Societies", href: "/platform", icon: "grid" },
    { label: "New society", href: "/platform/societies/new", icon: "plus" },
    ...(ctx.hasMembership ? [{ label: "My society", href: "/home", icon: "route" as const }] : []),
    { label: "Profile", href: "/platform/profile", icon: "user" as const },
  ];
  const root = "/platform";

  return (
    <div className="min-h-screen lg:pl-60">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-sm">
        Skip to content
      </a>
      <Sidebar items={items} root={root} societyName="ParcelSlot platform" userName={ctx.name} roleLabel="Platform owner" />
      <Topbar
        items={items}
        root={root}
        profileHref="/platform/profile"
        societyName="ParcelSlot platform"
        userName={ctx.name}
        roleLabel="Platform owner"
        notificationsHref={null}
        unreadCount={0}
      />
      <main id="main" className="mx-auto max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-10">
        {children}
      </main>
      <MobileNav items={items} root={root} />
    </div>
  );
}
