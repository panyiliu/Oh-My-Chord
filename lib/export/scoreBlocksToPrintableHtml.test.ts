import { describe, expect, it } from "vitest";
import { defaultStyleConfig } from "@/lib/types";
import { scoreBlocksToPrintableHtml } from "@/lib/export/scoreBlocksToPrintableHtml";

describe("scoreBlocksToPrintableHtml", () => {
  it("escapes html-sensitive characters", () => {
    const html = scoreBlocksToPrintableHtml({
      title: `a<b&"c'`,
      artist: `x>y`,
      includeMeta: true,
      paper: { kind: "A4" },
      marginsMm: { top: 10, right: 10, bottom: 10, left: 10 },
      twoColumn: false,
      twoColumnGapEm: 2,
      style: defaultStyleConfig(),
      rawText: "[V]\nC\nhello <world> & \"ok\"",
    });

    expect(html).toContain("a&lt;b&amp;&quot;c&#39;");
    expect(html).toContain("x&gt;y");
    expect(html).toContain("hello &lt;world&gt; &amp; &quot;ok&quot;");
  });

  it("includes chord lift compensation (padding-top) when line has chords", () => {
    const html = scoreBlocksToPrintableHtml({
      title: "t",
      artist: "a",
      includeMeta: false,
      paper: { kind: "A4" },
      marginsMm: { top: 10, right: 10, bottom: 10, left: 10 },
      twoColumn: false,
      twoColumnGapEm: 2,
      style: { ...defaultStyleConfig(), lyricLineHeight: 1.2 },
      rawText: "[V]\nAm\na",
    });

    expect(html).toContain(".csLine.hasChords");
    expect(html).toContain("padding-top:");
    expect(html).toContain("--chord-lift-em");
  });
});

