/* @vitest-environment jsdom */
import { describe, expect, it } from "vitest";
import {
  buildLayoutBlocks,
  normalizeBlockForColumnStart,
  resolveLayoutGeometry,
  runLayout,
  splitCmdaeTokens,
  type LayoutBlock,
} from "@/lib/layout/layoutEngine";
import type { LayoutUnit, UgToken } from "@/lib/layout/ugTypes";
import { recognizeUnits } from "@/lib/parser/recognizeUnits";

const measure = (s: string) => s.length;

function textToTokens(text: string, tokenType: "chord" | "text"): UgToken[] {
  if (!text) return [];
  const out: UgToken[] = [];
  let i = 0;
  while (i < text.length) {
    if (text[i] === " ") {
      let j = i + 1;
      while (j < text.length && text[j] === " ") j++;
      out.push({ type: "space", value: text.slice(i, j) });
      i = j;
      continue;
    }
    let j = i + 1;
    while (j < text.length && text[j] !== " ") j++;
    out.push({ type: tokenType, value: text.slice(i, j) } as UgToken);
    i = j;
  }
  return out;
}

describe("splitCmdaeTokens", () => {
  it("preserves spacer behavior for chord-only lines", () => {
    const chord = "G                  B";
    const lyric = "                    ";
    const fragments = splitCmdaeTokens(
      textToTokens(chord, "chord"),
      textToTokens(lyric, "text"),
      8,
      measure,
      measure,
    );

    const mergedChord = fragments.map((f) => f.chordTokens.map((t) => t.value).join("")).join("");
    const mergedLyric = fragments.map((f) => f.lyricTokens.map((t) => t.value).join("")).join("");
    expect(mergedChord.replace(/\s+/g, "")).toBe("GB");
    expect(mergedLyric.trim().length).toBe(0);
    expect(mergedLyric.length).toBeGreaterThan(0);
  });

  it("does not create pure blank fragments for non-empty lyric lines", () => {
    const chord = "                     G                              B";
    const lyric = "When you were here before, couldn't look you in the eyes";
    const fragments = splitCmdaeTokens(
      textToTokens(chord, "chord"),
      textToTokens(lyric, "text"),
      40,
      measure,
      measure,
    );

    expect(fragments.length).toBeGreaterThan(1);
    for (const f of fragments) {
      const c = f.chordTokens.map((t) => t.value).join("");
      const l = f.lyricTokens.map((t) => t.value).join("");
      expect(!(c.trim().length === 0 && l.trim().length === 0)).toBe(true);
      expect(Math.max(c.length, l.length)).toBeLessThanOrEqual(40);
    }
  });

  it("keeps chord-only rows without synthetic lyric spaces in double mode", () => {
    const chord = "G  G/D  x4";
    const lyric = "";
    const fragments = splitCmdaeTokens(
      textToTokens(chord, "chord"),
      textToTokens(lyric, "text"),
      6,
      measure,
      measure,
    );
    expect(fragments.length).toBeGreaterThan(1);
    for (const f of fragments) {
      const chordRow = f.chordTokens.map((t) => t.value).join("");
      const lyricRow = f.lyricTokens.map((t) => t.value).join("");
      expect(chordRow.trim().length).toBeGreaterThan(0);
      expect(lyricRow).toBe("");
    }
  });
});

function unit(kind: LayoutUnit["unit"]["kind"], height = 10): LayoutUnit {
  if (kind === "sectionTitle") {
    return {
      unit: { kind: "sectionTitle", title: "[Verse 1]" },
      fragments: [{ chordTokens: [], lyricTokens: [] }],
      measuredHeight: height,
    };
  }
  if (kind === "emptyLine") {
    return {
      unit: { kind: "emptyLine" },
      fragments: [{ chordTokens: [], lyricTokens: [] }],
      measuredHeight: height,
    };
  }
  return {
    unit: { kind: "CMdAe", chordLine: [], lyricLine: [] },
    fragments: [{ chordTokens: [], lyricTokens: [] }],
    measuredHeight: height,
  };
}

describe("double column section blocks", () => {
  it("binds separator empty lines to following section block", () => {
    const units: LayoutUnit[] = [
      unit("sectionTitle"),
      unit("CMdAe"),
      unit("emptyLine"),
      unit("sectionTitle"),
      unit("CMdAe"),
    ];
    const blocks = buildLayoutBlocks(units);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]!.kind).toBe("section");
    expect(blocks[1]!.kind).toBe("section");
    expect(blocks[1]!.units[0]!.unit.kind).toBe("emptyLine");
    expect(blocks[1]!.units[1]!.unit.kind).toBe("sectionTitle");
  });

  it("drops section-leading separator at fresh column start", () => {
    const block: LayoutBlock = {
      kind: "section",
      units: [unit("emptyLine"), unit("emptyLine"), unit("sectionTitle"), unit("CMdAe")],
    };
    const normalized = normalizeBlockForColumnStart(block, true);
    expect(normalized[0]!.unit.kind).toBe("sectionTitle");
    expect(normalized.some((u) => u.unit.kind === "emptyLine")).toBe(false);
    const unchanged = normalizeBlockForColumnStart(block, false);
    expect(unchanged[0]!.unit.kind).toBe("emptyLine");
  });
});

