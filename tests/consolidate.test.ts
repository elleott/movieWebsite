import { describe, expect, it } from "vitest";
import {
  consolidateByMovie,
  mergeMovies,
  parseTitle,
} from "../src/lib/theaters/consolidate";
import type {
  Movie,
  Showtime,
  Theater,
  TheaterSchedule,
} from "../src/lib/theaters/types";

const theaterA: Theater = {
  id: "theater-a",
  name: "Theater A",
  address: "1 Main St",
  url: "https://a.example",
  timeZone: "America/Los_Angeles",
};
const theaterB: Theater = {
  id: "theater-b",
  name: "Theater B",
  address: "2 Main St",
  url: "https://b.example",
  timeZone: "America/Los_Angeles",
};

function movie(overrides: Partial<Movie> = {}): Movie {
  return {
    id: "theater-a:1",
    title: "A Movie",
    synopsis: null,
    posterUrl: null,
    runtimeMinutes: null,
    genres: [],
    rating: null,
    cast: [],
    directors: [],
    trailerUrl: null,
    ...overrides,
  };
}

function showtime(overrides: Partial<Showtime> = {}): Showtime {
  return {
    id: "s1",
    startsAt: "2026-12-23T19:00:00",
    screen: null,
    ticketUrl: null,
    tags: [],
    soldOut: false,
    ...overrides,
  };
}

function schedule(
  theater: Theater,
  entries: Array<{ movie: Movie; showtimes: Showtime[] }> = []
): TheaterSchedule {
  return { theater, movies: entries, fetchedAt: "2026-12-23T20:00:00.000Z" };
}

describe("parseTitle", () => {
  it("produces a URL-safe base slug and keeps a release year", () => {
    expect(parseTitle("The Room (2003)")).toEqual({
      base: "the-room",
      year: "2003",
    });
    expect(parseTitle("Ben-Hur (1959) (4K Restoration)")).toEqual({
      base: "ben-hur",
      year: null,
    });
    expect(parseTitle("  Nosferatu: A Symphony of Horror  ")).toEqual({
      base: "nosferatu-a-symphony-of-horror",
      year: null,
    });
  });
});

describe("mergeMovies", () => {
  it("fills gaps and unions list fields without losing identity", () => {
    const first = movie({
      title: "A Movie (2003)",
      synopsis: "Short",
      genres: ["Drama"],
      cast: ["Actor One"],
    });
    const second = movie({
      id: "theater-b:9",
      title: "A Movie",
      synopsis: "A much longer and more useful synopsis",
      posterUrl: "https://img.example/poster.jpg",
      runtimeMinutes: 113,
      rating: "R",
      genres: ["Drama", "Comedy"],
      cast: ["Actor One", "Actor Two"],
      directors: ["A Director"],
      trailerUrl: "https://youtube.example/watch?v=1",
    });

    const merged = mergeMovies(first, second);
    expect(merged.id).toBe("theater-a:1");
    expect(merged.title).toBe("A Movie (2003)");
    expect(merged.synopsis).toBe("A much longer and more useful synopsis");
    expect(merged.posterUrl).toBe("https://img.example/poster.jpg");
    expect(merged.runtimeMinutes).toBe(113);
    expect(merged.rating).toBe("R");
    expect(merged.genres).toEqual(["Drama", "Comedy"]);
    expect(merged.cast).toEqual(["Actor One", "Actor Two"]);
    expect(merged.directors).toEqual(["A Director"]);
    expect(merged.trailerUrl).toBe("https://youtube.example/watch?v=1");
  });
});

