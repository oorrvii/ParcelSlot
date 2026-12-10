import type { ReactNode } from "react";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { homePathForRole, ROLE_LABEL } from "@/lib/auth/roles";
import type { AuthContext } from "@/lib/auth/types";
import { db } from "@/lib/db";
import { NAV_ITEMS, profileHrefForRole } from "@/lib/navigation";

export async function AppShell({ ctx, children }: { ctx: AuthContext; children: ReactNode }) {
  const items = NAV_ITEMS[ctx.role];
  const root = homePathForRole(ctx.role);
  const profileHref = profileHrefForRole(ctx.role);
  const roleLabel = ROLE_LABEL[ctx.role];
  const hasNotifications = ctx.role === "RESIDENT";
  const unread = hasNotifications
    ? await db.notification.count({ where: { societyId: ctx.societyId, userId: ctx.userId, readAt: null } })
    : 0;

  return (
    <div className="min-h-screen lg:pl-60">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-sm">
        Skip to content
      </a>
      <Sidebar items={items} root={root} societyName={ctx.societyName} userName={ctx.userName} roleLabel={roleLabel} />
      <Topbar
        items={items}
        root={root}
        profileHref={profileHref}
        societyName={ctx.societyName}
        userName={ctx.userName}
        roleLabel={roleLabel}
        notificationsHref={hasNotifications ? "/resident/notifications" : null}
        unreadCount={unread}
      />
      <main id="main" className="mx-auto max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-10">
        {children}
      </main>
      <MobileNav items={items} root={root} />
    </div>
  );
}
