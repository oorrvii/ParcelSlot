"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { isActive, type NavItem } from "@/lib/navigation";

const MAX_VISIBLE = 5;

export function MobileNav({ items, root }: { items: NavItem[]; root: string }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => setMoreOpen(false), [pathname]);

  const needsMore = items.length > MAX_VISIBLE;
  const visible = needsMore ? items.slice(0, MAX_VISIBLE - 1) : items;
  const overflow = needsMore ? items.slice(MAX_VISIBLE - 1) : [];
  const overflowActive = overflow.some((i) => isActive(pathname, i.href, root));

  const tabClass = (active: boolean) =>
    `flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] ${active ? "font-semibold text-forest" : "text-muted"}`;

  return (
    <div className="lg:hidden">
      {moreOpen ? (
        <div className="fixed inset-x-0 bottom-16 z-30 border-t border-line bg-surface p-2 shadow-md">
          <ul>
            {overflow.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(pathname, item.href, root) ? "page" : undefined}
                  className="flex min-h-11 items-center gap-3 rounded-md px-3 text-sm hover:bg-subtle-bg"
                >
                  <Icon name={item.icon} /> {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
        {visible.map((item) => {
          const active = isActive(pathname, item.href, root);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={tabClass(active)}>
              <Icon name={item.icon} />
              <span className="max-w-full truncate px-1">{item.label}</span>
            </Link>
          );
        })}
        {needsMore ? (
          <button type="button" onClick={() => setMoreOpen((o) => !o)} aria-expanded={moreOpen} className={tabClass(overflowActive || moreOpen)}>
            <Icon name="more" />
            <span>More</span>
          </button>
        ) : null}
      </nav>
    </div>
  );
}
