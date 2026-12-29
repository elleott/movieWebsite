# Local Marquee

A showtimes aggregator for independent theaters in Portland, OR. It scrapes
each theater's own site (or the public API its front-end uses), normalizes
everything into one shared data model, and groups the same movie playing at
several theaters into a single card.

Currently covers Academy Theater, The Cinemagic, Cinema 21, and Tomorrow
Theater.

## Running it

```bash
npm install
npm run dev          # http://localhost:3000
```

Other scripts: `npm run build`, `npm start`, `npm run lint`,
`npm run typecheck`, `npm test`, `npm run test:watch`.

The home page accepts `?date=YYYY-MM-DD` (one of the next 14 days in
`America/Los_Angeles`); movie detail pages live at `/movies/<key>?date=...`,
where `<key>` is the normalized title slug produced by `consolidate.ts`.

## Deployment

Live at https://marquee.ellemott.studio on Cloudflare Workers via
[vinext](https://vinext.dev/). Workers Builds deploys `main` automatically and
gives non-production branches Preview URLs.

```bash
npm run dev:vinext     # Vite dev server (port 3001)
npm run build:vinext   # build the Worker output
npm run start:vinext   # local workerd preview (port 4173)
npm run deploy:vinext  # manual deploy (CI normally does this)
```

`vite.config.ts` configures `kvDataAdapter()` for the data cache (15-minute
`fetch` revalidation); `cloudflare.config.ts` declares the Worker name, custom
domain, and the `VINEXT_KV_CACHE` binding, which `cf` provisions on first
deploy. The Workers Builds build command is intentionally empty because
`npm run deploy:vinext` builds the app itself.

## How the data pipeline works

```
src/lib/theaters/<name>-theater.ts   adapters (one per upstream source)
        ↓  MovieShowtimes[] (types.ts)
src/lib/theaters/registry.ts         fetch all in parallel + per-theater errors
        ↓  TheaterSchedule[]
src/lib/theaters/consolidate.ts      merge by title across theaters
        ↓  ConsolidatedMovie[]
src/app/page.tsx, src/app/movies/[key]/page.tsx
```

- `types.ts` is the source-agnostic contract. Adapters normalize raw upstream
  data into `Movie` / `Showtime` so the UI never knows which platform a
  showtime came from.
- `dates.ts` works with plain `YYYY-MM-DD` calendar dates and theater-local
  wall-clock timestamps (no UTC conversion for display). Only sources that
  return UTC timestamps go through `utcIsoToLocalWallClock`.
- Each adapter caches its upstream request for 15 minutes via
  `next: { revalidate }`.
- `registry.ts` gives each adapter a 10-second deadline; a failure or timeout
  is reported as `error` on that theater's schedule instead of failing the
  whole page. The home page shows a warning banner for affected theaters.

### Adding a theater

1. Create `src/lib/theaters/<name>-theater.ts` implementing `TheaterAdapter`
   from `types.ts`, exporting a `Theater` (including its IANA `timeZone`) and
   an adapter with `getShowtimesForDate(date)`.
2. Register it in `theaterAdapters` in `registry.ts`.
3. If it serves posters from a new host, add that host to
   `images.remotePatterns` in `next.config.ts` — `next/image` rejects
   unlisted hosts at runtime.
4. Add a fixture-based test in `tests/adapters.test.ts`.

Note: the date bar currently assumes every theater shares one time zone
(taken from the first adapter). Adding a theater in another zone requires
deciding how to label dates across zones first.

## Known behavior

- A movie's metadata is merged across theaters by completeness; the first
  theater's identity (id/title) is kept. Original titles and remakes are
  disambiguated by release year when both are present.
- Sold-out status is only available from Cinema 21; other adapters report
  `soldOut: false` because their sources don't expose it.
- Upstream sites are third-party and can change without notice. The fixture
  tests cover the parsing shapes that were live when the adapters were
  written; if a theater stops appearing, check its adapter first.
- Cinema 21's `attributes` are sometimes strings and sometimes objects like
  `{ shortName, description }`; `normalizeTags` flattens them so `tags` is
  always `string[]`.
- Adapters keep raw source tags, but the UI renders them through
  `src/lib/theaters/tags.ts`: known codes get friendly labels
  (`Format.Projection.Digital` → "Digital", `Internal.Data.AlmostSoldOut` →
  "Almost sold out", `OPEN CAPS` → "Open captions"), unknown dotted codes fall
  back to their last segment with camelCase split, and unrecognized
  `Internal.*` bookkeeping is hidden. Low-availability badges are highlighted
  in amber.

## Visual style

Matches the `personalWebsite` project: deep-purple palette (`#1a0a2e` bg,
`#ff69b4` pink, `#c9a0ff` lavender, `#a8ffdc` mint), `Press Start 2P` pixel
headings and `Nunito` body (loaded via `next/font/google` in `layout.tsx`),
gradient card headers, glow-on-hover cards/pills, subtle scanlines, and a
sparkle cursor trail (`src/components/SparkleCursor.tsx`). The home header is
just the page title + description (no terminal-window hero).

`globals.css` holds the palette and the reusable CSS primitives (`.glow-card`,
`.pill`, `.btn`, `.terminal-h1`, `.pixel-heading`, `.pixel-label`,
`.card-header`, `.date-pill`); Tailwind utilities are mapped to the same colors
via `@theme inline`. The `.dark` class on `<html>` with `@custom-variant dark`
makes the site dark-only and keeps `dark:` utilities deterministic. Scanlines
are a background texture (below page content) so opaque movie posters stay
clean; the date bar has vertical padding so the tab hover lift isn't clipped,
and date pills use no glow (a scroll container would clip it at the edges).
Sparkles and the hidden native cursor are disabled for reduced motion / touch
pointers.

## Security / dependency audit

`npm audit` currently reports 9 entries (8 high, 1 moderate, **0 critical**),
all in **`cheerio@1.2.0`'s parser tree** (`domutils`, `parse5`, `css-what`,
`htmlparser2`, `cheerio-select`, `css-select`, and the `parse5-*` adapters).
They are quadratic-time CPU / stack-exhaustion DoS advisories on deeply nested
HTML, with no non-breaking fix: Cheerio pins older majors of all of them and
`1.2.0` is the latest release. npm's suggested "fix" is a downgrade to
`cheerio@0.22.0`, which is API-incompatible, so we don't take it.

Mitigation in `tomorrow-theater.ts`: `assertSafeHtml` bounds the response to
1 MB, 20k tags, and 100 levels of nesting before `cheerio.load()` is called
(and the fetch is checked against `content-length` first). A rejected document
becomes a per-theater warning banner via `registry.ts` rather than blocking the
event loop. Note that a synchronous parse would block the event loop, so the
registry's 10-second timeout is *not* sufficient protection on its own.

If Cheerio releases a version built on the fixed majors (`domutils@4.1.2`,
`parse5@8.1.1`, `css-what@8.1.0`, `htmlparser2@12`), upgrade and remove the
guards (or keep them as defense in depth). Run `npm audit` after any
dependency change.
