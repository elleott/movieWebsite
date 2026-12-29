export default function Loading() {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6">
      <div className="h-4 w-32 animate-pulse rounded bg-pink/20" />
      <div className="h-12 w-full animate-pulse rounded-full bg-surface" />
      <div className="glow-card flex flex-col gap-5 overflow-hidden">
        <div className="h-10 bg-surface/80" />
        <div className="flex gap-5 p-6">
          <div className="h-64 w-44 shrink-0 animate-pulse rounded-xl bg-lavender-dim/20" />
          <div className="flex flex-1 flex-col gap-3">
            <div className="h-8 w-2/3 animate-pulse rounded bg-lavender/20" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-lavender-dim/30" />
            <div className="h-20 w-full animate-pulse rounded bg-surface" />
          </div>
        </div>
      </div>
      <div className="glow-card h-40 animate-pulse bg-surface/60" />
    </div>
  );
}
