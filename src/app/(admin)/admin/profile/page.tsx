import { ProfileView } from "@/components/layout/profile-view";
import { requirePageContext } from "@/lib/auth/context";

export default async function AdminProfilePage() {
  const ctx = await requirePageContext(["SOCIETY_ADMIN"]);
  return <ProfileView ctx={ctx} />;
}
