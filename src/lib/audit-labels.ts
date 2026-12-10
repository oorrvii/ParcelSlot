export const AUDIT_LABELS: Record<string, string> = {
  PARCEL_INTAKE: "Parcel registered",
  PARCEL_DETAILS_UPDATED: "Parcel details updated",
  PARCEL_HOLD: "Parcel placed on hold",
  PARCEL_RELEASE: "Parcel released from hold",
  SLOT_BOOKED: "Delivery time booked",
  SLOT_RESCHEDULED: "Delivery time changed",
  SLOT_CANCELLED: "Delivery time cancelled",
  RUNNER_ASSIGNED: "Runner assigned",
  RUNNER_REASSIGNED: "Runner changed",
  RUNNER_UNASSIGNED: "Runner unassigned",
  DELIVERY_STARTED: "Delivery started",
  DELIVERED: "Parcel delivered",
  DELIVERY_FAILED: "Delivery failed",
  SETTINGS_UPDATED: "Society settings updated",
  WINDOWS_CREATED: "Delivery windows created",
  WINDOW_UPDATED: "Delivery window updated",
  RESIDENT_ADDED: "Resident added",
  TEAM_MEMBER_ADDED: "Team member added",
  MEMBER_DEACTIVATED: "Account deactivated",
  MEMBER_ACTIVATED: "Account reactivated",
  PASSWORD_CHANGED: "Password changed",
  PASSWORD_RESET: "Password reset by admin",
  SOCIETY_CREATED: "Society created",
  SOCIETY_DEACTIVATED: "Society deactivated",
  SOCIETY_ACTIVATED: "Society reactivated",
  RESIDENTS_IMPORTED: "Residents imported from CSV",
};

export function auditLabel(action: string): string {
  return AUDIT_LABELS[action] ?? action.replace(/_/g, " ").toLowerCase();
}
