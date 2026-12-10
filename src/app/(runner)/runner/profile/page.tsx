import { ProfileView } from "@/components/layout/profile-view";
import { requirePageContext } from "@/lib/auth/context";

export default async function RunnerProfilePage() {
  const ctx = await requirePageContext(["RUNNER"]);
  return <ProfileView ctx={ctx} />;
}
