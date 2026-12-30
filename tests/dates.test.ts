import { describe, expect, it, vi, afterEach } from "vitest";
import {
  addDays,
  dateRange,
  formatDateLabel,
  formatDateParts,
  formatRuntime,
  formatShowtime,
  todayInTimeZone,
  utcIsoToLocalWallClock,
} from "../src/lib/theaters/dates";

afterEach(() => {
  vi.useRealTimers();
});

describe("calendar dates", () => {
  it("adds and subtracts days across month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
  });

  it("builds a consecutive date range", () => {
    expect(dateRange("2026-07-25", 4)).toEqual([
      "2026-07-25",
      "2026-07-26",
      "2026-07-27",
      "2026-07-28",
    ]);
  });

  it("resolves today in the theater's time zone, not the server's", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-24T02:00:00Z")); // 6pm Dec 23 in Pacific
    expect(todayInTimeZone("America/Los_Angeles")).toBe("2026-12-23");
    expect(todayInTimeZone("UTC")).toBe("2026-12-24");
  });
});

describe("display formatting", () => {
  it("labels today and tomorrow relative to the theater time zone", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-23T20:00:00Z"));
    expect(formatDateLabel("2026-12-23", "America/Los_Angeles")).toBe("Today");
    expect(formatDateLabel("2026-12-24", "America/Los_Angeles")).toBe(
      "Tomorrow"
    );
    expect(formatDateLabel("2026-12-26", "America/Los_Angeles")).toBe(
      "Sat, Dec 26"
    );
  });

  it("splits a date into primary and secondary tab labels", () => {
    expect(formatDateParts("2026-12-26", "America/Los_Angeles")).toEqual({
      primaryLabel: "Sat",
      secondaryLabel: "Dec 26",
    });
  });

  it("formats wall-clock times without UTC conversion", () => {
    expect(formatShowtime("2026-07-25T00:00:00")).toBe("12:00 AM");
    expect(formatShowtime("2026-07-25T12:00:00")).toBe("12:00 PM");
    expect(formatShowtime("2026-07-25T19:15:00")).toBe("7:15 PM");
    expect(formatShowtime("2026-07-25T09:05:00")).toBe("9:05 AM");
  });

  it("degrades gracefully on malformed timestamps", () => {
    expect(formatShowtime("")).toBe("-");
    expect(formatShowtime("2026-07-25")).toBe("-");
    expect(formatShowtime("2026-07-25T99:99:00")).toBe("-");
  });

  it("formats runtime", () => {
    expect(formatRuntime(113)).toBe("1h 53m");
    expect(formatRuntime(45)).toBe("45m");
    expect(formatRuntime(60)).toBe("1h 0m");
    expect(formatRuntime(null)).toBeNull();
    expect(formatRuntime(0)).toBeNull();
  });
});

describe("UTC to theater-local wall clock", () => {
  it("handles daylight saving time", () => {
    expect(
      utcIsoToLocalWallClock("2026-07-29T02:00:00Z", "America/Los_Angeles")
    ).toBe("2026-07-28T19:00:00");
  });

  it("handles standard time", () => {
    expect(
      utcIsoToLocalWallClock("2026-12-24T01:00:00Z", "America/Los_Angeles")
    ).toBe("2026-12-23T17:00:00");
  });
});
