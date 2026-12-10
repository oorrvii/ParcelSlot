"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { logoutAction } from "@/features/auth/actions";
import { initials } from "@/lib/format";

export function ProfileMenu({ name, roleLabel, profileHref }: { name: string; roleLabel: string; profileHref: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${name}`}
        className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-line bg-subtle-bg text-xs font-semibold hover:bg-line"
      >
        {initials(name)}
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-64 rounded-lg border border-line bg-surface p-2 shadow-md">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-medium">{name}</p>
            <p className="text-xs text-muted">{roleLabel}</p>
          </div>
          <div className="my-1 border-t border-line" />
          <Link href={profileHref} role="menuitem" className="flex min-h-11 items-center gap-3 rounded-md px-3 text-sm hover:bg-subtle-bg">
            <Icon name="user" /> Profile
          </Link>
          <form action={logoutAction}>
            <button type="submit" role="menuitem" className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm hover:bg-subtle-bg">
              <Icon name="logout" /> Sign out
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
