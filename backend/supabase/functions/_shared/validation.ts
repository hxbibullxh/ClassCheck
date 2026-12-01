import { ApiError } from "./http.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN_RE = /^[A-Za-z0-9_-]{32,200}$/;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export function requireUuid(value: unknown, field: string): string {
  if (!isUuid(value)) {
    throw new ApiError("INVALID_REQUEST", `${field} must be a valid UUID.`, 400);
  }
  return value;
}

export function requireString(
  value: unknown,
  field: string,
  min: number,
  max: number,
): string {
  if (typeof value !== "string") {
    throw new ApiError("INVALID_REQUEST", `${field} is required.`, 400);
  }
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    throw new ApiError(
      "INVALID_REQUEST",
      `${field} must be between ${min} and ${max} characters.`,
      400,
    );
  }
  return trimmed;
}

export function requireNumber(
  value: unknown,
  field: string,
  min: number,
  max: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new ApiError("INVALID_REQUEST", `${field} must be a number.`, 400);
  }
  if (value < min || value > max) {
    throw new ApiError("INVALID_REQUEST", `${field} is out of range.`, 400);
  }
  return value;
}

export function requireInteger(
  value: unknown,
  field: string,
  min: number,
  max: number,
): number {
  const n = requireNumber(value, field, min, max);
  if (!Number.isInteger(n)) {
    throw new ApiError("INVALID_REQUEST", `${field} must be a whole number.`, 400);
  }
  return n;
}

export function optionalBoolean(value: unknown): boolean {
  return value === true;
}

export function parseTimestamp(value: unknown, field: string): Date {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ApiError("INVALID_REQUEST", `${field} is required.`, 400);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new ApiError("INVALID_REQUEST", `${field} must be an ISO-8601 timestamp.`, 400);
  }
  return date;
}

export function normalizeUsername(value: unknown): string {
  return requireString(value, "username", 2, 50).toLowerCase();
}

export function normalizeRegistrationNumber(value: unknown): string {
  return requireString(value, "registration_number", 2, 50).toUpperCase();
}

export function isTokenShape(value: unknown): value is string {
  return typeof value === "string" && TOKEN_RE.test(value);
}

export function requireTokenShape(value: unknown): string {
  if (!isTokenShape(value)) {
    throw new ApiError("INVALID_REQUEST", "The QR token is malformed.", 400);
  }
  return value;
}

export type LocationInput = {
  latitude: number;
  longitude: number;
  accuracyM: number;
  capturedAt: Date;
};

export function validateLocation(value: unknown): LocationInput {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new ApiError("INVALID_REQUEST", "location is required.", 400);
  }
  const record = value as Record<string, unknown>;
  const latitude = requireNumber(record.latitude, "location.latitude", -90, 90);
  const longitude = requireNumber(record.longitude, "location.longitude", -180, 180);
  // Accept any physically meaningful accuracy here; the session's own
  // max_accuracy_m decides whether the reading is good enough. A coarse
  // network fix (often hundreds of kilometres) must reach that check and
  // return LOW_LOCATION_ACCURACY, not a generic "out of range" error.
  const accuracyM = requireNumber(record.accuracy_m, "location.accuracy_m", 0, 20_000_000);
  if (accuracyM <= 0) {
    throw new ApiError(
      "LOW_LOCATION_ACCURACY",
      "Your location reading did not include an accuracy value. Move to a clearer area and try again.",
      422,
      true,
    );
  }
  const capturedAt = parseTimestamp(record.captured_at, "location.captured_at");
  return { latitude, longitude, accuracyM, capturedAt };
}

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const earthRadius = 6371000;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function generateOpaqueToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function nowIso(): string {
  return new Date().toISOString();
}
