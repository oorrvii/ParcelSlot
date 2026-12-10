import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { markAllNotificationsRead } from "@/features/notifications/actions";
import { requirePageContext } from "@/lib/auth/context";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";

export default async function ResidentNotificationsPage() {
  const ctx = await requirePageContext(["RESIDENT"]);
  const items = await db.notification.findMany({
    where: { societyId: ctx.societyId, userId: ctx.userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const unread = items.filter((n) => !n.readAt).length;

  return (
    <>
      <PageHeader
        title="Notifications"
        description={unread > 0 ? `${unread} unread` : "You are all caught up."}
        action={
          unread > 0 ? (
            <form action={markAllNotificationsRead}>
              <Button type="submit" variant="secondary">Mark all as read</Button>
            </form>
          ) : undefined
        }
      />
      {items.length === 0 ? (
        <EmptyState title="No notifications yet">We will let you know when a parcel arrives for your flat.</EmptyState>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {items.map((n) => (
            <li key={n.id} className="px-4 py-3">
              <div className="flex items-start justify-between gap-4">
                <p className={`text-sm ${n.readAt ? "" : "font-semibold"}`}>
                  {n.title}
                  {!n.readAt ? <span className="ml-2 rounded-md bg-tint-amber px-1.5 py-0.5 text-[11px] font-medium text-[#6f5110]">Unread</span> : null}
                </p>
                <span className="whitespace-nowrap font-mono text-xs text-muted">{formatDateTime(n.createdAt)}</span>
              </div>
              <p className="mt-0.5 text-sm text-muted">{n.body}</p>
              {n.parcelId ? (
                <Link href={`/resident/parcels/${n.parcelId}`} className="mt-1 inline-block text-sm text-forest underline underline-offset-2">
                  View parcel
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
