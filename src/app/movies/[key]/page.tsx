import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { DateTabs } from "@/components/DateTabs";
import { Showings } from "@/components/Showings";
import { consolidateByMovie } from "@/lib/theaters/consolidate";
import {
  dateRange,
  formatDateLabel,
  formatRuntime,
  todayInTimeZone,
} from "@/lib/theaters/dates";
import { getConsolidatedSchedule, theaterAdapters } from "@/lib/theaters/registry";

const DAYS_AHEAD = 14;

type MoviePageProps = {
  params: Promise<{ key: string }>;
  searchParams: Promise<{ date?: string | string[] }>;
};

function titleFromKey(key: string): string {
  return key
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export async function generateMetadata({
  params,
}: MoviePageProps): Promise<Metadata> {
  const { key } = await params;
  const title = titleFromKey(key);
  return {
    title: `✦ ${title} ✦ | Local Marquee`,
    description: `Showtimes and details for ${title} at local theaters.`,
  };
}

export default async function MoviePage({
  params,
  searchParams,
}: MoviePageProps) {
  const { key } = await params;
  const defaultTimeZone = theaterAdapters[0]?.theater.timeZone ?? "UTC";
  const today = todayInTimeZone(defaultTimeZone);
  const dates = dateRange(today, DAYS_AHEAD);

  const { date: requestedDate } = await searchParams;
  const candidate = Array.isArray(requestedDate) ? requestedDate[0] : requestedDate;
  const selectedDate = dates.includes(candidate ?? "")
    ? (candidate as string)
    : today;

  const schedules = await getConsolidatedSchedule(selectedDate);
  const item = consolidateByMovie(schedules).find((m) => m.key === key);
  const failedTheaters = schedules.filter((s) => s.error);
  const basePath = `/movies/${encodeURIComponent(key)}`;
  const dateLabel = formatDateLabel(selectedDate, defaultTimeZone);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6">
      <Link
        href={`/?date=${selectedDate}`}
        className="pixel-label w-fit text-[0.5rem] text-pink hover:text-lavender"
      >
        ← all showtimes
      </Link>

      <DateTabs
        dates={dates}
        selectedDate={selectedDate}
        timeZone={defaultTimeZone}
        basePath={basePath}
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

      {!item ? (
        <div className="glow-card flex flex-col items-center gap-3 p-10 text-center">
          <h1 className="pixel-heading">✧ not playing ✧</h1>
          <p className="text-sm text-muted">
            No showtimes for {titleFromKey(key)} on {dateLabel}. Pick another
            date above or browse all movies ♡
          </p>
        </div>
      ) : (
        <article className="flex flex-col gap-6">
          <div className="glow-card overflow-hidden">
            <div className="card-header">✦ {item.movie.title}</div>
            <div className="flex flex-col gap-5 p-5 sm:flex-row sm:p-6">
              <div className="relative h-64 w-44 shrink-0 overflow-hidden rounded-xl border border-border bg-surface">
                {item.movie.posterUrl ? (
                  <Image
                    src={item.movie.posterUrl}
                    alt={`${item.movie.title} poster`}
                    fill
                    priority
                    sizes="176px"
                    className="object-cover"
                  />
                ) : (
                  <span className="flex h-full items-center justify-center text-4xl text-lavender-dim">
                    ✧
                  </span>
                )}
              </div>

              <div className="flex min-w-0 flex-col gap-3">
                <h1 className="terminal-h1 terminal-h1-sm">
                  {item.movie.title}
                </h1>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                  {item.movie.rating && (
                    <span className="pixel-label rounded border border-pink-dim px-1.5 py-0.5 text-[0.5rem] text-pink">
                      {item.movie.rating}
                    </span>
                  )}
                  {formatRuntime(item.movie.runtimeMinutes) && (
                    <span>{formatRuntime(item.movie.runtimeMinutes)}</span>
                  )}
                  {item.movie.genres.length > 0 && (
                    <span>{item.movie.genres.join(", ")}</span>
                  )}
                </div>
                {item.movie.synopsis && (
                  <p className="whitespace-pre-line text-sm text-foreground/80">
                    {item.movie.synopsis}
                  </p>
                )}
                <dl className="flex flex-col gap-1 text-sm">
                  {item.movie.directors.length > 0 && (
                    <div className="flex gap-2">
                      <dt className="pixel-label w-28 shrink-0 text-[0.5rem] text-lavender">
                        {item.movie.directors.length === 1
                          ? "director"
                          : "directors"}
                      </dt>
                      <dd>{item.movie.directors.join(", ")}</dd>
                    </div>
                  )}
                  {item.movie.cast.length > 0 && (
                    <div className="flex gap-2">
                      <dt className="pixel-label w-28 shrink-0 text-[0.5rem] text-lavender">
                        cast
                      </dt>
                      <dd>{item.movie.cast.join(", ")}</dd>
                    </div>
                  )}
                </dl>
                {item.movie.trailerUrl && (
                  <a
                    href={item.movie.trailerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn mt-1 w-fit text-[0.5rem]"
                  >
                    watch trailer ✦
                  </a>
                )}
              </div>
            </div>
          </div>

          <section className="glow-card overflow-hidden">
            <h2 className="card-header">★ showtimes · {dateLabel}</h2>
            <div className="p-5 sm:p-6">
              <Showings showings={item.showings} movieTitle={item.movie.title} />
            </div>
          </section>
        </article>
      )}
    </div>
  );
}
