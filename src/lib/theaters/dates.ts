/**
 * Small date helpers that work with plain "YYYY-MM-DD" calendar dates and
 * theater-local wall-clock timestamps (no UTC conversion, since showtimes
 * are always displayed in the theater's own time zone).
 */

/** Returns "today" as YYYY-MM-DD in the given IANA time zone. */
export function todayInTimeZone(timeZone: string): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  // en-CA formats as YYYY-MM-DD.
  return formatter.format(new Date());
}

/** Adds (or subtracts) whole days to a "YYYY-MM-DD" string. */
export function addDays(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  // Use noon UTC to sidestep any DST edge cases when only the date matters.
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Builds a list of `count` consecutive dates starting at `startDate`. */
export function dateRange(startDate: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(startDate, i));
}

/** Formats a "YYYY-MM-DD" date for display, e.g. "Today", "Tomorrow", "Sat, Jul 25". */
export function formatDateLabel(dateStr: string, timeZone: string): string {
  const today = todayInTimeZone(timeZone);
  if (dateStr === today) return "Today";
  if (dateStr === addDays(today, 1)) return "Tomorrow";

  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Formats a theater-local wall-clock timestamp ("2026-07-25T19:15:00") as "7:15 PM". */
export function formatShowtime(startsAt: string): string {
  const timePart = startsAt?.split("T")[1];
  if (!timePart) return "—";
  const [hourStr, minuteStr] = timePart.split(":");
  const hour = Number(hourStr);
  const minute = Number(minuteStr);
  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return "—";
  }
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${minute.toString().padStart(2, "0")} ${period}`;
}

/**
 * Two-line label for a date tab: a primary day label and a compact
 * month/day line ("Jul 25"). Used for both the home and detail date bars.
 */
export function formatDateParts(
  dateStr: string,
  timeZone: string
): { primaryLabel: string; secondaryLabel: string } {
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  const monthDay = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);

  const label = formatDateLabel(dateStr, timeZone);
  if (label === "Today" || label === "Tomorrow") {
    return { primaryLabel: label, secondaryLabel: monthDay };
  }
  return {
    primaryLabel: label.split(",")[0],
    secondaryLabel: monthDay,
  };
}

/**
 * Converts a UTC ISO timestamp (e.g. "2026-07-29T02:00:00Z") into the
 * theater-local wall-clock string our data model expects (e.g.
 * "2026-07-28T19:00:00", no offset). Needed for sources whose API returns
 * showtimes in UTC rather than already-local timestamps.
 */
export function utcIsoToLocalWallClock(utcIso: string, timeZone: string): string {
  const date = new Date(utcIso);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  })
    .formatToParts(date)
    .reduce<Record<string, string>>((acc, part) => {
      acc[part.type] = part.value;
      return acc;
    }, {});

  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
}

/** Formats minutes as "1h 53m". */
export function formatRuntime(minutes: number | null): string | null {
  if (!minutes || minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}