const countryRoadsSample = `Take Me Home, Country Roads
by John Denver

Capo 2


[Intro]
G  G/D  x4

[Verse 1]
G              Em             D                       C          G
  Almost Heaven, West Virginia, Blue Ridge Mountains, Shenandoah River.
G                    Em                    D                           C
  Life is old there, older than the trees, younger than the mountains, growin'
         G
like a breeze.

[Chorus]
        G              D            Em        C
Country Roads, take me home, to the place I belong
        G               D             C             G
West Virginia, mountain mama, take me home, country roads.
`;

const leavingJetPlaneVariantSample = `Take Me Home, Country Roads
by John Denver02大V大V

Capo 2

[Verse 1]
G              Em             D                       C          G
  Almost Heaven, West Virginia, Blue Ridge Mountains, Shenandoah River.
G                    Em                    D                           C
  Life is old there, older than the trees, younger than the mountains, growin'
         G
like a breeze.

[Intro]
G  G/D  x4

[Verse 2]
G               Em                 D               C                G
 All my memories  gather 'round her, miner's lady, stranger to blue water.
G                 Em                  D                         C              G
  Dark and dusty, painted on the sky, misty taste of moonshine, teardrop in my eye.

[Chorus]
        G              D            Em        C
Country Roads, take me home, to the place I belong
        G               D             C             G
West Virginia, mountain mama, take me home, country roads.
`;

function signatureFromPages(pages: ReturnType<typeof runLayout>): string[] {
  return pages.map((p) =>
    JSON.stringify({
      left: p.left.map((u) =>
        u.unit.kind === "sectionTitle" ? `${u.unit.kind}:${u.unit.title}` : u.unit.kind,
      ),
      right: p.right.map((u) =>
        u.unit.kind === "sectionTitle" ? `${u.unit.kind}:${u.unit.title}` : u.unit.kind,
      ),
    }),
  );
}

function gapBeforeTitleInColumn(
  column: LayoutUnit[],
  title: string,
): number | null {
  for (let i = 0; i < column.length; i++) {
    const u = column[i]!;
    if (u.unit.kind !== "sectionTitle") continue;
    if (u.unit.title !== title) continue;
    let gap = 0;
    let j = i - 1;
    while (j >= 0 && column[j]!.unit.kind === "emptyLine") {
      gap++;
      j--;
    }
    return gap;
  }
  return null;
}

describe("country roads layout invariants", () => {
  const units = recognizeUnits(countryRoadsSample);
  const base = {
    units,
    pageHeight: 1100,
    pageWidth: 794,
    pagePadding: 45,
    columnGap: 30,
    measure: measure,
    measureChord: measure,
    enablePagination: true,
    firstPageReservedHeight: 80,
  } as const;

  it("single -> double -> single remains stable", () => {
    const singleA = runLayout({ ...base, mode: "single" });
    runLayout({ ...base, mode: "double" });
    const singleB = runLayout({ ...base, mode: "single" });
    expect(signatureFromPages(singleA)).toEqual(signatureFromPages(singleB));
  });

  it("Intro -> Verse1 gap does not inflate in double mode", () => {
    const single = runLayout({ ...base, mode: "single" });
    const double = runLayout({ ...base, mode: "double" });
    const singleGap =
      gapBeforeTitleInColumn(single[0]?.left ?? [], "[Verse 1]") ??
      gapBeforeTitleInColumn(single[0]?.right ?? [], "[Verse 1]");
    const doubleGap =
      gapBeforeTitleInColumn(double[0]?.left ?? [], "[Verse 1]") ??
      gapBeforeTitleInColumn(double[0]?.right ?? [], "[Verse 1]");
    expect(singleGap).not.toBeNull();
    expect(doubleGap).not.toBeNull();
    expect(doubleGap).toBe(singleGap);
  });

  it("preserves document-leading empty lines when switching to double", () => {
    const sample = `


[Chorus]
G      D
line one
`;
    const unitsWithLeadingEmpty = recognizeUnits(sample);
    const baseLocal = {
      units: unitsWithLeadingEmpty,
      pageHeight: 1100,
      pageWidth: 794,
      pagePadding: 45,
      columnGap: 30,
      measure: measure,
      measureChord: measure,
      enablePagination: true,
      firstPageReservedHeight: 80,
    } as const;

    const single = runLayout({ ...baseLocal, mode: "single" });
    const double = runLayout({ ...baseLocal, mode: "double" });
    const singleLeadingEmpty = single[0]?.left.findIndex((u) => u.unit.kind !== "emptyLine") ?? -1;
    const doubleLeadingEmpty = double[0]?.left.findIndex((u) => u.unit.kind !== "emptyLine") ?? -1;
    expect(singleLeadingEmpty).toBeGreaterThan(0);
    expect(doubleLeadingEmpty).toBe(singleLeadingEmpty);
  });

  it("double-column fragments stay within computed column width", () => {
    const pageWidth = 794;
    const pagePadding = 45;
    const columnGap = 30;
    const { columnWidth } = resolveLayoutGeometry({
      mode: "double",
      pageWidth,
      pagePadding,
      columnGap,
    });
    const pages = runLayout({
      ...base,
      mode: "double",
      pageWidth,
      pagePadding,
      columnGap,
    });
    for (const page of pages) {
      for (const column of [page.left, page.right]) {
        for (const u of column) {
          if (u.unit.kind !== "CMdAe") continue;
          for (const frag of u.fragments) {
            const chordText = frag.chordTokens.map((t) => t.value).join("");
            const lyricText = frag.lyricTokens.map((t) => t.value).join("");
            expect(Math.max(chordText.length, lyricText.length)).toBeLessThanOrEqual(
              Math.ceil(columnWidth),
            );
          }
        }
      }
    }
  });

  it("single-column fragments stay within computed content width", () => {
    const pageWidth = 794;
    const pagePadding = 45;
    const columnGap = 30;
    const { columnWidth } = resolveLayoutGeometry({
      mode: "single",
      pageWidth,
      pagePadding,
      columnGap,
    });
    const pages = runLayout({
      ...base,
      mode: "single",
      pageWidth,
      pagePadding,
      columnGap,
    });
    for (const page of pages) {
      for (const u of page.left) {
        if (u.unit.kind !== "CMdAe") continue;
        for (const frag of u.fragments) {
          const chordText = frag.chordTokens.map((t) => t.value).join("");
          const lyricText = frag.lyricTokens.map((t) => t.value).join("");
          expect(Math.max(chordText.length, lyricText.length)).toBeLessThanOrEqual(
            Math.ceil(columnWidth),
          );
        }
      }
      expect(page.right.length).toBe(0);
    }
  });
});

