import type { UgToken } from "@/lib/layout/ugTypes";

export type SpacingSource = "documentLeading" | "sectionLeading" | "intraSection" | "trailing";

export type SpacingToken = {
  kind: "spacing";
  source: SpacingSource;
  lines: number;
};

export type ContentToken =
  | { kind: "sectionTitle"; title: string }
  | { kind: "cmdae"; chordLine: UgToken[]; lyricLine: UgToken[] };

export type SemanticToken = SpacingToken | ContentToken;

export type RowKind = "sectionTitle" | "cmdaeChord" | "cmdaeLyric" | "empty";

export type RowModel = {
  kind: "row";
  rowKind: RowKind;
  heightPx: number;
  spacingSource?: SpacingSource;
  title?: string;
  chordTokens: UgToken[];
  lyricTokens: UgToken[];
};

