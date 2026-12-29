/**
 * Shared, source-agnostic data model.
 *
 * Every theater adapter (scraper) normalizes its raw data into these shapes
 * so the rest of the app never needs to know which theater platform a movie
 * or showtime came from.
 */

export type Movie = {
  /** Namespaced with the theater id, e.g. "academy-theater:1274" */
  id: string;
  title: string;
  synopsis: string | null;
  posterUrl: string | null;
  /** Total runtime, in minutes. */
  runtimeMinutes: number | null;
  genres: string[];
  rating: string | null;
  cast: string[];
  directors: string[];
  trailerUrl: string | null;
};

export type Showtime = {
  id: string;
  /** Local wall-clock time at the theater, e.g. "2026-07-25T19:15:00" (no offset). */
  startsAt: string;
  screen: string | null;
  ticketUrl: string | null;
  tags: string[];
  /** True when the source explicitly reports this screening as sold out. */
  soldOut: boolean;
};

export type MovieShowtimes = {
  movie: Movie;
  showtimes: Showtime[];
};

export type Theater = {
  /** Our internal, URL-friendly identifier for the theater. */
  id: string;
  name: string;
  address: string | null;
  url: string;
  timeZone: string;
};

export type TheaterSchedule = {
  theater: Theater;
  movies: MovieShowtimes[];
  /** ISO timestamp of when this schedule was fetched (successful or not). */
  fetchedAt: string;
  /** Present if this theater's data could not be fetched for the requested date. */
  error?: string;
};

export interface TheaterAdapter {
  theater: Theater;
  /** @param date Calendar date in the theater's own time zone, formatted "YYYY-MM-DD". */
  getShowtimesForDate(date: string): Promise<MovieShowtimes[]>;
}
