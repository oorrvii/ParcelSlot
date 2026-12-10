import { ProfileView } from "@/components/layout/profile-view";
import { requirePageContext } from "@/lib/auth/context";

export default async function ResidentProfilePage() {
  const ctx = await requirePageContext(["RESIDENT"]);
  return <ProfileView ctx={ctx} />;
}
