import { redirect } from "next/navigation";
import { getAuthContext, getPlatformContext } from "@/lib/auth/context";
import type { AuthContext, PlatformContext } from "@/lib/auth/types";
import { AppError } from "@/lib/errors";

export function formText(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
}

export type Outcome<T> = { ok: true; value: T } | { ok: false; message: string };

/** Runs a service call as the signed-in user and turns AppErrors into form messages. */
export async function runAsUser<T>(fn: (ctx: AuthContext) => Promise<T>): Promise<Outcome<T>> {
  try {
    const ctx = await getAuthContext();
    return { ok: true, value: await fn(ctx) };
  } catch (e) {
    if (e instanceof AppError) {
      if (e.code === "UNAUTHENTICATED") redirect("/login");
      return { ok: false, message: e.message };
    }
    throw e;
  }
}

/** Same as runAsUser, for platform-owner actions. */
export async function runAsPlatformOwner<T>(fn: (ctx: PlatformContext) => Promise<T>): Promise<Outcome<T>> {
  try {
    const ctx = await getPlatformContext();
    return { ok: true, value: await fn(ctx) };
  } catch (e) {
    if (e instanceof AppError) {
      if (e.code === "UNAUTHENTICATED") redirect("/login");
      return { ok: false, message: e.message };
    }
    throw e;
  }
}
