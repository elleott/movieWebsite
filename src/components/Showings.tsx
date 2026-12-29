import type { ConsolidatedMovie } from "@/lib/theaters/consolidate";
import { formatShowtime } from "@/lib/theaters/dates";
import { formatTags, isUrgencyTag } from "@/lib/theaters/tags";
import type { Showtime } from "@/lib/theaters/types";

type Showings = ConsolidatedMovie["showings"];

/** Screen names and format/attribute tags shown once per theater. */
function showingBadges(showtimes: Showtime[]): string[] {
  return formatTags(
    showtimes.flatMap((showtime) => [showtime.screen, ...showtime.tags])
  );
}

function showtimeDetails(showtime: Showtime): string {
  return formatTags([showtime.screen, ...showtime.tags]).join(" · ");
}

/**
 * Showtimes grouped by theater, reused by the home cards and the detail page.
 * Sold-out and unticketed times render as plain text rather than dead links.
 */
export function Showings({
  showings,
  movieTitle,
}: {
  showings: Showings;
  movieTitle: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      {showings.map(({ theater, showtimes }) => {
        const badges = showingBadges(showtimes);
        return (
          <section key={theater.id}>
            <a
              href={theater.url}
              target="_blank"
              rel="noreferrer"
              title={theater.address ?? undefined}
              className="pixel-label block text-[0.5rem] text-pink hover:text-lavender"
            >
              ✦ {theater.name}
            </a>
            {theater.address && (
              <p className="mt-0.5 text-xs text-muted/80">
                {theater.address}
              </p>
            )}
            {badges.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {badges.map((badge) => (
                  <span
                    key={badge}
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                      isUrgencyTag(badge)
                        ? "border-pink-dim bg-pink/15 text-pink"
                        : "border-border bg-surface text-lavender"
                    }`}
                  >
                    {badge}
                  </span>
                ))}
              </div>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              {showtimes.map((showtime) => {
                const label = formatShowtime(showtime.startsAt);
                const details = showtimeDetails(showtime);
                if (showtime.soldOut || !showtime.ticketUrl) {
                  return (
                    <span
                      key={showtime.id}
                      title={details || undefined}
                      aria-label={
                        showtime.soldOut ? `${label} sold out` : label
                      }
                      className={`rounded-full border border-border px-3 py-1 text-sm text-muted ${
                        showtime.soldOut ? "line-through" : ""
                      }`}
                    >
                      {label}
                      {showtime.soldOut && (
                        <span className="sr-only"> sold out</span>
                      )}
                    </span>
                  );
                }
                return (
                  <a
                    key={showtime.id}
                    href={showtime.ticketUrl}
                    target="_blank"
                    rel="noreferrer"
                    title={details || undefined}
                    aria-label={`Buy tickets for ${movieTitle} at ${label} at ${theater.name}`}
                    className="pill px-3 py-1 text-sm font-bold text-pink"
                  >
                    {label}
                  </a>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
