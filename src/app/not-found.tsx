import Link from "next/link";

export default function NotFound() {
  return (
    <div className="glow-card mx-auto flex w-full max-w-xl flex-1 flex-col items-start gap-4 p-10">
      <h1 className="pixel-heading">✧ page not found ✧</h1>
      <p className="text-sm text-muted">
        That page doesn&apos;t exist. Today&apos;s showtimes are a good place to
        start ♡
      </p>
      <Link href="/" className="btn mt-2">
        all showtimes ✦
      </Link>
    </div>
  );
}
