export default function Loading() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-3">
        <div className="h-8 w-72 max-w-full animate-pulse rounded bg-lavender/20" />
        <div className="h-5 w-80 max-w-full animate-pulse rounded bg-pink/20" />
      </div>
      <div className="h-12 w-full animate-pulse rounded-full bg-surface" />
      <div className="h-6 w-56 animate-pulse rounded bg-pink/20" />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="glow-card h-64 animate-pulse border-border bg-surface/60"
          />
        ))}
      </div>
    </div>
  );
}
