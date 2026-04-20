import { describe, expect, it } from "vitest";
import {
  cleanUgRawOnce,
  DEFAULT_UG_TEMPLATE,
  detectUgFormat,
  extractUgMeta,
  parseUgByTemplate,
} from "@/lib/parser/ugSourceParser";

const RAW_UG_SAMPLE = `Tabs
Courses
chords and tabs
Leaving On A Jet Plane Chords by John Denver
5,411,953 views124,803 saves85 comments
Tuning: E A D G B EKey: GCapo: No capo
[Intro]
D

[Verse 1]
       G                    C
All my bags are packed, I'm ready to go
X
footer`;

describe("ugSourceParser", () => {
  it("detects UG format from noisy source", () => {
    expect(detectUgFormat(RAW_UG_SAMPLE, DEFAULT_UG_TEMPLATE)).toBe(true);
  });

  it("extracts title/artist/key/capo from noisy source", () => {
    const meta = extractUgMeta(RAW_UG_SAMPLE, DEFAULT_UG_TEMPLATE);
    expect(meta.title).toBe("Leaving On A Jet Plane");
    expect(meta.artist).toBe("John Denver");
    expect(meta.key).toBe("G");
    expect(meta.capo).toBe(0);
  });

  it("parses Key and numeric Capo", () => {
    const raw = `Chords by Someone
Key: Am
Capo: 2
[Verse]
Am`;
    const meta = extractUgMeta(raw, DEFAULT_UG_TEMPLATE);
    expect(meta.key).toBe("Am");
    expect(meta.capo).toBe(2);
  });

  it("cleans once without rewriting core body format", () => {
    const cleaned = cleanUgRawOnce(RAW_UG_SAMPLE, DEFAULT_UG_TEMPLATE);
    expect(cleaned).toContain("[Intro]");
    expect(cleaned).toContain("       G                    C");
    expect(cleaned).not.toContain("Tabs");
    expect(cleaned).not.toContain("views");
    expect(cleaned).not.toContain("footer");
  });

  it("returns missing meta fields", () => {
    const raw = `[Verse]
Am
Hello`;
    const result = parseUgByTemplate(raw, DEFAULT_UG_TEMPLATE);
    expect(result.missingMeta).toEqual(["title", "artist", "key", "capo"]);
  });
});
