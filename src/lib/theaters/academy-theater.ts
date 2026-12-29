import { addDays } from "./dates";
import type { Movie, MovieShowtimes, Showtime, Theater, TheaterAdapter } from "./types";

/**
 * Academy Theater (Portland, OR) runs its website on "The Boxoffice Company"
 * platform. The site itself calls same-origin API routes that proxy Boxoffice's
 * data - we call the same public endpoints its own front-end uses:
 *
 *   GET /api/gatsby-source-boxofficeapi/schedule?from=&to=&theaters={id,timeZone}
 *   GET /api/gatsby-source-boxofficeapi/movies?ids=&ids=...
 */

const BASE_URL = "https://www.academytheaterpdx.com/api/gatsby-source-boxofficeapi";
const SOURCE_THEATER_ID = "X07OU";
const REVALIDATE_SECONDS = 15 * 60;

export const academyTheater: Theater = {
  id: "academy-theater",
  name: "Academy Theater",
  address: "7818 SE Stark St, Portland, OR 97215",
  url: "https://www.academytheaterpdx.com",
  timeZone: "America/Los_Angeles",
};

type RawShowtime = {
  id: string;
  startsAt: string;
  tags: string[];
  isExpired: boolean;
  data?: {
    ticketing?: Array<{ urls: string[]; type: string; provider: string }>;
  };
  screen?: { name: string } | null;
};

type RawScheduleResponse = {
  [theaterId: string]: {
    schedule: {
      [movieId: string]: {
        [date: string]: RawShowtime[];
      };
    };
  };
};

type RawMovie = {
  id: string;
  title: string;
  originalTitle?: string;
  runtime?: number; // seconds
  genres?: string; // comma-separated
  poster?: string | null;
  synopsis?: string | null;
  certificate?: string | null;
  casting?: string[];
  direction?: string[];
  trailer?: { SD?: string | null; HD?: string | null };
};

function pickTicketUrl(raw: RawShowtime): string | null {
  const ticketing = raw.data?.ticketing ?? [];
  const preferred =
    ticketing.find((t) => t.provider === "default") ?? ticketing[0];
  return preferred?.urls?.[0] ?? null;
}

function normalizeMovie(raw: RawMovie): Movie {
  return {
    id: `${academyTheater.id}:${raw.id}`,
    title: raw.title,
    synopsis: raw.synopsis?.trim() || null,
    posterUrl: raw.poster || null,
    runtimeMinutes: raw.runtime ? Math.round(raw.runtime / 60) : null,
    genres: raw.genres
      ? raw.genres.split(",").map((g) => g.trim()).filter(Boolean)
      : [],
    rating: raw.certificate || null,
    cast: raw.casting ?? [],
    directors: raw.direction ?? [],
    trailerUrl: raw.trailer?.HD || raw.trailer?.SD || null,
  };
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { accept: "application/json" },
    next: { revalidate: REVALIDATE_SECONDS },
  });
  if (!res.ok) {
    throw new Error(`Academy Theater request failed (${res.status}): ${url}`);
  }
  return res.json() as Promise<T>;
}

async function getScheduleForDate(
  date: string
): Promise<Record<string, RawShowtime[]>> {
  const from = `${date}T03:00:00`;
  const to = `${addDays(date, 1)}T03:00:00`;
  const theaters = JSON.stringify({
    id: SOURCE_THEATER_ID,
    timeZone: academyTheater.timeZone,
  });
  const url = `${BASE_URL}/schedule?from=${encodeURIComponent(
    from
  )}&theaters=${encodeURIComponent(theaters)}&to=${encodeURIComponent(to)}`;

  const data = await fetchJson<RawScheduleResponse>(url);
  const scheduleByMovie = data[SOURCE_THEATER_ID]?.schedule ?? {};

  const result: Record<string, RawShowtime[]> = {};
  for (const [movieId, byDate] of Object.entries(scheduleByMovie)) {
    const showtimesForDate = byDate[date] ?? [];
    if (showtimesForDate.length > 0) {
      result[movieId] = showtimesForDate;
    }
  }
  return result;
}

async function getMoviesByIds(ids: string[]): Promise<Map<string, RawMovie>> {
  if (ids.length === 0) return new Map();
  const params = ids.map((id) => `ids=${encodeURIComponent(id)}`).join("&");
  const url = `${BASE_URL}/movies?basic=false&castingLimit=3&${params}`;
  const movies = await fetchJson<RawMovie[]>(url);
  return new Map(movies.map((m) => [m.id, m]));
}

async function getShowtimesForDate(date: string): Promise<MovieShowtimes[]> {
  const scheduleByMovie = await getScheduleForDate(date);
  const movieIds = Object.keys(scheduleByMovie);
  const movieDetails = await getMoviesByIds(movieIds);

  const results: MovieShowtimes[] = [];
  for (const movieId of movieIds) {
    const rawMovie = movieDetails.get(movieId);
    if (!rawMovie) continue;

    const showtimes: Showtime[] = scheduleByMovie[movieId]
      .filter((raw) => !raw.isExpired)
      .map((raw) => ({
        id: raw.id,
        startsAt: raw.startsAt,
        screen: raw.screen?.name ?? null,
        ticketUrl: pickTicketUrl(raw),
        tags: raw.tags ?? [],
        soldOut: false,
      }))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

    if (showtimes.length > 0) {
      results.push({ movie: normalizeMovie(rawMovie), showtimes });
    }
  }

  results.sort((a, b) => a.movie.title.localeCompare(b.movie.title));
  return results;
}

export const academyTheaterAdapter: TheaterAdapter = {
  theater: academyTheater,
  getShowtimesForDate,
};
