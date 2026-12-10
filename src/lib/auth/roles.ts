import type { Role } from "@prisma/client";

export function homePathForRole(role: Role): string {
  switch (role) {
    case "RESIDENT":
      return "/resident";
    case "RECEIVING_STAFF":
      return "/receiving";
    case "RUNNER":
      return "/runner";
    case "SOCIETY_ADMIN":
      return "/admin";
  }
}

export const ROLE_LABEL: Record<Role, string> = {
  RESIDENT: "Resident",
  RECEIVING_STAFF: "Receiving staff",
  RUNNER: "Runner",
  SOCIETY_ADMIN: "Society admin",
};
