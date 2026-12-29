import { afterEach, describe, expect, it, vi } from "vitest";
import { academyTheaterAdapter } from "../src/lib/theaters/academy-theater";
import { cinema21TheaterAdapter } from "../src/lib/theaters/cinema21-theater";
import { cinemagicTheaterAdapter } from "../src/lib/theaters/cinemagic-theater";
import { tomorrowTheaterAdapter } from "../src/lib/theaters/tomorrow-theater";

const DATE = "2026-12-23";

function mockFetch(handler: (url: string) => unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string | URL) => {
      const body = handler(String(url));
      return {
        ok: true,
        status: 200,
        json: async () => body,
        text: async () => (typeof body === "string" ? body : ""),
      };
    })
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Cinema 21 adapter", () => {
  it("parses 12-hour times and carries sold-out status", async () => {
    mockFetch(() => [
      {
        url: "the-room-2003",
        title: "The Room (2003)",
        reference: "ST00000010",
        imageVerticalUrl: "https://img.vwassets.com/poster.jpg",
        synopsisShort: "Oh hi Mark.<br /><br />A drama.",
        duration: "99",
        classification: "R",
        cast: ["Greg Sestero"],
        director: { director: ["Tommy Wiseau"] },
        trailer: null,
        sessionTimes: [
          {
            _id: "s1",
            date: DATE,
            time: "9:30pm",
            bookingLink: "https://tickets.example/s1",
            attributes: ["35mm"],
            isSoldOut: false,
          },
          {
            _id: "s2",
            date: DATE,
            time: "11:00am",
            bookingLink: "https://tickets.example/s2",
            attributes: [],
            isSoldOut: true,
          },
          {
            _id: "s3",
            date: "2026-12-24",
            time: "7:00pm",
            bookingLink: null,
            attributes: [],
            isSoldOut: false,
          },
        ],
      },
    ]);

    const result = await cinema21TheaterAdapter.getShowtimesForDate(DATE);
    expect(result).toHaveLength(1);
    expect(result[0].movie).toMatchObject({
      id: "cinema21:ST00000010",
      title: "The Room (2003)",
      runtimeMinutes: 99,
      rating: "R",
      directors: ["Tommy Wiseau"],
      synopsis: "Oh hi Mark.\n\nA drama.",
    });
    expect(result[0].showtimes.map((s) => s.startsAt)).toEqual([
      `${DATE}T11:00:00`,
      `${DATE}T21:30:00`,
    ]);
    expect(result[0].showtimes[0]).toMatchObject({
      soldOut: true,
      ticketUrl: null,
    });
    expect(result[0].showtimes[1]).toMatchObject({
      soldOut: false,
      tags: ["35mm"],
      ticketUrl: "https://tickets.example/s1",
    });
  });
});

describe("Cinema 21 attribute normalization", () => {
  it("flattens object attributes into string tags", async () => {
    mockFetch(() => [
      {
        url: "open-caps",
        title: "A Movie",
        reference: "ST1",
        imageVerticalUrl: null,
        synopsisShort: null,
        duration: "90",
        classification: null,
        cast: [],
        director: null,
        trailer: null,
        sessionTimes: [
          {
            _id: "s1",
            date: DATE,
            time: "7:00pm",
            bookingLink: "https://tickets.example/s1",
            attributes: [
              "35mm",
              {
                shortName: "OPEN CAPS",
                description: "this show presented with open captions onscreen",
                _id: "abc",
              },
              { description: "Q&A to follow" },
              null,
              42,
            ],
            isSoldOut: false,
          },
        ],
      },
    ]);

    const result = await cinema21TheaterAdapter.getShowtimesForDate(DATE);
    expect(result[0].showtimes[0].tags).toEqual([
      "35mm",
      "OPEN CAPS",
      "Q&A to follow",
    ]);
    expect(
      result[0].showtimes[0].tags.every((tag) => typeof tag === "string")
    ).toBe(true);
  });
});

describe("Academy Theater adapter", () => {
  it("joins schedule and movie endpoints, keeping screen and tags", async () => {
    mockFetch((url) => {
      if (url.includes("/schedule")) {
        return {
          X07OU: {
            schedule: {
              "26818": {
                [DATE]: [
                  {
                    id: "26818-1",
                    startsAt: `${DATE}T15:45:00`,
                    tags: ["Format.Projection.Digital"],
                    isExpired: false,
                    data: {
                      ticketing: [
                        {
                          urls: ["https://booking.example/1"],
                          type: "DESKTOP",
                          provider: "default",
                        },
                      ],
                    },
                    screen: { name: "Theater 2" },
                  },
                  {
                    id: "26818-2",
                    startsAt: `${DATE}T20:00:00`,
                    tags: [],
                    isExpired: true,
                  },
                ],
              },
            },
          },
        };
      }
      return [
        {
          id: "26818",
          title: "A Movie",
          runtime: 6780,
          genres: "Drama, Comedy",
          poster: "https://cms-assets.webediamovies.pro/poster.jpg",
          synopsis: "  A synopsis.  ",
          certificate: "PG-13",
          casting: ["Actor One"],
          direction: ["A Director"],
          trailer: { HD: "https://trailer.example/hd" },
        },
      ];
    });

    const result = await academyTheaterAdapter.getShowtimesForDate(DATE);
    expect(result).toHaveLength(1);
    expect(result[0].movie).toMatchObject({
      id: "academy-theater:26818",
      runtimeMinutes: 113,
      genres: ["Drama", "Comedy"],
      synopsis: "A synopsis.",
      rating: "PG-13",
      cast: ["Actor One"],
      directors: ["A Director"],
      trailerUrl: "https://trailer.example/hd",
    });
    expect(result[0].showtimes).toHaveLength(1); // expired filtered out
    expect(result[0].showtimes[0]).toMatchObject({
      screen: "Theater 2",
      ticketUrl: "https://booking.example/1",
      tags: ["Format.Projection.Digital"],
      soldOut: false,
    });
  });
});

