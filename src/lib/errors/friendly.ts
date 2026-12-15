/**
 * Translates raw database, auth, storage, or network errors into warm,
 * plain-English messages suitable for guests and property staff.
 */

export function friendlyAuthError(raw?: string | null): string {
  const msg = (raw || "").toLowerCase()

  if (
    msg.includes("invalid login credentials") ||
    msg.includes("invalid_credentials") ||
    msg.includes("invalid email or password")
  ) {
    return "Incorrect email or password. Please check your details and try again."
  }
  if (msg.includes("email not confirmed")) {
    return "Your account is not verified yet. Please check your inbox or contact the property owner."
  }
  if (msg.includes("rate limit") || msg.includes("too many requests")) {
    return "Too many sign-in attempts. Please wait a minute and try again."
  }
  if (msg.includes("password") && (msg.includes("least") || msg.includes("short") || msg.includes("weak"))) {
    return "Please choose a stronger password with at least 8 characters."
  }
  if (msg.includes("same password") || msg.includes("different from the old")) {
    return "Your new password must be different from your current password."
  }
  if (msg.includes("network") || msg.includes("fetch")) {
    return "Unable to reach the server right now. Please check your internet connection and try again."
  }
  return "We couldn't complete your request right now. Please try again."
}

export function friendlyApiError(
  raw?: string | null,
  fallback = "Something went wrong. Please try again in a moment."
): string {
  const msg = (raw || "").toLowerCase()
  if (!msg) return fallback

  if (msg.includes("row-level security") || msg.includes("permission denied") || msg.includes("not allowed")) {
    return "You don't have permission to perform this action."
  }
  if (msg.includes("duplicate key") || msg.includes("already exists") || msg.includes("unique constraint")) {
    return "An entry with those details already exists."
  }
  if (
    msg.includes("checkout_after_checkin") ||
    msg.includes("end_after_start") ||
    msg.includes("check_out > check_in")
  ) {
    return "The end date must be after the start date."
  }
  if (msg.includes("invalid input syntax") || msg.includes("violates check constraint")) {
    return "One or more fields contain an invalid value. Please review your entries and try again."
  }
  if (msg.includes("not found") || msg.includes("no rows")) {
    return "We couldn't find that record. It may have already been removed."
  }
  if (msg.includes("payload too large") || msg.includes("file size") || msg.includes("object exceeded")) {
    return "That photo is too large. Please upload an image under 10 MB."
  }
  if (msg.includes("mime") || msg.includes("unsupported")) {
    return "Please upload a JPG, PNG, WebP, or AVIF image."
  }
  if (msg.includes("network") || msg.includes("fetch") || msg.includes("timeout")) {
    return "Connection issue. Please check your internet connection and try again."
  }

  return fallback
}
