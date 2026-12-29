import * as cheerio from "cheerio";
import type { Movie, MovieShowtimes, Showtime, Theater, TheaterAdapter } from "./types";

/**
 * Tomorrow Theater (Portland, OR) runs on "Filmbot", a WordPress-based cinema
 * platform. Unlike the other adapters, Filmbot server-renders the full
 * upcoming schedule (spanning months) directly into the "coming soon" page's
 * HTML - there's no JSON API to call, so we fetch that page once and parse
 * it with Cheerio instead.
 *
 * Each distinct screening (even repeats of the same title) gets its own
 * "show" block with exactly one date/time, so no de-duplication across
 * dates is needed - we just filter blocks down to the requested date.
 */

const COMING_SOON_URL = "https://tomorrowtheater.org/coming-soon/";
const REVALIDATE_SECONDS = 15 * 60;

/**
 * cheerio@1.2.0 pulls in parser versions with known quadratic-time / stack
 * exhaustion issues on deeply nested HTML (domutils, parse5, css-what). The
 * coming-soon page is third-party content we don't control, so bound it before
 * handing it to cheerio. A rejected document surfaces as a per-theater warning
 * in the registry instead of blocking the event loop for the whole page.
 */
// The live coming-soon page is ~550k characters, ~7k tags and peaks around
// 120 levels of nesting; these limits leave roughly 3-4x headroom.
const MAX_HTML_LENGTH = 2_000_000; // characters
const MAX_TAG_COUNT = 30_000;
const MAX_NESTING_DEPTH = 400;
const VOID_TAGS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input",
  "link", "meta", "param", "source", "track", "wbr",
]);

export const tomorrowTheater: Theater = {
  id: "tomorrow-theater",
  name: "Tomorrow Theater",
  address: "3530 SE Division St, Portland, OR 97202",
  url: "https://tomorrowtheater.org",
  timeZone: "America/Los_Angeles",
};

/** Parses "4:00 pm" / "11:59 pm" into 24-hour { hour, minute }. */
function parseTime12h(time: string): { hour: number; minute: number } | null {
  const match = /(\d{1,2}):(\d{2})\s*(am|pm)/i.exec(time.trim());
  if (!match) return null;

  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = match[3].toLowerCase();
  if (period === "pm" && hour !== 12) hour += 12;
  if (period === "am" && hour === 12) hour = 0;
  return { hour, minute };
}

/**
 * Filmbot's `data-date` timestamps land at 3am Pacific on the calendar day
 * the showing belongs to (the same "movie day" cutoff convention other
 * cinema platforms use). We only need the calendar date portion from it.
 */
function calendarDateFromUnixSeconds(unixSeconds: number, timeZone: string): string {
  const date = new Date(unixSeconds * 1000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function cleanSynopsis(rawText: string): string | null {
  const text = rawText.replace(/\s+/g, " ").trim();
  const withoutTicketsLead = text.replace(/^Tickets:?\s*[^.]*\.\s*/i, "");
  const cleaned = withoutTicketsLead.trim();
  return cleaned.length > 0 ? cleaned : null;
}

/** Rejects documents that could trigger pathological parser behavior. */
function assertSafeHtml(html: string): void {
  if (html.length > MAX_HTML_LENGTH) {
    throw new Error("Tomorrow Theater page is unexpectedly large");
  }

  let depth = 0;
  let tagCount = 0;
  const tags = /<\/?([a-z][a-z0-9-]*)\b[^>]*>/gi;
  for (const match of html.matchAll(tags)) {
    if (++tagCount > MAX_TAG_COUNT) {
      throw new Error("Tomorrow Theater page has too many elements");
    }
    const raw = match[0];
    if (raw.startsWith("</")) {
      depth = Math.max(0, depth - 1);
    } else if (!VOID_TAGS.has(match[1].toLowerCase()) && !raw.endsWith("/>")) {
      if (++depth > MAX_NESTING_DEPTH) {
        throw new Error("Tomorrow Theater page is too deeply nested");
      }
    }
  }
}

async function getShowtimesForDate(date: string): Promise<MovieShowtimes[]> {
  const res = await fetch(COMING_SOON_URL, {
    headers: { accept: "text/html" },
    next: { revalidate: REVALIDATE_SECONDS },
  });

  if (!res.ok) {
    throw new Error(`Tomorrow Theater request failed (${res.status})`);
  }

  const declaredLength = Number(res.headers?.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_HTML_LENGTH) {
    throw new Error("Tomorrow Theater page is unexpectedly large");
  }

  const html = await res.text();
  assertSafeHtml(html);
  const $ = cheerio.load(html);

  const results: MovieShowtimes[] = [];

  $(".show-details").each((_, el) => {
    const $show = $(el);

    const titleEl = $show.find(".show-title a.title").first();
    const title = titleEl.text().trim();
    if (!title) return;

    const showtimes: Showtime[] = [];
    $show.find("li[data-date] [data-showtime_id]").each((_, timeEl) => {
      const $time = $(timeEl);
      const $li = $time.closest("li[data-date]");
      const unixSeconds = Number($li.attr("data-date"));
      if (!Number.isFinite(unixSeconds)) return;

      const showtimeDate = calendarDateFromUnixSeconds(unixSeconds, tomorrowTheater.timeZone);
      if (showtimeDate !== date) return;

      const timeText = $time
        .clone()
        .children(".extra")
        .remove()
        .end()
        .text()
        .trim();
      const parsed = parseTime12h(timeText);
      if (!parsed) return;

      const hh = String(parsed.hour).padStart(2, "0");
      const mm = String(parsed.minute).padStart(2, "0");
      const showtimeId = $time.attr("data-showtime_id") ?? `${date}-${timeText}`;
      const ticketUrl = $time.attr("href") || null;

      showtimes.push({
        id: showtimeId,
        startsAt: `${date}T${hh}:${mm}:00`,
        screen: null,
        ticketUrl,
        tags: [],
        soldOut: false,
      });
    });

    if (showtimes.length === 0) return;
    showtimes.sort((a, b) => a.startsAt.localeCompare(b.startsAt));

    const runtimeText = $show.find(".show-specs").first().text();
    const runtimeMatch = /(\d+)\s*min/i.exec(runtimeText);
    const runtimeMinutes = runtimeMatch ? Number(runtimeMatch[1]) : null;

    const posterUrl = $show.find(".show-poster img").first().attr("src") ?? null;
    const synopsis = cleanSynopsis($show.find(".show-content").first().text());
    const genres = $show
      .find(".pill-container a.pill")
      .map((_, pillEl) => $(pillEl).text().trim())
      .get()
      .filter(Boolean);

    const showId =
      $show.find("[data-show-id]").first().attr("data-show-id") ??
      $show.attr("data-show-id") ??
      title;

    const movie: Movie = {
      id: `${tomorrowTheater.id}:${showId}`,
      title,
      synopsis,
      posterUrl,
      runtimeMinutes,
      genres,
      rating: null,
      cast: [],
      directors: [],
      trailerUrl: null,
    };

    results.push({ movie, showtimes });
  });

  results.sort((a, b) => a.movie.title.localeCompare(b.movie.title));
  return results;
}

export const tomorrowTheaterAdapter: TheaterAdapter = {
  theater: tomorrowTheater,
  getShowtimesForDate,
};
