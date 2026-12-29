/**
 * Humanizes the platform-specific tag codes used by theater sources.
 *
 * Boxoffice (Academy Theater) uses dotted namespaces such as
 * "Format.Projection.Digital" and "Internal.Data.AlmostSoldOut"; Cinema 21
 * uses short labels like "OPEN CAPS"; Tomorrow Theater uses plain genre pills.
 * Adapters keep the raw values (they're source data); this module is only
 * used at render time so the same tag looks the same everywhere.
 */

/** Exact overrides for codes whose last segment doesn't read well alone. */
const KNOWN_LABELS: Record<string, string> = {
  "format.projection.digital": "Digital",
  "format.projection.dcp": "DCP",
  "format.projection.35mm": "35mm",
  "format.projection.70mm": "70mm",
  "format.projection.16mm": "16mm",
  "format.projection.imax": "IMAX",
  "format.projection.4k": "4K",
  "format.audio.dolby": "Dolby",
  "internal.data.almostsoldout": "Almost sold out",
  "internal.data.soldout": "Sold out",
  "open caps": "Open captions",
  "open captions": "Open captions",
  "closed caps": "Closed captions",
};

/** Words that should keep their canonical capitalization. */
const ACRONYMS: Record<string, string> = {
  "4k": "4K",
  "8k": "8K",
  "35mm": "35mm",
  "70mm": "70mm",
  "16mm": "16mm",
  dcp: "DCP",
  hdr: "HDR",
  sdr: "SDR",
  imax: "IMAX",
  "q&a": "Q&A",
  cc: "CC",
};

function splitWords(value: string): string[] {
  return value
    // ACRONYMCase first so "4KRestoration" stays "4K Restoration", not "4 K".
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/([a-z0-9])([A-Z][a-z])/g, "$1 $2")
    .replace(/[._\-/]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * Returns a display label, or null for tags that shouldn't be shown at all
 * (unrecognized platform-internal metadata).
 */
export function formatTag(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw) return null;

  const key = raw.toLowerCase();
  const known = KNOWN_LABELS[key];
  if (known) return known;
  // Internal.* codes are bookkeeping, not something a moviegoer cares about.
  if (key.startsWith("internal.")) return null;

  const segments = raw.split(".").filter(Boolean);
  const candidate = segments.length > 1 ? segments[segments.length - 1] : raw;
  const words = splitWords(candidate);
  if (words.length === 0) return null;

  return words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (ACRONYMS[lower]) return ACRONYMS[lower];
      if (index === 0) return lower.charAt(0).toUpperCase() + lower.slice(1);
      return lower;
    })
    .join(" ");
}

/** Unique, human-readable labels for a list of screens/tags. */
export function formatTags(values: unknown[]): string[] {
  const labels = new Map<string, string>();
  for (const value of values) {
    const label = formatTag(value);
    if (label) labels.set(label.toLowerCase(), label);
  }
  return Array.from(labels.values());
}

/** Badges worth highlighting as a nudge to buy soon. */
export function isUrgencyTag(label: string): boolean {
  return /sold out|almost sold|low availability|few seats/i.test(label);
}
