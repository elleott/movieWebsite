import type { Movie, Showtime, Theater, TheaterSchedule } from "./types";

export type ConsolidatedMovie = {
  /** URL-friendly slug, also used as the movie detail route key. */
  key: string;
  movie: Movie;
  showings: Array<{ theater: Theater; showtimes: Showtime[] }>;
};

type ParsedTitle = { base: string; year: string | null };

type Entry = {
  movie: Movie;
  showtimes: Showtime[];
  theater: Theater;
  year: string | null;
};

/**
 * Splits a display title into a URL-friendly base slug and an optional
 * release year. Parenthetical years are kept as a discriminator so that an
 * original and a remake with the same name don't collapse into one card.
 */
export function parseTitle(title: string): ParsedTitle {
  const yearMatch = /\s*\((\d{4})\)\s*$/.exec(title);
  const year = yearMatch?.[1] ?? null;
  const withoutYear = yearMatch ? title.slice(0, yearMatch.index) : title;
  const base = withoutYear
    .toLowerCase()
    .replace(/\(.*?\)/g, " ") // e.g. "(4K Restoration)"
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/ /g, "-");
  return { base, year };
}

function firstFilled(a: string | null, b: string | null): string | null {
  if (a?.trim()) return a;
  return b?.trim() ? b : null;
}

function longest(a: string | null, b: string | null): string | null {
  if (!a) return b?.trim() ? b : null;
  if (!b) return a.trim() ? a : null;
  return b.length > a.length ? b : a;
}

function union(a: string[], b: string[]): string[] {
  const values = new Map<string, string>();
  for (const value of [...a, ...b]) {
    const trimmed = value.trim();
    if (trimmed) values.set(trimmed.toLowerCase(), trimmed);
  }
  return Array.from(values.values());
}

/**
 * Theaters disagree on metadata completeness. Keep the first theater's
 * identity, but fill in gaps and union list fields from later theaters.
 */
export function mergeMovies(existing: Movie, incoming: Movie): Movie {
  return {
    id: existing.id,
    title: existing.title,
    synopsis: longest(existing.synopsis, incoming.synopsis),
    posterUrl: firstFilled(existing.posterUrl, incoming.posterUrl),
    runtimeMinutes: existing.runtimeMinutes ?? incoming.runtimeMinutes,
    genres: union(existing.genres, incoming.genres),
    rating: firstFilled(existing.rating, incoming.rating),
    cast: union(existing.cast, incoming.cast),
    directors: union(existing.directors, incoming.directors),
    trailerUrl: firstFilled(existing.trailerUrl, incoming.trailerUrl),
  };
}

function addShowings(
  item: ConsolidatedMovie,
  theater: Theater,
  showtimes: Showtime[]
): void {
  let showing = item.showings.find((s) => s.theater.id === theater.id);
  if (!showing) {
    showing = { theater, showtimes: [] };
    item.showings.push(showing);
  }

  const seen = new Set(showing.showtimes.map((s) => s.id || s.startsAt));
  for (const showtime of showtimes) {
    const id = showtime.id || showtime.startsAt;
    if (seen.has(id)) continue;
    seen.add(id);
    showing.showtimes.push(showtime);
  }
  showing.showtimes.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/**
 * Merges schedules from every theater into a single list, grouping the same
 * movie playing at multiple theaters under one card.
 */
export function consolidateByMovie(
  schedules: TheaterSchedule[]
): ConsolidatedMovie[] {
  const byBase = new Map<string, Entry[]>();

  for (const schedule of schedules) {
    for (const { movie, showtimes } of schedule.movies) {
      if (showtimes.length === 0) continue;
      const { base, year } = parseTitle(movie.title);
      if (!base) continue;
      const entries = byBase.get(base) ?? [];
      entries.push({ movie, showtimes, theater: schedule.theater, year });
      byBase.set(base, entries);
    }
  }

  const movies: ConsolidatedMovie[] = [];
  for (const [base, entries] of byBase) {
    const years = new Set(
      entries.flatMap((entry) => (entry.year ? [entry.year] : []))
    );
    // A theater that omits the year adopts the only year we know about.
    const singleYear = years.size === 1 ? Array.from(years)[0] : null;
    const byKey = new Map<string, ConsolidatedMovie>();

    for (const entry of entries) {
      // Years disambiguate an original from a remake, but stay part of the
      // slug so the key is stable across dates.
      const year = entry.year ?? singleYear;
      const key = year ? `${base}-${year}` : base;
      let item = byKey.get(key);
      if (!item) {
        item = { key, movie: entry.movie, showings: [] };
        byKey.set(key, item);
      } else {
        item.movie = mergeMovies(item.movie, entry.movie);
      }
      addShowings(item, entry.theater, entry.showtimes);
    }
    movies.push(...byKey.values());
  }

  return movies.sort((a, b) => a.movie.title.localeCompare(b.movie.title));
}
