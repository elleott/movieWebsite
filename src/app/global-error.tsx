"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          background: "#1a0a2e",
          color: "#f0d6ff",
          fontFamily: "Nunito, system-ui, sans-serif",
          padding: "4rem",
          lineHeight: 1.8,
        }}
      >
        <h1 style={{ color: "#ff69b4", letterSpacing: 2 }}>
          ✧ something broke ✧
        </h1>
        <p style={{ color: "#9b6fd4" }}>
          Local Marquee couldn&apos;t load. Please try again ♡
        </p>
        {error.digest && (
          <p style={{ color: "#9b6fd4", fontSize: "0.8rem" }}>
            error: {error.digest}
          </p>
        )}
        <button
          type="button"
          onClick={reset}
          style={{
            background: "linear-gradient(135deg, #ff69b4, #c9a0ff)",
            color: "#1a0a2e",
            border: "none",
            borderRadius: 999,
            padding: "12px 22px",
            fontWeight: 800,
          }}
        >
          try again ✦
        </button>
      </body>
    </html>
  );
}
