"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { Wordmark } from "@/components/layout/wordmark";
import { initials } from "@/lib/format";
import { isActive, type NavItem } from "@/lib/navigation";

type Props = { items: NavItem[]; root: string; societyName: string; userName: string; roleLabel: string };

export function Sidebar({ items, root, societyName, userName, roleLabel }: Props) {
  const pathname = usePathname();
  return (
    <aside
      className="on-dark fixed inset-y-0 left-0 z-30 hidden w-60 flex-col text-white lg:flex"
      style={{ background: "linear-gradient(180deg, var(--forest) 0%, var(--forest-dark) 100%)" }}
    >
      <div className="px-5 pb-5 pt-5">
        <Wordmark href={root} tone="light" />
        <div className="mt-5 rounded-lg bg-white/10 px-3 py-2.5">
          <p className="text-[11px] uppercase tracking-wide text-white/60">Society</p>
          <p className="truncate text-sm font-medium">{societyName}</p>
        </div>
      </div>
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3">
        <ul className="space-y-1">
          {items.map((item) => {
            const active = isActive(pathname, item.href, root);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors duration-150 ${
                    active ? "bg-white/15 font-medium text-white" : "text-white/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {active ? <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-r-full" style={{ background: "var(--clay)" }} /> : null}
                  <Icon name={item.icon} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="m-3 flex items-center gap-3 rounded-lg bg-white/10 px-3 py-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold" style={{ background: "var(--clay)", color: "var(--on-accent)" }}>
          {initials(userName)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{userName}</p>
          <p className="text-xs text-white/65">{roleLabel}</p>
        </div>
      </div>
    </aside>
  );
}