describe("Cinemagic adapter", () => {
  it("converts UTC showings into theater-local wall clock times", async () => {
    mockFetch(() => ({
      data: {
        showingsForDate: {
          data: [
            {
              id: "4368992",
              time: "2026-12-24T01:00:00Z",
              movie: {
                id: "48683",
                name: "The Muppet Christmas Carol",
                posterImage: "posters/muppets.jpg",
                synopsis: "A Christmas classic.",
                duration: 85,
                genre: "Family, Comedy",
                rating: "G",
                trailerYoutubeId: "abc123",
                urlSlug: "the-muppet-christmas-carol",
                starring: "Michael Caine",
                directedBy: "Brian Henson",
              },
            },
          ],
        },
      },
    }));

    const result = await cinemagicTheaterAdapter.getShowtimesForDate(DATE);
    expect(result).toHaveLength(1);
    expect(result[0].showtimes[0].startsAt).toBe(`${DATE}T17:00:00`);
    expect(result[0].showtimes[0].ticketUrl).toBe(
      "https://tickets.thecinemagictheater.com/checkout/showing/the-muppet-christmas-carol/4368992"
    );
    expect(result[0].movie).toMatchObject({
      genres: ["Family", "Comedy"],
      cast: ["Michael Caine"],
      directors: ["Brian Henson"],
      trailerUrl: "https://www.youtube.com/watch?v=abc123",
      posterUrl: "https://indy-systems.imgix.net/posters/muppets.jpg?fit=crop&w=400&h=600&fm=jpeg&auto=format,compress&cs=origin",
    });
  });
});

describe("Tomorrow Theater adapter", () => {
  it("parses Filmbot's server-rendered coming-soon HTML", async () => {
    // 3am Pacific on the calendar day the screening belongs to.
    const unixSeconds = String(Date.UTC(2026, 11, 23, 11) / 1000);
    const html = `
      <div class="show-details">
        <div class="date-selector single-date" data-show-id="9001"></div>
        <h2 class="show-title"><a class="title" href="/shows/a-movie/">A Movie</a></h2>
        <div class="show-poster"><img src="https://s3.amazonaws.com/nightjarprod/poster.jpg" /></div>
        <div class="show-specs">2026 · 113 min · DCP</div>
        <div class="show-content">Tickets: $12 general. A restored classic returns.</div>
        <div class="pill-container"><a class="pill">Drama</a><a class="pill">Restoration</a></div>
        <ul>
          <li data-date="${unixSeconds}">
            <a data-showtime_id="7001" href="https://tickets.example/7001">7:00 pm<span class="extra">Sold out</span></a>
          </li>
        </ul>
      </div>`;
    mockFetch(() => html);

    const result = await tomorrowTheaterAdapter.getShowtimesForDate(DATE);
    expect(result).toHaveLength(1);
    expect(result[0].movie).toMatchObject({
      id: "tomorrow-theater:9001",
      title: "A Movie",
      runtimeMinutes: 113,
      genres: ["Drama", "Restoration"],
      posterUrl: "https://s3.amazonaws.com/nightjarprod/poster.jpg",
    });
    expect(result[0].movie.synopsis).toBe("A restored classic returns.");
    expect(result[0].showtimes[0]).toMatchObject({
      id: "7001",
      startsAt: `${DATE}T19:00:00`,
      ticketUrl: "https://tickets.example/7001",
      soldOut: false,
    });
  });

  it("accepts HTML at the depth of the real coming-soon page", async () => {
    const unixSeconds = String(Date.UTC(2026, 11, 23, 11) / 1000);
    const show = `<div class="show-details">
      <div class="date-selector single-date" data-show-id="9001"></div>
      <h2 class="show-title"><a class="title">A Movie</a></h2>
      <ul><li data-date="${unixSeconds}"><a data-showtime_id="7001">7:00 pm</a></li></ul>
    </div>`;
    mockFetch(() => "<div>".repeat(120) + show + "</div>".repeat(120));
    const result = await tomorrowTheaterAdapter.getShowtimesForDate(DATE);
    expect(result).toHaveLength(1);
  });

  it("rejects pathologically nested HTML before cheerio parses it", async () => {
    const nesting = "<div>".repeat(500) + "</div>".repeat(500);
    mockFetch(() => nesting);
    await expect(
      tomorrowTheaterAdapter.getShowtimesForDate(DATE)
    ).rejects.toThrow(/too deeply nested/);
  });

  it("rejects oversized HTML before cheerio parses it", async () => {
    mockFetch(() => `<div>${"x".repeat(2_000_001)}</div>`);
    await expect(
      tomorrowTheaterAdapter.getShowtimesForDate(DATE)
    ).rejects.toThrow(/unexpectedly large/);
  });
});
