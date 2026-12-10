"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { homePathForRole } from "@/lib/auth/roles";
import { clearSessionCookie, setSessionCookie } from "@/lib/auth/session";
import { authenticate } from "@/server/services/auth";

export type LoginState = { error?: string; email?: string };

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const rawEmail = String(formData.get("email") ?? "");
  const parsed = loginSchema.safeParse({ email: rawEmail, password: formData.get("password") });
  if (!parsed.success) {
    return { error: "Enter a valid email address and password.", email: rawEmail };
  }

  const result = await authenticate(parsed.data.email, parsed.data.password);
  if (!result.ok) {
    return {
      error: "Incorrect email or password. After several failed attempts an account is locked for 15 minutes.",
      email: parsed.data.email,
    };
  }

  await setSessionCookie({ userId: result.userId, membershipId: result.membershipId });
  redirect(result.isPlatformOwner || !result.role ? "/platform" : homePathForRole(result.role));
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  redirect("/login");
}
