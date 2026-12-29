import { DateTabs } from "@/components/DateTabs";
import { MovieCard } from "@/components/MovieCard";
import { consolidateByMovie } from "@/lib/theaters/consolidate";
import { dateRange, todayInTimeZone } from "@/lib/theaters/dates";
import {
  getConsolidatedSchedule,
  theaterAdapters,
  theaterList,
} from "@/lib/theaters/registry";

const DAYS_AHEAD = 14;

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const defaultTimeZone = theaterAdapters[0]?.theater.timeZone ?? "UTC";
  const today = todayInTimeZone(defaultTimeZone);
  const dates = dateRange(today, DAYS_AHEAD);

  const { date: requestedDate } = await searchParams;
  const candidate = Array.isArray(requestedDate) ? requestedDate[0] : requestedDate;
  const selectedDate = dates.includes(candidate ?? "")
    ? (candidate as string)
    : today;

  const schedules = await getConsolidatedSchedule(selectedDate);
  const movies = consolidateByMovie(schedules);
  const failedTheaters = schedules.filter((s) => s.error);
  const fetchedAt = schedules[0]?.fetchedAt;
  const updatedAt = fetchedAt
    ? new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
        timeZone: defaultTimeZone,
      }).format(new Date(fetchedAt))
    : null;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="terminal-h1">Local Marquee</h1>
        <p className="tagline-text">Showtimes for {theaterList()} ✦</p>
      </header>

      <DateTabs
        dates={dates}
        selectedDate={selectedDate}
        timeZone={defaultTimeZone}
      />

      {failedTheaters.length > 0 && (
        <div
          role="status"
          className="glow-card border-pink-dim/60 bg-pink/5 px-4 py-3 text-sm text-pink"
        >
          {failedTheaters.map((s) => (
            <p key={s.theater.id}>
              ✧ {s.theater.name}: {s.error}
            </p>
          ))}
        </div>
      )}

      <section className="flex flex-col gap-4">
        <h2 className="pixel-heading">★ now playing</h2>
        {movies.length === 0 ? (
          <p className="glow-card px-6 py-12 text-center text-muted">
            {failedTheaters.length === theaterAdapters.length
              ? "✧ all theater sources are temporarily unavailable. please try again shortly ♡"
              : "✧ no showtimes found for this date ♡"}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {movies.map((item, index) => (
              <MovieCard
                key={item.key}
                item={item}
                date={selectedDate}
                priority={index === 0}
              />
            ))}
          </div>
        )}
      </section>

      <footer className="mt-auto flex flex-col gap-2 border-t border-border pt-8 text-center text-xs text-muted">
        <p className="pixel-label text-muted">
          ✦ data sourced directly from each theater&apos;s website ✦
        </p>
        <p>
          {theaterAdapters.map((a, i) => (
            <span key={a.theater.id}>
              {i > 0 && " · "}
              <a
                href={a.theater.url}
                target="_blank"
                rel="noreferrer"
                className="hover:underline"
              >
                {a.theater.name}
              </a>
            </span>
          ))}
        </p>
        {updatedAt && <p>updated {updatedAt} ({defaultTimeZone}) ♡</p>}
      </footer>
    </div>
  );
}
