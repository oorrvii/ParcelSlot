import { redirect } from "next/navigation";
import { getAuthContext, getPlatformContext } from "@/lib/auth/context";
import { homePathForRole } from "@/lib/auth/roles";

export default async function HomeRedirectPage() {
  let path: string | null = null;
  try {
    path = homePathForRole((await getAuthContext()).role);
  } catch {
    // not a society member: maybe a platform owner
  }
  if (!path) {
    try {
      await getPlatformContext();
      path = "/platform";
    } catch {
      // not signed in
    }
  }
  redirect(path ?? "/login");
}