describe("consolidateByMovie", () => {
  it("groups the same title across theaters under one card", () => {
    const result = consolidateByMovie([
      schedule(theaterA, [
        {
          movie: movie({ title: "The Room (2003)" }),
          showtimes: [showtime()],
        },
      ]),
      schedule(theaterB, [
        {
          movie: movie({ id: "theater-b:1", title: "The Room (2003)" }),
          showtimes: [showtime({ id: "s2", startsAt: "2026-12-23T21:30:00" })],
        },
      ]),
    ]);

    expect(result).toHaveLength(1);
    expect(result[0].key).toBe("the-room-2003");
    expect(result[0].showings.map((s) => s.theater.id)).toEqual([
      "theater-a",
      "theater-b",
    ]);
    expect(result[0].showings[1].showtimes[0].startsAt).toBe(
      "2026-12-23T21:30:00"
    );
  });

  it("merges duplicate blocks from one theater and dedupes showtimes", () => {
    const result = consolidateByMovie([
      schedule(theaterA, [
        {
          movie: movie({ title: "The Room (2003)" }),
          showtimes: [showtime({ id: "s1" })],
        },
        {
          movie: movie({ title: "The Room (2003)" }),
          showtimes: [
            showtime({ id: "s1" }),
            showtime({ id: "s2", startsAt: "2026-12-23T22:00:00" }),
          ],
        },
      ]),
    ]);

    expect(result).toHaveLength(1);
    expect(result[0].showings).toHaveLength(1);
    expect(result[0].showings[0].showtimes.map((s) => s.id)).toEqual([
      "s1",
      "s2",
    ]);
    expect(
      result[0].showings[0].showtimes.map((s) => s.startsAt)
    ).toEqual(["2026-12-23T19:00:00", "2026-12-23T22:00:00"]);
  });

  it("separates ambiguous titles by year but merges year-less ones", () => {
    const result = consolidateByMovie([
      schedule(theaterA, [
        {
          movie: movie({ title: "Nosferatu (1922)" }),
          showtimes: [showtime()],
        },
        {
          movie: movie({ id: "a:2", title: "Nosferatu (2024)" }),
          showtimes: [showtime({ id: "s2" })],
        },
      ]),
    ]);
    expect(result.map((m) => m.key)).toEqual([
      "nosferatu-1922",
      "nosferatu-2024",
    ]);

    const single = consolidateByMovie([
      schedule(theaterA, [
        {
          movie: movie({ title: "Nosferatu (1922)" }),
          showtimes: [showtime()],
        },
      ]),
      schedule(theaterB, [
        {
          movie: movie({ id: "b:1", title: "Nosferatu" }),
          showtimes: [showtime({ id: "s2" })],
        },
      ]),
    ]);
    expect(single).toHaveLength(1);
    expect(single[0].key).toBe("nosferatu-1922");
    expect(single[0].showings).toHaveLength(2);
  });

  it("ignores empty showtime lists and sorts cards by title", () => {
    const result = consolidateByMovie([
      schedule(theaterA, [
        { movie: movie({ title: "Zebra" }), showtimes: [showtime()] },
        { movie: movie({ title: "Apple" }), showtimes: [] },
      ]),
      schedule(theaterB, [
        {
          movie: movie({ id: "b:1", title: "Apple" }),
          showtimes: [showtime({ id: "s2" })],
        },
      ]),
    ]);
    expect(result.map((m) => m.movie.title)).toEqual(["Apple", "Zebra"]);
  });

  it("merges metadata from later theaters into the card", () => {
    const result = consolidateByMovie([
      schedule(theaterA, [
        { movie: movie(), showtimes: [showtime()] },
      ]),
      schedule(theaterB, [
        {
          movie: movie({
            id: "b:1",
            posterUrl: "https://img.example/poster.jpg",
            synopsis: "A full synopsis",
            directors: ["A Director"],
          }),
          showtimes: [showtime({ id: "s2" })],
        },
      ]),
    ]);
    expect(result[0].movie.posterUrl).toBe("https://img.example/poster.jpg");
    expect(result[0].movie.synopsis).toBe("A full synopsis");
    expect(result[0].movie.directors).toEqual(["A Director"]);
  });
});
