import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { requirePageContext } from "@/lib/auth/context";

export default async function RunnerLayout({ children }: { children: ReactNode }) {
  const ctx = await requirePageContext(["RUNNER"]);
  return <AppShell ctx={ctx}>{children}</AppShell>;
}
