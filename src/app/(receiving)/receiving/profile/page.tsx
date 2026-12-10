import { ProfileView } from "@/components/layout/profile-view";
import { requirePageContext } from "@/lib/auth/context";

export default async function ReceivingProfilePage() {
  const ctx = await requirePageContext(["RECEIVING_STAFF"]);
  return <ProfileView ctx={ctx} />;
}
