import { academyTheaterAdapter } from "./academy-theater";
import { cinema21TheaterAdapter } from "./cinema21-theater";
import { cinemagicTheaterAdapter } from "./cinemagic-theater";
import { tomorrowTheaterAdapter } from "./tomorrow-theater";
import type { TheaterAdapter, TheaterSchedule } from "./types";

/** Add new theater adapters here as more scrapers are built. */
export const theaterAdapters: TheaterAdapter[] = [
  academyTheaterAdapter,
  cinemagicTheaterAdapter,
  cinema21TheaterAdapter,
  tomorrowTheaterAdapter,
];

/** Human-readable "A, B, C, and D" list of the theaters we scrape. */
export function theaterList(): string {
  const names = theaterAdapters.map((adapter) => adapter.theater.name);
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

/** Shared tagline / meta description, kept in sync with the registry. */
export const siteDescription = `Showtimes for ${theaterList()}.`;

/**
 * A single slow upstream must not stall the whole page: Promise.allSettled
 * waits for every adapter, so each one gets its own deadline.
 */
const FETCH_TIMEOUT_MS = 10_000;

const TIMEOUT_MESSAGE =
  "Showtimes took too long to load for this theater.";

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(TIMEOUT_MESSAGE)),
      FETCH_TIMEOUT_MS
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (reason) => {
        clearTimeout(timer);
        reject(reason);
      }
    );
  });
}

/**
 * Fetches every theater's showtimes for the given date in parallel.
 * A single theater's failure doesn't take down the whole page - it's
 * reported via `error` on its schedule entry instead.
 */
export async function getConsolidatedSchedule(
  date: string
): Promise<TheaterSchedule[]> {
  const results = await Promise.allSettled(
    theaterAdapters.map((adapter) =>
      withTimeout(adapter.getShowtimesForDate(date))
    )
  );

  return results.map((result, i) => {
    const { theater } = theaterAdapters[i];
    const fetchedAt = new Date().toISOString();
    if (result.status === "fulfilled") {
      return {
        theater,
        movies: result.value,
        fetchedAt,
      } satisfies TheaterSchedule;
    }
    console.error(`Failed to fetch showtimes for ${theater.name}:`, result.reason);
    return {
      theater,
      movies: [],
      fetchedAt,
      error:
        result.reason instanceof Error &&
        result.reason.message === TIMEOUT_MESSAGE
          ? TIMEOUT_MESSAGE
          : "Showtimes are temporarily unavailable for this theater.",
    } satisfies TheaterSchedule;
  });
}
