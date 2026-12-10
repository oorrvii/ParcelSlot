export type ErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "SLOT_FULL"
  | "SLOT_CLOSED"
  | "BOOKING_CUTOFF_PASSED"
  | "PARCEL_NOT_ELIGIBLE"
  | "OTP_INVALID"
  | "OTP_EXPIRED"
  | "OTP_ATTEMPTS_EXCEEDED"
  | "ASSIGNMENT_NOT_FOUND"
  | "INVALID_STATUS_TRANSITION";

const HTTP_STATUS: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION_ERROR: 422,
  SLOT_FULL: 409,
  SLOT_CLOSED: 409,
  BOOKING_CUTOFF_PASSED: 409,
  PARCEL_NOT_ELIGIBLE: 409,
  OTP_INVALID: 400,
  OTP_EXPIRED: 410,
  OTP_ATTEMPTS_EXCEEDED: 429,
  ASSIGNMENT_NOT_FOUND: 404,
  INVALID_STATUS_TRANSITION: 409,
};

const DEFAULT_MESSAGE: Record<ErrorCode, string> = {
  UNAUTHENTICATED: "Please sign in to continue.",
  FORBIDDEN: "You do not have permission to do that.",
  NOT_FOUND: "We could not find what you were looking for.",
  VALIDATION_ERROR: "Some of the information provided is not valid.",
  SLOT_FULL: "This delivery window is full. Please choose another.",
  SLOT_CLOSED: "This delivery window is not available.",
  BOOKING_CUTOFF_PASSED: "The booking cutoff for this window has passed.",
  PARCEL_NOT_ELIGIBLE: "This parcel cannot be scheduled right now.",
  OTP_INVALID: "That code is not correct.",
  OTP_EXPIRED: "That code has expired. Request a new one.",
  OTP_ATTEMPTS_EXCEEDED: "Too many incorrect attempts. Request a new code.",
  ASSIGNMENT_NOT_FOUND: "This delivery is not assigned to you.",
  INVALID_STATUS_TRANSITION: "This change is not allowed for the parcel's current status.",
};

export class AppError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message?: string) {
    super(message ?? DEFAULT_MESSAGE[code]);
    this.name = "AppError";
    this.code = code;
  }

  get httpStatus(): number {
    return HTTP_STATUS[this.code];
  }
}

export type ErrorBody = { error: { code: ErrorCode | "INTERNAL_ERROR"; message: string } };

/** Convert any thrown value into a safe HTTP response shape. Never leaks internals. */
export function toErrorResponse(err: unknown): { status: number; body: ErrorBody } {
  if (err instanceof AppError) {
    return { status: err.httpStatus, body: { error: { code: err.code, message: err.message } } };
  }
  if (process.env.NODE_ENV !== "production") console.error(err);
  return {
    status: 500,
    body: { error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." } },
  };
}
