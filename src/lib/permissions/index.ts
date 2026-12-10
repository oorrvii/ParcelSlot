import type { Role } from "@prisma/client";
import { AppError } from "@/lib/errors";

export type Permission =
  | "parcel:read:own"
  | "parcel:read:society"
  | "parcel:intake"
  | "parcel:update:intake"
  | "parcel:schedule:own"
  | "delivery:assign"
  | "delivery:run:assigned"
  | "delivery:complete:otp"
  | "society:manage"
  | "slots:manage"
  | "reports:read";

const MATRIX: Record<Role, readonly Permission[]> = {
  RESIDENT: ["parcel:read:own", "parcel:schedule:own"],
  RECEIVING_STAFF: ["parcel:read:society", "parcel:intake", "parcel:update:intake"],
  RUNNER: ["delivery:run:assigned", "delivery:complete:otp"],
  SOCIETY_ADMIN: [
    "parcel:read:society",
    "parcel:update:intake",
    "delivery:assign",
    "society:manage",
    "slots:manage",
    "reports:read",
  ],
};

export function can(role: Role, permission: Permission): boolean {
  return MATRIX[role].includes(permission);
}

export function assertCan(role: Role, permission: Permission): void {
  if (!can(role, permission)) throw new AppError("FORBIDDEN");
}
