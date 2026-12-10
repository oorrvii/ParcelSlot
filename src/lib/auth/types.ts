import type { Role } from "@prisma/client";

/** Resolved server-side from the database on every request. Never trust client-supplied values. */
export type AuthContext = {
  userId: string;
  userName: string;
  email: string;
  membershipId: string;
  societyId: string;
  societyName: string;
  role: Role;
  flatId: string | null;
};

/** A signed-in platform owner (creates and manages societies). Not tied to one society. */
export type PlatformContext = {
  userId: string;
  name: string;
  email: string;
  /** True if this person also belongs to a society, so a "My society" link can be shown. */
  hasMembership: boolean;
};
