import type { Movie, MovieShowtimes, Showtime, Theater, TheaterAdapter } from "./types";

/**
 * Cinema 21 (Portland, OR) runs a custom Next.js site that exposes its own
 * same-origin JSON API - no auth, no special headers. A single request
 * returns every movie currently booked along with *all* of its upcoming
 * session times (not just one day), so we fetch it once per revalidation
 * window and filter by date in memory instead of querying per-day.
 */

const PLAYING_NOW_URL = "https://www.cinema21.com/api/movie/playing-now";
const REVALIDATE_SECONDS = 15 * 60;

export const cinema21Theater: Theater = {
  id: "cinema21",
  name: "Cinema 21",
  address: "616 NW 21st Ave, Portland, OR 97209",
  url: "https://www.cinema21.com",
  timeZone: "America/Los_Angeles",
};

type RawAttribute =
  | string
  | { shortName?: string | null; description?: string | null };

type RawSessionTime = {
  _id: string;
  date: string; // "2026-07-25", already local to the theater
  time: string; // "9:30pm", already local to the theater
  bookingLink: string | null;
  /** Sometimes strings, sometimes objects like { shortName, description }. */
  attributes: RawAttribute[];
  isSoldOut: boolean;
};

/** Flatten the API's mixed string/object attributes into plain tag strings. */
function normalizeTags(attributes: RawAttribute[] | null | undefined): string[] {
  if (!Array.isArray(attributes)) return [];
  const tags = new Set<string>();
  for (const value of attributes) {
    const label =
      typeof value === "string"
        ? value
        : value && typeof value === "object"
          ? value.shortName ?? value.description ?? null
          : null;
    if (typeof label === "string" && label.trim()) tags.add(label.trim());
  }
  return Array.from(tags);
}

type RawMovie = {
  url: string;
  title: string;
  reference: string;
  imageVerticalUrl: string | null;
  synopsisShort: string | null;
  duration: string | null; // minutes, as a string
  classification: string | null; // MPAA-style rating
  cast: string[];
  director: { director: string[] } | null;
  sessionTimes: RawSessionTime[];
  trailer: string | null;
};

/** Parses "9:30pm" / "11:00am" into 24-hour { hour, minute }. */
function parseTime12h(time: string): { hour: number; minute: number } | null {
  const match = /^(\d{1,2}):(\d{2})\s*(am|pm)$/i.exec(time.trim());
  if (!match) return null;

  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = match[3].toLowerCase();
  if (period === "pm" && hour !== 12) hour += 12;
  if (period === "am" && hour === 12) hour = 0;
  return { hour, minute };
}

function normalizeMovie(raw: RawMovie): Movie {
  return {
    id: `${cinema21Theater.id}:${raw.reference}`,
    title: raw.title,
    synopsis: raw.synopsisShort?.replace(/<br\s*\/?>/gi, "\n").trim() || null,
    posterUrl: raw.imageVerticalUrl || null,
    runtimeMinutes: raw.duration ? parseInt(raw.duration, 10) || null : null,
    genres: [],
    rating: raw.classification || null,
    cast: raw.cast ?? [],
    directors: raw.director?.director ?? [],
    trailerUrl: raw.trailer || null,
  };
}

async function getShowtimesForDate(date: string): Promise<MovieShowtimes[]> {
  const res = await fetch(PLAYING_NOW_URL, {
    headers: { accept: "application/json" },
    next: { revalidate: REVALIDATE_SECONDS },
  });

  if (!res.ok) {
    throw new Error(`Cinema 21 request failed (${res.status})`);
  }

  const rawMovies = (await res.json()) as RawMovie[];

  const results: MovieShowtimes[] = [];
  for (const raw of rawMovies) {
    const sessionsForDate = raw.sessionTimes.filter((s) => s.date === date);
    if (sessionsForDate.length === 0) continue;

    const showtimes: Showtime[] = sessionsForDate
      .map((s): Showtime | null => {
        const parsed = parseTime12h(s.time);
        if (!parsed) return null;
        const hh = String(parsed.hour).padStart(2, "0");
        const mm = String(parsed.minute).padStart(2, "0");
        return {
          id: s._id,
          startsAt: `${date}T${hh}:${mm}:00`,
          screen: null,
          ticketUrl: s.isSoldOut ? null : s.bookingLink,
          tags: normalizeTags(s.attributes),
          soldOut: s.isSoldOut,
        };
      })
      .filter((s): s is Showtime => s !== null)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

    if (showtimes.length > 0) {
      results.push({ movie: normalizeMovie(raw), showtimes });
    }
  }

  results.sort((a, b) => a.movie.title.localeCompare(b.movie.title));
  return results;
}

export const cinema21TheaterAdapter: TheaterAdapter = {
  theater: cinema21Theater,
  getShowtimesForDate,
};
