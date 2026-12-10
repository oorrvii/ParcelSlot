"use client";

import { usePathname } from "next/navigation";
import { sectionTitle, type NavItem } from "@/lib/navigation";

export function SectionTitle({ items, root, profileHref, societyName }: { items: NavItem[]; root: string; profileHref: string; societyName: string }) {
  const pathname = usePathname();
  return (
    <div className="min-w-0">
      <p className="truncate text-xs text-muted">{societyName}</p>
      <p className="truncate text-sm font-medium">{sectionTitle(pathname, items, root, profileHref)}</p>
    </div>
  );
}
