import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { requirePageContext } from "@/lib/auth/context";

export default async function ReceivingLayout({ children }: { children: ReactNode }) {
  const ctx = await requirePageContext(["RECEIVING_STAFF"]);
  return <AppShell ctx={ctx}>{children}</AppShell>;
}
