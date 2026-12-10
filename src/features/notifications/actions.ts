"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getAuthContext } from "@/lib/auth/context";

export async function markAllNotificationsRead(): Promise<void> {
  const ctx = await getAuthContext();
  await db.notification.updateMany({
    where: { societyId: ctx.societyId, userId: ctx.userId, readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/resident", "layout");
}
