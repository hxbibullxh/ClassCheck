export const SESSION_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const QR_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,200}$/;

export type CheckInLink = {
  sessionId: string;
  token: string;
};

/** Strictly validates the public check-in query parameters. */
export function parseCheckInParams(
  session: string | string[] | undefined,
  token: string | string[] | undefined,
): CheckInLink | null {
  if (typeof session !== "string" || typeof token !== "string") return null;
  if (!SESSION_ID_PATTERN.test(session)) return null;
  if (!QR_TOKEN_PATTERN.test(token)) return null;
  return { sessionId: session, token };
}

export function maskRegistrationNumber(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 4) return "•".repeat(trimmed.length);
  return `${"•".repeat(Math.min(8, trimmed.length - 4))}${trimmed.slice(-4)}`;
}

export function validateIdentity(username: string, registrationNumber: string): {
  username?: string;
  registrationNumber?: string;
} {
  const errors: { username?: string; registrationNumber?: string } = {};
  const user = username.trim();
  const reg = registrationNumber.trim();

  if (user.length === 0) {
    errors.username = "Enter your ClassCheck username.";
  } else if (user.length < 2 || user.length > 50) {
    errors.username = "Username must be between 2 and 50 characters.";
  } else if (!/^[a-zA-Z0-9._-]+$/.test(user)) {
    errors.username = "Use only letters, numbers, dots, underscores or hyphens.";
  }

  if (reg.length === 0) {
    errors.registrationNumber = "Enter your registration number.";
  } else if (reg.length < 2 || reg.length > 50) {
    errors.registrationNumber = "Registration number must be between 2 and 50 characters.";
  }

  return errors;
}

export const ERROR_COPY: Record<
  string,
  { title: string; body: string; retryable: boolean }
> = {
  INVALID_OR_EXPIRED_QR: {
    title: "This QR code has expired",
    body: "Ask your lecturer to display the current code, then scan again.",
    retryable: false,
  },
  SESSION_CLOSED: {
    title: "This session is closed",
    body: "The attendance window has ended or the lecturer closed it. Ask your lecturer if they are still taking attendance.",
    retryable: false,
  },
  SESSION_NOT_FOUND: {
    title: "Session not found",
    body: "This link does not match a current class. Scan the QR code your lecturer is displaying.",
    retryable: false,
  },
  IDENTITY_OR_ENROLMENT_INVALID: {
    title: "We could not confirm your enrolment",
    body: "Check your username and registration number. If they are correct, contact your lecturer — you may not be enrolled in this course.",
    retryable: false,
  },
  OUTSIDE_RADIUS: {
    title: "You appear to be outside the classroom area",
    body: "Move closer to the classroom and capture your location again. If GPS is inaccurate indoors, ask your lecturer to review the record.",
    retryable: true,
  },
  LOW_LOCATION_ACCURACY: {
    title: "Your location is not precise enough",
    body: "Move to a clearer area, near a window if possible, and try again.",
    retryable: true,
  },
  STALE_LOCATION: {
    title: "Your location reading is too old",
    body: "Capture a fresh location and submit again while the session is still open.",
    retryable: true,
  },
  LOCATION_PERMISSION_DENIED: {
    title: "Location permission is required",
    body: "ClassCheck checks your location once to confirm you are in the classroom. Allow location access in your browser settings and try again.",
    retryable: false,
  },
  LOCATION_TIMEOUT: {
    title: "Your location took too long to read",
    body: "Move to a clearer area, make sure location services are on, and try again.",
    retryable: true,
  },
  LOCATION_UNAVAILABLE: {
    title: "Your location could not be read",
    body: "Make sure location services are on and that your browser is allowed to use them, then try again.",
    retryable: true,
  },
  LOCATION_UNSUPPORTED: {
    title: "This browser cannot share location",
    body: "Open this check-in link in a modern browser such as Chrome or Safari, or use the ClassCheck Android app.",
    retryable: false,
  },
  ALREADY_RECORDED: {
    title: "Attendance already recorded",
    body: "This session already has a confirmed attendance record for your details. You do not need to submit again.",
    retryable: false,
  },
  RATE_LIMITED: {
    title: "Too many attempts",
    body: "Wait a minute, then try again.",
    retryable: true,
  },
  RATE_LIMITED_HINT: {
    title: "Too many attempts",
    body: "Wait a minute, then try again.",
    retryable: true,
  },
  SERVICE_UNAVAILABLE: {
    title: "ClassCheck is unavailable",
    body: "Your attendance has not been submitted. Check your connection and try again while the session is still open.",
    retryable: true,
  },
  NETWORK_ERROR: {
    title: "Could not reach ClassCheck",
    body: "Your attendance has not been submitted. Check your connection and try again.",
    retryable: true,
  },
  INTERNAL_ERROR: {
    title: "Something went wrong",
    body: "Your attendance could not be confirmed. Try again, or show your lecturer the request ID if the problem continues.",
    retryable: true,
  },
  INVALID_REQUEST: {
    title: "Check your details",
    body: "Some of the submitted information was not valid. Review your details and try again.",
    retryable: true,
  },
};

export function getErrorCopy(code: string): { title: string; body: string; retryable: boolean } {
  return (
    ERROR_COPY[code] ?? {
      title: "Attendance not confirmed",
      body: "The check-in could not be completed. Try again while the session is still open.",
      retryable: true,
    }
  );
}

export function geolocationErrorCode(error: GeolocationPositionError): string {
  // W3C Geolocation codes: 1 = permission denied, 2 = position unavailable, 3 = timeout.
  if (error.code === 1) return "LOCATION_PERMISSION_DENIED";
  if (error.code === 3) return "LOCATION_TIMEOUT";
  return "LOCATION_UNAVAILABLE";
}
