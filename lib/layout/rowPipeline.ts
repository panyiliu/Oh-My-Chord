import type { UgToken, UgUnit } from "@/lib/layout/ugTypes";
import type { ContentToken, RowModel, SemanticToken, SpacingSource, SpacingToken } from "@/lib/layout/rowModelTypes";

/**
 * Phase 0 scaffold.
 * Later phases will implement tokenization + row building.
 */
export function ugUnitsToSemanticTokens(_units: UgUnit[]): SemanticToken[] {
  const units = _units;
  const tokens: SemanticToken[] = [];

  let i = 0;
  const takeEmptyLines = (): number => {
    let n = 0;
    while (i < units.length && units[i]!.kind === "emptyLine") {
      n++;
      i++;
    }
    return n;
  };

  const pushSpacing = (source: SpacingSource, lines: number) => {
    if (lines <= 0) return;
    tokens.push({ kind: "spacing", source, lines } satisfies SpacingToken);
  };

  // Document-leading empty lines
  pushSpacing("documentLeading", takeEmptyLines());

  while (i < units.length) {
    const u = units[i]!;
    if (u.kind === "emptyLine") {
      // This is either sectionLeading (if immediately before a sectionTitle) or intraSection.
      const n = takeEmptyLines();
      const next = units[i];
      if (next?.kind === "sectionTitle") pushSpacing("sectionLeading", n);
      else pushSpacing("intraSection", n);
      continue;
    }

    if (u.kind === "sectionTitle") {
      tokens.push({ kind: "sectionTitle", title: u.title } satisfies ContentToken);
      i++;
      continue;
    }

    // CMdAe
    tokens.push({
      kind: "cmdae",
      chordLine: u.chordLine,
      lyricLine: u.lyricLine,
    } satisfies ContentToken);
    i++;
  }

  // If we ended with spacing tokens, ensure trailing is marked as trailing.
  // (We only reach here if the original ended with emptyLine and no following sectionTitle/content.)
  if (tokens.length > 0) {
    const last = tokens[tokens.length - 1]!;
    if (last.kind === "spacing" && (last.source === "intraSection" || last.source === "sectionLeading")) {
      // Reclassify terminal spacing to trailing.
      tokens[tokens.length - 1] = { ...last, source: "trailing" };
    }
  }

  return tokens;
}

/**
 * Phase 0 scaffold.
 * Later phases will implement stable row box model.
 */
export function semanticTokensToRows(
  _tokens: SemanticToken[],
  options?: {
    mode?: "single" | "double";
    columnWidth?: number;
    measure?: (s: string) => number;
    measureChord?: (s: string) => number;
    splitCmdae?: (
      chordTokens: UgToken[],
      lyricTokens: UgToken[],
      maxWidth: number,
      measure: (s: string) => number,
      measureChord?: (s: string) => number,
    ) => Array<{ chordTokens: UgToken[]; lyricTokens: UgToken[] }>;
  },
): RowModel[] {
  const out: RowModel[] = [];
  const mode = options?.mode ?? "single";
  void mode;
  const canWidthSplit =
    !!options?.splitCmdae &&
    typeof options?.measure === "function" &&
    typeof options?.columnWidth === "number";
  for (const t of _tokens) {
    if (t.kind === "spacing") {
      for (let i = 0; i < t.lines; i++) {
        out.push({
          kind: "row",
          rowKind: "empty",
          heightPx: 10,
          spacingSource: t.source,
          chordTokens: [],
          lyricTokens: [],
        });
      }
      continue;
    }

    if (t.kind === "sectionTitle") {
      out.push({
        kind: "row",
        rowKind: "sectionTitle",
        heightPx: 14,
        title: t.title,
        chordTokens: [],
        lyricTokens: [],
      });
      continue;
    }

    // CMdAe content
    if (canWidthSplit) {
      const fragments = options.splitCmdae!(
        t.chordLine,
        t.lyricLine,
        Math.max(1, options.columnWidth!),
        options.measure!,
        options.measureChord ?? options.measure!,
      );
      for (const frag of fragments) {
        const hasChord = frag.chordTokens.some((tk) => tk.value.trim().length > 0);
        const hasLyric = frag.lyricTokens.some((tk) => tk.value.trim().length > 0);
        if (hasChord) {
          out.push({
            kind: "row",
            rowKind: "cmdaeChord",
            heightPx: 12,
            chordTokens: frag.chordTokens,
            lyricTokens: [],
          });
        }
        if (hasLyric) {
          out.push({
            kind: "row",
            rowKind: "cmdaeLyric",
            heightPx: 12,
            chordTokens: [],
            lyricTokens: frag.lyricTokens,
          });
        }
      }
      continue;
    }

    const chordOnly = t.lyricLine.length === 0 && t.chordLine.length > 0;
    if (chordOnly) {
      out.push({
        kind: "row",
        rowKind: "cmdaeChord",
        heightPx: 12,
        chordTokens: t.chordLine,
        lyricTokens: [],
      });
      continue;
    }

    out.push({
      kind: "row",
      rowKind: "cmdaeChord",
      heightPx: 12,
      chordTokens: t.chordLine,
      lyricTokens: [],
    });
    out.push({
      kind: "row",
      rowKind: "cmdaeLyric",
      heightPx: 12,
      chordTokens: [],
      lyricTokens: t.lyricLine,
    });
  }
  return out;
}

export function ugUnitsToRows(units: UgUnit[]): RowModel[] {
  return semanticTokensToRows(ugUnitsToSemanticTokens(units));
}

