import { describe, expect, it } from "vitest";
import {
  formatCountdown,
  formatDateTime,
  formatTime,
  initials,
  statusLabel,
  toDateTimeLocal,
} from "./format";

describe("formatCountdown", () => {
  it("formats whole seconds as mm:ss", () => {
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(65)).toBe("01:05");
    expect(formatCountdown(300)).toBe("05:00");
  });

  it("clamps negatives and floors fractions", () => {
    expect(formatCountdown(-12)).toBe("00:00");
    expect(formatCountdown(59.9)).toBe("00:59");
  });

  it("keeps counting past an hour", () => {
    expect(formatCountdown(3661)).toBe("61:01");
  });
});

describe("formatDateTime", () => {
  it("formats a valid timestamp in the requested zone", () => {
    expect(formatDateTime("2026-01-12T14:30:00Z", "UTC")).toBe("12 Jan 2026, 14:30");
  });

  it("returns an em dash for an invalid timestamp", () => {
    expect(formatDateTime("not-a-date")).toBe("—");
    expect(formatTime("not-a-date")).toBe("—");
  });
});

describe("initials", () => {
  it("uses up to two initials", () => {
    expect(initials("Dr. Ada Lovelace")).toBe("DA");
    expect(initials("lecturer")).toBe("L");
    expect(initials("   ")).toBe("?");
  });
});

describe("statusLabel", () => {
  it("labels known statuses and treats anything else as a draft", () => {
    expect(statusLabel("open")).toBe("Open");
    expect(statusLabel("closed")).toBe("Closed");
    expect(statusLabel("draft")).toBe("Draft");
    expect(statusLabel("unexpected")).toBe("Draft");
  });
});

describe("toDateTimeLocal", () => {
  it("produces a local datetime input value with zero padding", () => {
    const value = new Date(2026, 0, 2, 3, 4, 5);
    expect(toDateTimeLocal(value)).toBe("2026-01-02T03:04");
  });
});
