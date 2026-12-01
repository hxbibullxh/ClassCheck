import { describe, expect, it } from "vitest";
import {
  getErrorCopy,
  geolocationErrorCode,
  maskRegistrationNumber,
  parseCheckInParams,
  validateIdentity,
} from "./checkin";

const SESSION_ID = "66666666-6666-4666-8666-666666666666";
const TOKEN = "A".repeat(43);

describe("parseCheckInParams", () => {
  it("accepts a canonical session id and base64url token", () => {
    expect(parseCheckInParams(SESSION_ID, TOKEN)).toEqual({
      sessionId: SESSION_ID,
      token: TOKEN,
    });
  });

  it("rejects a repeated query parameter", () => {
    expect(parseCheckInParams([SESSION_ID, SESSION_ID], TOKEN)).toBeNull();
    expect(parseCheckInParams(SESSION_ID, [TOKEN])).toBeNull();
  });

  it("rejects missing values", () => {
    expect(parseCheckInParams(undefined, TOKEN)).toBeNull();
    expect(parseCheckInParams(SESSION_ID, undefined)).toBeNull();
  });

  it("rejects a malformed session id", () => {
    expect(parseCheckInParams("not-a-uuid", TOKEN)).toBeNull();
    expect(parseCheckInParams(SESSION_ID.slice(0, -1), TOKEN)).toBeNull();
  });

  it("rejects short or unsafe tokens", () => {
    expect(parseCheckInParams(SESSION_ID, "short")).toBeNull();
    expect(parseCheckInParams(SESSION_ID, `${"a".repeat(31)}!`)).toBeNull();
    expect(parseCheckInParams(SESSION_ID, `${"a".repeat(201)}`)).toBeNull();
  });
});

describe("maskRegistrationNumber", () => {
  it("masks every character when the value is short", () => {
    expect(maskRegistrationNumber("ABCD")).toBe("••••");
  });

  it("keeps only the final four characters", () => {
    expect(maskRegistrationNumber("MIU/SE/DEMO001")).toBe("••••••••O001");
  });

  it("caps the mask length for very long values", () => {
    expect(maskRegistrationNumber("A".repeat(40))).toBe(`${"•".repeat(8)}AAAA`);
  });
});

describe("validateIdentity", () => {
  it("requires both fields", () => {
    const errors = validateIdentity("  ", "");
    expect(errors.username).toBeDefined();
    expect(errors.registrationNumber).toBeDefined();
  });

  it("rejects a username that is too short or has invalid characters", () => {
    expect(validateIdentity("a", "MIU/SE/1").username).toBeDefined();
    expect(validateIdentity("student one", "MIU/SE/1").username).toBeDefined();
  });

  it("accepts roster-style usernames and registration numbers", () => {
    expect(validateIdentity("demo.student01", "MIU/SE/DEMO001")).toEqual({});
    expect(validateIdentity("  demo_student-2  ", " miu/se/demo002 ")).toEqual({});
  });

  it("limits both fields to 50 characters", () => {
    expect(validateIdentity("a".repeat(51), "MIU/SE/1").username).toBeDefined();
    expect(validateIdentity("student", "A".repeat(51)).registrationNumber).toBeDefined();
  });
});

describe("getErrorCopy", () => {
  it("returns the mapped copy and retry policy", () => {
    expect(getErrorCopy("OUTSIDE_RADIUS")).toMatchObject({ retryable: true });
    expect(getErrorCopy("INVALID_OR_EXPIRED_QR")).toMatchObject({ retryable: false });
  });

  it("falls back to safe generic copy for unknown codes", () => {
    const copy = getErrorCopy("SOMETHING_NEW");
    expect(copy.title).toBe("Attendance not confirmed");
    expect(copy.retryable).toBe(true);
  });
});

describe("geolocationErrorCode", () => {
  function errorWithCode(code: number): GeolocationPositionError {
    return { code } as GeolocationPositionError;
  }

  it("maps browser geolocation failures to API-safe codes", () => {
    expect(geolocationErrorCode(errorWithCode(1))).toBe("LOCATION_PERMISSION_DENIED");
    expect(geolocationErrorCode(errorWithCode(3))).toBe("LOCATION_TIMEOUT");
    expect(geolocationErrorCode(errorWithCode(2))).toBe("LOCATION_UNAVAILABLE");
  });
});
