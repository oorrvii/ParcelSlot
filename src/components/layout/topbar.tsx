import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { ProfileMenu } from "@/components/layout/profile-menu";
import { SectionTitle } from "@/components/layout/section-title";
import { Wordmark } from "@/components/layout/wordmark";
import type { NavItem } from "@/lib/navigation";

type Props = {
  items: NavItem[];
  root: string;
  profileHref: string;
  societyName: string;
  userName: string;
  roleLabel: string;
  notificationsHref: string | null;
  unreadCount: number;
};

export function Topbar({ items, root, profileHref, societyName, userName, roleLabel, notificationsHref, unreadCount }: Props) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-line bg-surface px-4 shadow-[0_1px_0_rgba(15,23,42,0.03),0_8px_24px_-18px_rgba(15,23,42,0.25)] sm:px-6 lg:px-8">
      <div className="lg:hidden">
        <Wordmark href={root} />
      </div>
      <div className="hidden min-w-0 lg:block">
        <SectionTitle items={items} root={root} profileHref={profileHref} societyName={societyName} />
      </div>
      <div className="flex items-center gap-2">
        {notificationsHref ? (
          <Link
            href={notificationsHref}
            aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
            className="relative flex min-h-11 min-w-11 items-center justify-center rounded-md hover:bg-subtle-bg"
          >
            <Icon name="bell" />
            {unreadCount > 0 ? (
              <span className="absolute right-1 top-1 min-w-4 rounded-full bg-clay px-1 text-center text-[10px] font-semibold leading-4 text-on-accent">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : null}
          </Link>
        ) : null}
        <ProfileMenu name={userName} roleLabel={roleLabel} profileHref={profileHref} />
      </div>
    </header>
  );
}
