"use client";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="glow-card mx-auto flex w-full max-w-xl flex-1 flex-col items-start gap-4 p-10">
      <h1 className="pixel-heading">✧ couldn&apos;t load showtimes ✧</h1>
      <p className="text-sm text-muted">
        Something went wrong while gathering the schedule. Please try again ♡
      </p>
      {error.digest && (
        <p className="text-xs text-lavender-dim">error: {error.digest}</p>
      )}
      <button type="button" onClick={reset} className="btn mt-2">
        try again ✦
      </button>
    </div>
  );
}
