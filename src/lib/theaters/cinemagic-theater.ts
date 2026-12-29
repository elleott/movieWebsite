import { utcIsoToLocalWallClock } from "./dates";
import type { Movie, MovieShowtimes, Showtime, Theater, TheaterAdapter } from "./types";

/**
 * The Cinemagic (Portland, OR) sells tickets through "Indy" - a multi-tenant
 * cinema POS/booking platform with a GraphQL API at the ticketing subdomain.
 * The public-facing schedule page calls this same endpoint anonymously; it
 * just requires a few identifying headers for the specific theater ("site")
 * instead of a session/cookie.
 */

const GRAPHQL_URL = "https://tickets.thecinemagictheater.com/graphql";
const SITE_ID = "40";
const CIRCUIT_ID = "39";
const REVALIDATE_SECONDS = 15 * 60;

export const cinemagicTheater: Theater = {
  id: "cinemagic-theater",
  name: "The Cinemagic",
  address: "2021 SE Hawthorne Blvd, Portland, OR 97214",
  url: "https://www.thecinemagictheater.com",
  timeZone: "America/Los_Angeles",
};

const SHOWINGS_FOR_DATE_QUERY = `
  query ($date: String, $siteIds: [ID]) {
    showingsForDate(date: $date, siteIds: $siteIds) {
      data {
        id
        time
        movie {
          id
          name
          posterImage
          synopsis
          duration
          genre
          rating
          trailerYoutubeId
          urlSlug
          starring
          directedBy
        }
      }
    }
  }
`;

type RawShowing = {
  id: string;
  /** UTC ISO timestamp, e.g. "2026-07-29T02:00:00Z". */
  time: string;
  movie: {
    id: string;
    name: string;
    posterImage: string | null;
    synopsis: string | null;
    duration: number | null; // minutes
    genre: string | null;
    rating: string | null;
    trailerYoutubeId: string | null;
    urlSlug: string;
    starring: string | null;
    directedBy: string | null;
  };
};

function posterUrl(posterImage: string | null): string | null {
  if (!posterImage) return null;
  return `https://indy-systems.imgix.net/${posterImage}?fit=crop&w=400&h=600&fm=jpeg&auto=format,compress&cs=origin`;
}

function normalizeMovie(raw: RawShowing["movie"]): Movie {
  return {
    id: `${cinemagicTheater.id}:${raw.id}`,
    title: raw.name,
    synopsis: raw.synopsis?.trim() || null,
    posterUrl: posterUrl(raw.posterImage),
    runtimeMinutes: raw.duration ?? null,
    genres: raw.genre
      ? raw.genre.split(",").map((g) => g.trim()).filter(Boolean)
      : [],
    rating: raw.rating || null,
    cast: raw.starring
      ? raw.starring.split(",").map((s) => s.trim()).filter(Boolean)
      : [],
    directors: raw.directedBy
      ? raw.directedBy.split(",").map((s) => s.trim()).filter(Boolean)
      : [],
    trailerUrl: raw.trailerYoutubeId
      ? `https://www.youtube.com/watch?v=${raw.trailerYoutubeId}`
      : null,
  };
}

async function getShowtimesForDate(date: string): Promise<MovieShowtimes[]> {
  const res = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/graphql-response+json,application/json;q=0.9",
      "site-id": SITE_ID,
      "circuit-id": CIRCUIT_ID,
      "client-type": "consumer",
    },
    body: JSON.stringify({
      query: SHOWINGS_FOR_DATE_QUERY,
      variables: { date, siteIds: [SITE_ID] },
    }),
    next: { revalidate: REVALIDATE_SECONDS },
  });

  if (!res.ok) {
    throw new Error(`The Cinemagic request failed (${res.status})`);
  }

  const json = (await res.json()) as {
    data?: { showingsForDate?: { data: RawShowing[] } };
    errors?: Array<{ message: string }>;
  };

  if (json.errors?.length) {
    throw new Error(`The Cinemagic GraphQL error: ${json.errors[0].message}`);
  }

  const rawShowings = json.data?.showingsForDate?.data ?? [];

  const byMovieId = new Map<string, MovieShowtimes>();
  for (const raw of rawShowings) {
    const movie = normalizeMovie(raw.movie);
    const showtime: Showtime = {
      id: raw.id,
      startsAt: utcIsoToLocalWallClock(raw.time, cinemagicTheater.timeZone),
      screen: null,
      ticketUrl: `https://tickets.thecinemagictheater.com/checkout/showing/${raw.movie.urlSlug}/${raw.id}`,
      tags: [],
      soldOut: false,
    };

    const existing = byMovieId.get(movie.id);
    if (existing) {
      existing.showtimes.push(showtime);
    } else {
      byMovieId.set(movie.id, { movie, showtimes: [showtime] });
    }
  }

  const results = Array.from(byMovieId.values());
  for (const entry of results) {
    entry.showtimes.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  }
  results.sort((a, b) => a.movie.title.localeCompare(b.movie.title));
  return results;
}

export const cinemagicTheaterAdapter: TheaterAdapter = {
  theater: cinemagicTheater,
  getShowtimesForDate,
};
