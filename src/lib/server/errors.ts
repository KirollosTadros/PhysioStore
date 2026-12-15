import "server-only";

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "MFA_REQUIRED"
  | "EMAIL_NOT_VERIFIED"
  | "PROFILE_INCOMPLETE"
  | "NOT_FOUND"
  | "QUOTE_EXPIRED"
  | "QUOTE_REPLACED"
  | "INVALID_STATUS"
  | "PRODUCT_UNAVAILABLE"
  | "PRODUCT_INCOMPLETE"
  | "LAST_ADMIN"
  | "ACTIVE_ORDERS"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "INTERNAL";

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  MFA_REQUIRED: 403,
  EMAIL_NOT_VERIFIED: 403,
  PROFILE_INCOMPLETE: 403,
  NOT_FOUND: 404,
  QUOTE_EXPIRED: 409,
  QUOTE_REPLACED: 409,
  INVALID_STATUS: 409,
  PRODUCT_UNAVAILABLE: 409,
  PRODUCT_INCOMPLETE: 409,
  LAST_ADMIN: 409,
  ACTIVE_ORDERS: 409,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

const MESSAGES: Record<ErrorCode, string> = {
  VALIDATION_ERROR: "Some fields are not valid.",
  UNAUTHENTICATED: "Please sign in.",
  FORBIDDEN: "You are not allowed to do this.",
  MFA_REQUIRED: "Complete two-factor sign-in to continue.",
  EMAIL_NOT_VERIFIED: "Please verify your email address first.",
  PROFILE_INCOMPLETE: "Please add your full name, phone and an address first.",
  NOT_FOUND: "Not found.",
  QUOTE_EXPIRED: "This quote has expired.",
  QUOTE_REPLACED: "This quote was replaced by a newer version.",
  INVALID_STATUS: "This is not possible in the order's current state.",
  PRODUCT_UNAVAILABLE: "One or more products are no longer available.",
  PRODUCT_INCOMPLETE: "The product is missing required information.",
  LAST_ADMIN: "The last remaining admin cannot be demoted.",
  ACTIVE_ORDERS: "Finish or cancel orders in progress before deleting your account.",
  CONFLICT: "This conflicts with the current state.",
  RATE_LIMITED: "Too many requests. Please wait a moment.",
  INTERNAL: "Something went wrong.",
};

export class ApiError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    readonly fields: Record<string, string> = {},
    message?: string,
  ) {
    super(message ?? MESSAGES[code]);
    this.status = STATUS[code];
  }
}

const KNOWN = new Set(Object.keys(STATUS));

/** Turns a Supabase/PostgREST error from our database functions into an ApiError. */
export function fromDbError(error: { message?: string; details?: string | null; code?: string } | null): ApiError {
  const msg = error?.message ?? "";
  if (KNOWN.has(msg)) {
    const code = msg as ErrorCode;
    const detail = error?.details ?? "";
    if (code === "VALIDATION_ERROR" && detail) return new ApiError(code, { [detail]: "invalid" });
    if (code === "PRODUCT_INCOMPLETE" && detail) {
      return new ApiError(code, Object.fromEntries(detail.split(",").map((f) => [f, "required"])));
    }
    return new ApiError(code);
  }
  if (error?.code === "42501") return new ApiError("FORBIDDEN");
  if (error?.code === "23505") return new ApiError("CONFLICT");
  if (error?.code === "23514" || error?.code === "22P02") return new ApiError("VALIDATION_ERROR");
  if (error?.code === "PGRST116") return new ApiError("NOT_FOUND");
  console.error("Unmapped database error", error);
  return new ApiError("INTERNAL");
}
