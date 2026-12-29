import { describe, expect, it } from "vitest";
import { formatTag, formatTags, isUrgencyTag } from "../src/lib/theaters/tags";

describe("formatTag", () => {
  it("turns Boxoffice codes into readable labels", () => {
    expect(formatTag("Format.Projection.Digital")).toBe("Digital");
    expect(formatTag("Internal.Data.AlmostSoldOut")).toBe("Almost sold out");
    expect(formatTag("Format.Projection.35mm")).toBe("35mm");
    expect(formatTag("Format.Projection.DCP")).toBe("DCP");
  });

  it("uses the last namespace segment and splits camelCase", () => {
    expect(formatTag("Format.Audio.DolbyAtmos")).toBe("Dolby atmos");
    expect(formatTag("Format.Projection.4KRestoration")).toBe("4K restoration");
    expect(formatTag("Language.Subtitles")).toBe("Subtitles");
  });

  it("keeps canonical capitalization for acronyms", () => {
    expect(formatTag("Format.Projection.imax")).toBe("IMAX");
    expect(formatTag("Q&A to follow")).toBe("Q&A to follow");
  });

  it("normalizes Cinema 21 and Tomorrow Theater labels", () => {
    expect(formatTag("OPEN CAPS")).toBe("Open captions");
    expect(formatTag("35mm")).toBe("35mm");
    expect(formatTag("Drama")).toBe("Drama");
    expect(formatTag("Theater 2")).toBe("Theater 2");
  });

  it("hides unrecognized platform-internal metadata", () => {
    expect(formatTag("Internal.Data.SomeNewFlag")).toBeNull();
    expect(formatTag("")).toBeNull();
    expect(formatTag(null)).toBeNull();
    expect(formatTag(42)).toBeNull();
    expect(formatTag({ shortName: "OPEN CAPS" })).toBeNull();
  });
});

describe("formatTags", () => {
  it("dedupes labels and ignores hidden/non-string values", () => {
    expect(
      formatTags([
        "Format.Projection.Digital",
        "OPEN CAPS",
        "open captions",
        "Internal.Data.AlmostSoldOut",
        "Internal.Data.Unknown",
        "Theater 2",
        "Theater 2",
        null,
        42,
      ])
    ).toEqual([
      "Digital",
      "Open captions",
      "Almost sold out",
      "Theater 2",
    ]);
  });
});

describe("isUrgencyTag", () => {
  it("flags low-availability labels for highlighting", () => {
    expect(isUrgencyTag("Almost sold out")).toBe(true);
    expect(isUrgencyTag("Sold out")).toBe(true);
    expect(isUrgencyTag("Digital")).toBe(false);
  });
});
