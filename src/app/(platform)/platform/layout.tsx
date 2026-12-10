import type { ReactNode } from "react";
import { PlatformShell } from "@/components/layout/platform-shell";
import { requirePlatformPage } from "@/lib/auth/context";

export default async function PlatformLayout({ children }: { children: ReactNode }) {
  const ctx = await requirePlatformPage();
  return <PlatformShell ctx={ctx}>{children}</PlatformShell>;
}
