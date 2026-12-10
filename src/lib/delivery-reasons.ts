export const FAIL_REASONS = ["NOT_HOME", "UNREACHABLE", "REFUSED", "ACCESS_ISSUE", "OTHER"] as const;
export type FailReason = (typeof FAIL_REASONS)[number];

export const FAIL_REASON_LABELS: Record<FailReason, string> = {
  NOT_HOME: "Nobody at home",
  UNREACHABLE: "Resident not reachable",
  REFUSED: "Resident refused the parcel",
  ACCESS_ISSUE: "Could not access the flat",
  OTHER: "Other",
};