describe("leaving jet plane variant layout invariants", () => {
  const units = recognizeUnits(leavingJetPlaneVariantSample);
  const base = {
    units,
    pageHeight: 1100,
    pageWidth: 794,
    pagePadding: 45,
    columnGap: 30,
    measure: measure,
    measureChord: measure,
    enablePagination: true,
    firstPageReservedHeight: 80,
  } as const;

  it("single and double modes keep CMdAe fragments inside their column widths", () => {
    const singleGeometry = resolveLayoutGeometry({
      mode: "single",
      pageWidth: base.pageWidth,
      pagePadding: base.pagePadding,
      columnGap: base.columnGap,
    });
    const doubleGeometry = resolveLayoutGeometry({
      mode: "double",
      pageWidth: base.pageWidth,
      pagePadding: base.pagePadding,
      columnGap: base.columnGap,
    });
    const singlePages = runLayout({ ...base, mode: "single" });
    const doublePages = runLayout({ ...base, mode: "double" });

    for (const page of singlePages) {
      for (const u of page.left) {
        if (u.unit.kind !== "CMdAe") continue;
        for (const frag of u.fragments) {
          const chordText = frag.chordTokens.map((t) => t.value).join("");
          const lyricText = frag.lyricTokens.map((t) => t.value).join("");
          expect(Math.max(chordText.length, lyricText.length)).toBeLessThanOrEqual(
            Math.ceil(singleGeometry.columnWidth),
          );
        }
      }
    }

    for (const page of doublePages) {
      for (const column of [page.left, page.right]) {
        for (const u of column) {
          if (u.unit.kind !== "CMdAe") continue;
          for (const frag of u.fragments) {
            const chordText = frag.chordTokens.map((t) => t.value).join("");
            const lyricText = frag.lyricTokens.map((t) => t.value).join("");
            expect(Math.max(chordText.length, lyricText.length)).toBeLessThanOrEqual(
              Math.ceil(doubleGeometry.columnWidth),
            );
          }
        }
      }
    }
  });
});

describe("single-column overflow redline guard", () => {
  it("splits oversized single-column cmdae lines to stay within column width", () => {
    const raw = `[Verse]
C
SupercalifragilisticexpialidociousSupercalifragilisticexpialidocious
`;
    const units = recognizeUnits(raw);
    const pageWidth = 260;
    const pagePadding = 24;
    const columnGap = 20;
    const { columnWidth } = resolveLayoutGeometry({
      mode: "single",
      pageWidth,
      pagePadding,
      columnGap,
    });
    const pages = runLayout({
      units,
      mode: "single",
      pageHeight: 800,
      pageWidth,
      pagePadding,
      columnGap,
      measure: measure,
      measureChord: measure,
      enablePagination: true,
    });

    let fragmentCount = 0;
    for (const page of pages) {
      for (const u of page.left) {
        if (u.unit.kind !== "CMdAe") continue;
        fragmentCount += u.fragments.length;
        for (const frag of u.fragments) {
          const chordText = frag.chordTokens.map((t) => t.value).join("");
          const lyricText = frag.lyricTokens.map((t) => t.value).join("");
          expect(Math.max(chordText.length, lyricText.length)).toBeLessThanOrEqual(
            Math.ceil(columnWidth),
          );
        }
      }
    }

    expect(fragmentCount).toBeGreaterThan(1);
  });
});
