import Image from "next/image";
import Link from "next/link";
import { Showings } from "@/components/Showings";
import type { ConsolidatedMovie } from "@/lib/theaters/consolidate";
import { formatRuntime } from "@/lib/theaters/dates";

export function MovieCard({
  item,
  date,
  priority = false,
}: {
  item: ConsolidatedMovie;
  /** Date the card was rendered for, passed through to the detail page. */
  date: string;
  /** Eagerly load the first poster, which is typically the LCP image. */
  priority?: boolean;
}) {
  const { movie, showings } = item;
  const runtime = formatRuntime(movie.runtimeMinutes);
  const href = `/movies/${encodeURIComponent(item.key)}?date=${date}`;

  return (
    <article className="glow-card flex flex-col overflow-hidden">
      <Link
        href={href}
        className="card-header flex items-start justify-between gap-2 hover:text-pink"
      >
        <span className="line-clamp-2 break-words">✦ {movie.title}</span>
        <span aria-hidden="true" className="shrink-0">★</span>
      </Link>

      <div className="flex flex-1 gap-4 p-4 sm:gap-5 sm:p-5">
        <Link
          href={href}
          aria-label={`Showtimes and details for ${movie.title}`}
          className="relative h-36 w-24 shrink-0 overflow-hidden rounded-lg border border-border bg-surface sm:h-44 sm:w-28"
        >
          {movie.posterUrl ? (
            <Image
              src={movie.posterUrl}
              alt={`${movie.title} poster`}
              fill
              priority={priority}
              sizes="(min-width: 640px) 112px, 96px"
              className="object-cover"
            />
          ) : (
            <span className="flex h-full items-center justify-center text-2xl text-lavender-dim">
              ✧
            </span>
          )}
        </Link>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
            {movie.rating && (
              <span className="pixel-label rounded border border-pink-dim px-1.5 py-0.5 text-[0.5rem] text-pink">
                {movie.rating}
              </span>
            )}
            {runtime && <span>{runtime}</span>}
            {movie.genres.length > 0 && <span>{movie.genres.join(", ")}</span>}
          </div>

          {movie.synopsis && (
            <p className="line-clamp-2 text-sm text-foreground/70">
              {movie.synopsis}
            </p>
          )}

          <div className="mt-auto pt-1">
            <Showings showings={showings} movieTitle={movie.title} />
          </div>
        </div>
      </div>
    </article>
  );
}
