export type UgToken =
  | { type: "chord"; value: string; chordIndex?: number }
  | { type: "text"; value: string }
  | { type: "space"; value: string };

export type UgUnit =
  | { kind: "sectionTitle"; title: string }
  | { kind: "emptyLine" }
  | { kind: "CMdAe"; chordLine: UgToken[]; lyricLine: UgToken[] };

export type RenderFragment = {
  chordTokens: UgToken[];
  lyricTokens: UgToken[];
};

export type LayoutUnit = {
  unit: UgUnit;
  fragments: RenderFragment[];
  measuredHeight: number;
};

export type PageLayout = {
  pageNumber: number;
  totalPages: number;
  left: LayoutUnit[];
  right: LayoutUnit[];
};

