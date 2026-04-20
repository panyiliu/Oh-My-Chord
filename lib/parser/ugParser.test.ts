import { describe, expect, it } from "vitest";
import { parseUgText, pairChordLyric } from "@/lib/parser/ugParser";

describe("pairChordLyric", () => {
  it("maps chords to character columns", () => {
    const line = pairChordLyric("Am    G      C", "Amazing grace how sweet");
    expect(line.lyric).toBe("Amazing grace how sweet");
    expect(line.chordSourceLine).toBe("Am    G      C");
    expect(line.chords.map((c) => [c.chord, c.charIndex])).toEqual([
      ["Am", 0],
      ["G", 6],
      ["C", 13],
    ]);
  });

  it("records chordSourceLine for mixed valid / invalid tokens", () => {
    const line = pairChordLyric("Am  xx  G", "Hello");
    expect(line.chordSourceLine).toBe("Am  xx  G");
    expect(line.chords.map((c) => c.chord)).toEqual(["Am", "G"]);
  });
});

describe("parseUgText", () => {
  it("parses section headers and chord rows", () => {
    const raw = `Amazing Song
Some Artist

[Intro]

Am    G
Hello world

[Chorus]
C       F
La la la
`;
    const p = parseUgText(raw);
    expect(p.title).toBe("未命名");
    expect(p.artist).toBe("");
    expect(p.sections.length).toBe(3);
    expect(p.sections[0].label).toBe("");
    expect(p.sections[1].label).toBe("Intro");
    expect(p.sections[1].lines[0].chords.map((c) => c.chord)).toEqual(["Am", "G"]);
    expect(p.sections[2].lines[0].lyric.trim()).toBe("La la la");
  });

  it("parses Title:/Artist: metadata", () => {
    const raw = `Title: T1
Artist: A1
Key: C

[Verse]
Am
Sing
`;
    const p = parseUgText(raw);
    expect(p.title).toBe("T1");
    expect(p.artist).toBe("A1");
    expect(p.key).toBe("C");
  });

  it("parses C(add9), G5, Dsus, D/F#, C2 on chord rows", () => {
    const raw = `[Verse]
   G/B     C(add9)   D       G5
As morning dawns and evening fades
       D   Em7   G5
Your Name    is a strong
   C2
tower
         G/B  C(add9)  D/F#  G5
But Your Name
`;
    const p = parseUgText(raw);
    const verse = p.sections.find((s) => s.label === "Verse");
    expect(verse).toBeDefined();
    const lines = verse!.lines;
    expect(lines[0].chords.map((c) => c.chord)).toEqual([
      "G/B",
      "C(add9)",
      "D",
      "G5",
    ]);
    expect(lines[1].chords.map((c) => c.chord)).toEqual(["D", "Em7", "G5"]);
    expect(lines[2].chords.map((c) => c.chord)).toEqual(["C2"]);
    expect(lines[3].chords.map((c) => c.chord)).toEqual([
      "G/B",
      "C(add9)",
      "D/F#",
      "G5",
    ]);
  });

  it("does not pair chord row with parenthetical annotation line", () => {
    const raw = `[Chorus]
      D  Em7    G5

(3rd ending)
      G/B                C2
Cause nothing
`;
    const p = parseUgText(raw);
    const chorus = p.sections.find((s) => s.label === "Chorus");
    expect(chorus).toBeDefined();
    const lines = chorus!.lines;
    expect(lines[0].chords.map((c) => c.chord)).toEqual(["D", "Em7", "G5"]);
    expect(lines[0].lyric.trim()).toBe("");
    expect(lines[1].lyric.trim()).toBe("(3rd ending)");
    expect(lines[1].chords).toEqual([]);
    expect(lines[2].chords.map((c) => c.chord)).toEqual(["G/B", "C2"]);
  });

  it("merges short lyric continuation after chord+lyric pair", () => {
    const raw = `[Verse]
   G/B     C(add9)    D
Lord, give us strength to live for
You
Em7 C(add9) D       G5
and glorify Your Name
`;
    const p = parseUgText(raw);
    const v = p.sections.find((s) => s.label === "Verse");
    expect(v!.lines.length).toBe(2);
    expect(v!.lines[0].lyric.trim()).toBe(
      "Lord, give us strength to live for You",
    );
    expect(v!.lines[0].chords.map((c) => c.chord)).toEqual([
      "G/B",
      "C(add9)",
      "D",
    ]);
    expect(v!.lines[1].chords.map((c) => c.chord)).toEqual([
      "Em7",
      "C(add9)",
      "D",
      "G5",
    ]);
  });

  it("keeps horizontal charIndex on chord-only row (no lyric line below)", () => {
    const raw = `[Intro]
G/B  C(add9) D/F#  G5  G/B  C(add9) D/F#  G5
`;
    const p = parseUgText(raw);
    const intro = p.sections.find((s) => s.label === "Intro");
    expect(intro!.lines).toHaveLength(1);
    const line = intro!.lines[0]!;
    expect(line.lyric.trim()).toBe("");
    expect(line.chords.map((c) => c.chord)).toEqual([
      "G/B",
      "C(add9)",
      "D/F#",
      "G5",
      "G/B",
      "C(add9)",
      "D/F#",
      "G5",
    ]);
    const idx = line.chords.map((c) => c.charIndex);
    expect(new Set(idx).size).toBe(idx.length);
    for (let i = 1; i < idx.length; i++) {
      expect(idx[i]).toBeGreaterThan(idx[i - 1]!);
    }
  });

  it("parses instrumental chord rows with D(add4) and Asus", () => {
    const raw = `[Instrumental]
Em7 D(add4) Asus A Em7 D(add4) Asus
 A C(add9)
`;
    const p = parseUgText(raw);
    const s = p.sections.find((x) => x.label === "Instrumental");
    expect(s!.lines[0].chords.map((c) => c.chord)).toEqual([
      "Em7",
      "D(add4)",
      "Asus",
      "A",
      "Em7",
      "D(add4)",
      "Asus",
    ]);
    expect(s!.lines[1].chords.map((c) => c.chord)).toEqual(["A", "C(add9)"]);
  });

  it("does not treat first line as title", () => {
    const raw = `[Verse]
Am
Hello
`;
    const p = parseUgText(raw);
    expect(p.title).toBe("未命名");
    expect(p.artist).toBe("");
    expect(p.sections[0]?.label).toBe("Verse");
  });

  it("does not inject default Chinese 主歌 when no section header", () => {
    const raw = `Am
Hello line
`;
    const p = parseUgText(raw);
    expect(p.sections.length).toBe(1);
    expect(p.sections[0]!.label).toBe("");
    expect(p.sections[0]!.lines.length).toBeGreaterThan(0);
  });

  it("empty raw yields no sections", () => {
    expect(parseUgText("").sections).toEqual([]);
  });

  it("still reads Title and Artist lines", () => {
    const raw = `Title: T2
Artist: A2

[Chorus]
C
La
`;
    const p = parseUgText(raw);
    expect(p.title).toBe("T2");
    expect(p.artist).toBe("A2");
  });
});
