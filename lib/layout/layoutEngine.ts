import { measureLayoutUnits, measureRows } from "@/lib/layout/offscreenMeasure";
import type { LayoutUnit, PageLayout, RenderFragment, UgToken, UgUnit } from "@/lib/layout/ugTypes";
import { semanticTokensToRows, ugUnitsToSemanticTokens } from "@/lib/layout/rowPipeline";
import { paginateRows } from "@/lib/layout/rowPaginator";

export function resolveLayoutGeometry(params: {
  mode: "single" | "double";
  pageWidth: number;
  pagePadding: number;
  columnGap: number;
}) {
  const { mode, pageWidth, pagePadding, columnGap } = params;
  const contentWidth = Math.max(1, pageWidth - pagePadding * 2);
  const columnWidth =
    mode === "double" ? Math.max(1, (contentWidth - columnGap) / 2) : Math.max(1, contentWidth);
  return { contentWidth, columnWidth };
}

function toChordTokensFromSlice(text: string): UgToken[] {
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
    out.push({ type: "chord", value: text.slice(i, j) });
    i = j;
  }
  return out;
}

function toLyricTokensFromSlice(text: string): UgToken[] {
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
    out.push({ type: "text", value: text.slice(i, j) });
    i = j;
  }
  return out;
}

function tokenTextForMeasure(tokens: UgToken[]): string {
  return tokens
    .map((t) => (t.type === "space" ? t.value.replace(/ /g, "\u00A0") : t.value))
    .join("");
}

function measureLineText(text: string): string {
  return text.replace(/ /g, "\u00A0");
}

function tokenWidth(tokens: UgToken[], measure: (s: string) => number): number {
  return measure(tokenTextForMeasure(tokens));
}

function splitOversizedToken(
  token: UgToken,
  maxWidth: number,
  measure: (s: string) => number,
): UgToken[] {
  if (!token.value) return [];
  const pieces: UgToken[] = [];
  let start = 0;
  while (start < token.value.length) {
    let end = start + 1;
    while (end <= token.value.length) {
      const candidate = token.value.slice(start, end);
      if (measure(measureLineText(candidate)) > maxWidth) {
        end--;
        break;
      }
      end++;
    }
    if (end <= start) end = start + 1;
    pieces.push({ type: token.type, value: token.value.slice(start, end) } as UgToken);
    start = end;
  }
  return pieces;
}

function splitLineTokens(tokens: UgToken[], maxWidth: number, measure: (s: string) => number): UgToken[][] {
  if (tokens.length === 0) return [[]];
  const rows: UgToken[][] = [];
  let row: UgToken[] = [];
  const pushRow = () => {
    if (row.length === 0) return;
    rows.push(row);
    row = [];
  };
  for (const tk of tokens) {
    const tkWidth = tokenWidth([tk], measure);
    if (tkWidth > maxWidth) {
      pushRow();
      for (const part of splitOversizedToken(tk, maxWidth, measure)) {
        row = [part];
        pushRow();
      }
      continue;
    }
    const next = [...row, tk];
    if (tokenWidth(next, measure) <= maxWidth || row.length === 0) {
      row = next;
      continue;
    }
    pushRow();
    row = [tk];
  }
  pushRow();
  return rows;
}

type LayoutRow = {
  chordTokens: UgToken[];
  lyricTokens: UgToken[];
};

function compactFragments(
  fragments: RenderFragment[],
  maxWidth: number,
  measure: (s: string) => number,
  measureChord: (s: string) => number = measure,
): RenderFragment[] {
  if (fragments.length <= 1) return fragments;
  const compacted: RenderFragment[] = [fragments[0]!];
  for (let i = 1; i < fragments.length; i++) {
    const prev = compacted[compacted.length - 1]!;
    const cur = fragments[i]!;
    const prevChord = prev.chordTokens.map((t) => t.value).join("");
    const prevLyric = prev.lyricTokens.map((t) => t.value).join("");
    const curChord = cur.chordTokens.map((t) => t.value).join("");
    const curLyric = cur.lyricTokens.map((t) => t.value).join("");
    const curChordTextLen = curChord.replace(/\s/g, "").length;
    const curLyricTextLen = curLyric.replace(/\s/g, "").length;
    const isOrphanTail = curChordTextLen <= 3 || curLyricTextLen <= 4;
    const mergedChord = `${prevChord}${curChord}`;
    const mergedLyric = `${prevLyric}${curLyric}`;
    const canMerge =
      Math.max(measureChord(measureLineText(mergedChord)), measure(measureLineText(mergedLyric))) <=
        maxWidth &&
      Math.max(measureChord(measureLineText(prevChord)), measure(measureLineText(prevLyric))) <=
        maxWidth;
    if (isOrphanTail && canMerge) {
      prev.chordTokens = toChordTokensFromSlice(mergedChord);
      prev.lyricTokens = toLyricTokensFromSlice(mergedLyric);
      continue;
    }
    compacted.push(cur);
  }
  return compacted;
}

export function splitCmdaeTokens(
  chordTokens: UgToken[],
  lyricTokens: UgToken[],
  maxWidth: number,
  measure: (s: string) => number,
  measureChord: (s: string) => number = measure,
): RenderFragment[] {
  const sourceLyric = lyricTokens.map((t) => t.value).join("");
  const sourceIsChordOnly = sourceLyric.trim().length === 0 && sourceLyric.length === 0;
  if (sourceIsChordOnly) {
    const chordRows = splitLineTokens(chordTokens, maxWidth, measureChord);
    return chordRows.map((row): LayoutRow => ({
      chordTokens: row,
      lyricTokens: [],
    }));
  }
  const chordStr = chordTokens.map((t) => t.value).join("");
  const lyricStr = lyricTokens.map((t) => t.value).join("");
  const total = Math.max(chordStr.length, lyricStr.length);
  if (total === 0) return [{ chordTokens: [], lyricTokens: [] }];
  const chordPad = chordStr.padEnd(total, " ");
  const lyricPad = lyricStr.padEnd(total, " ");
  const lyricContentEnd = lyricStr.replace(/\s+$/g, "").length;
  const preservePureSpaceSlices =
    lyricStr.trim().length === 0 && chordStr.trim().length > 0;
  const out: RenderFragment[] = [];
  let start = 0;

  while (start < total) {
    let end = start + 1;
    while (end <= total) {
      const c = chordPad.slice(start, end);
      const l = lyricPad.slice(start, end);
      if (Math.max(measureChord(measureLineText(c)), measure(measureLineText(l))) > maxWidth) {
        end--;
        break;
      }
      end++;
    }
    if (end <= start) end = Math.min(total, start + 1);
    if (end > total) end = total;

    let breakAt = end;
    let lyricPreferred = -1;
    let chordTrailingPreferred = -1;
    let lyricFallback = -1;
    let chordFallback = -1;
    for (let i = end - 1; i > start; i--) {
      const chordSpace = chordPad[i - 1] === " ";
      const lyricSpace = lyricPad[i - 1] === " ";
      if (chordSpace && lyricSpace) {
        breakAt = i;
        break;
      }
      const chordBoundary = chordPad[i - 1] === " " || chordPad[i] === " ";
      if (lyricPreferred < 0 && lyricSpace && chordBoundary) lyricPreferred = i;
      if (chordTrailingPreferred < 0 && chordSpace && i > lyricContentEnd) chordTrailingPreferred = i;
      if (lyricFallback < 0 && lyricSpace) lyricFallback = i;
      if (chordFallback < 0 && chordSpace) chordFallback = i;
    }
    if (breakAt === end) {
      if (lyricPreferred > start) breakAt = lyricPreferred;
      else if (chordTrailingPreferred > start) breakAt = chordTrailingPreferred;
      else if (lyricFallback > start) breakAt = lyricFallback;
      else if (chordFallback > start) breakAt = chordFallback;
    }
    if (breakAt <= start) breakAt = end;

    const splitInsideLyricWord =
      breakAt < lyricContentEnd && lyricPad[breakAt - 1] !== " " && lyricPad[breakAt] !== " ";
    if (splitInsideLyricWord) {
      let safe = -1;
      for (let i = breakAt - 1; i > start; i--) {
        if (lyricPad[i - 1] === " ") {
          safe = i;
          break;
        }
      }
      if (safe > start) {
        breakAt = safe;
      } else {
        let forward = breakAt;
        while (forward < lyricContentEnd && lyricPad[forward] !== " ") forward++;
        if (forward > breakAt) breakAt = forward;
      }
    }

    let chordSliceRaw = chordPad.slice(start, breakAt);
    let lyricSliceRaw = lyricPad.slice(start, breakAt);
    const pureSpaceSlice = chordSliceRaw.trim().length === 0 && lyricSliceRaw.trim().length === 0;
    if (start > 0 && pureSpaceSlice) {
      if (preservePureSpaceSlices) {
        const m = chordSliceRaw.match(/^ +/);
        const n = lyricSliceRaw.match(/^ +/);
        const cut = Math.min(m?.[0].length ?? 0, n?.[0].length ?? 0);
        if (cut > 0) {
          chordSliceRaw = chordSliceRaw.slice(cut);
          lyricSliceRaw = lyricSliceRaw.slice(cut);
        }
      } else {
        start = breakAt;
        continue;
      }
    }
    const hasChordTail = /\S\s+$/.test(chordSliceRaw);
    const hasLyricTail = /\S\s+$/.test(lyricSliceRaw);
    const chordKeepsNextAnchor = breakAt < total && chordPad[breakAt] !== " ";
    const lyricKeepsNextAnchor = breakAt < total && lyricPad[breakAt] !== " ";
    const chordIsOnlySpaces = chordSliceRaw.trim().length === 0;
    const lyricIsOnlySpaces = lyricSliceRaw.trim().length === 0;
    const chordSlice =
      chordIsOnlySpaces && preservePureSpaceSlices
        ? chordSliceRaw
        : hasChordTail || chordKeepsNextAnchor
          ? chordSliceRaw
          : chordSliceRaw.replace(/\s+$/g, "");
    const lyricSlice =
      lyricIsOnlySpaces && preservePureSpaceSlices
        ? lyricSliceRaw
        : hasLyricTail || lyricKeepsNextAnchor
          ? lyricSliceRaw
          : lyricSliceRaw.replace(/\s+$/g, "");
    if (!preservePureSpaceSlices && chordSlice.trim().length === 0 && lyricSlice.trim().length === 0) {
      start = breakAt;
      continue;
    }

    out.push({
      chordTokens: toChordTokensFromSlice(chordSlice),
      lyricTokens: toLyricTokensFromSlice(lyricSlice),
    });
    start = breakAt;
  }
  const normalized = out.length > 0 ? out : [{ chordTokens: [], lyricTokens: [] }];
  return compactFragments(normalized, maxWidth, measure, measureChord);
}

function buildRowsForCmdae(
  unit: Extract<UgUnit, { kind: "CMdAe" }>,
  columnWidth: number,
  measure: (s: string) => number,
  measureChord: (s: string) => number,
): LayoutRow[] {
  return splitCmdaeTokens(unit.chordLine, unit.lyricLine, columnWidth, measure, measureChord);
}

function buildFragmentsForUnit(
  unit: UgUnit,
  columnWidth: number,
  measure: (s: string) => number,
  measureChord: (s: string) => number,
): RenderFragment[] {
  if (unit.kind !== "CMdAe") return [{ chordTokens: [], lyricTokens: [] }];
  // Keep a single row-model builder for both single/double mode.
  return buildRowsForCmdae(unit, columnWidth, measure, measureChord);
}

function paginate(units: LayoutUnit[], pageHeight: number, firstPageHeight?: number): LayoutUnit[][] {
  const pages: LayoutUnit[][] = [];
  let current: LayoutUnit[] = [];
  let height = 0;
  const limitForCurrentPage = () => (pages.length === 0 ? (firstPageHeight ?? pageHeight) : pageHeight);
  for (const unit of units) {
    if (height + unit.measuredHeight > limitForCurrentPage() && current.length) {
      pages.push(current);
      current = [];
      height = 0;
    }
    current.push(unit);
    height += unit.measuredHeight;
  }
  if (current.length) pages.push(current);
  return pages;
}

export type LayoutBlock = {
  units: LayoutUnit[];
  kind: "section" | "loose";
  isDocumentStartSection?: boolean;
};

function blockHeight(units: LayoutUnit[]): number {
  return units.reduce((sum, u) => sum + u.measuredHeight, 0);
}

export function normalizeBlockForColumnStart(block: LayoutBlock, atColumnStart: boolean): LayoutUnit[] {
  if (!atColumnStart) return block.units;
  if (block.kind !== "section") return block.units;
  if (block.isDocumentStartSection) return block.units;
  let i = 0;
  while (i < block.units.length && block.units[i]!.unit.kind === "emptyLine") i++;
  if (i <= 0 || i >= block.units.length) return block.units;
  if (block.units[i]!.unit.kind !== "sectionTitle") return block.units;
  return block.units.slice(i);
}

export function buildLayoutBlocks(units: LayoutUnit[]): LayoutBlock[] {
  const blocks: LayoutBlock[] = [];
  let pendingEmpty: LayoutUnit[] = [];
  for (let i = 0; i < units.length; i++) {
    const u = units[i]!;
    if (u.unit.kind === "emptyLine") {
      pendingEmpty.push(u);
      continue;
    }
    if (u.unit.kind === "sectionTitle") {
      const group: LayoutUnit[] = [...pendingEmpty, u];
      pendingEmpty = [];
      let j = i + 1;
      while (j < units.length && units[j]!.unit.kind !== "sectionTitle") {
        group.push(units[j]!);
        j++;
      }
      // Keep separator empty lines with the NEXT section, not previous one.
      while (group.length > 1 && group[group.length - 1]!.unit.kind === "emptyLine") {
        pendingEmpty.unshift(group.pop()!);
      }
      blocks.push({
        kind: "section",
        units: group,
        isDocumentStartSection: blocks.length === 0,
      });
      i = j - 1;
      continue;
    }
    blocks.push({ kind: "loose", units: [...pendingEmpty, u], isDocumentStartSection: false });
    pendingEmpty = [];
  }
  if (pendingEmpty.length > 0) {
    blocks.push({ kind: "loose", units: [...pendingEmpty], isDocumentStartSection: false });
  }
  return blocks;
}

function paginateDoubleByBlocks(units: LayoutUnit[], pageHeight: number, firstPageHeight?: number): PageLayout[] {
  const blocks = buildLayoutBlocks(units);
  const pages: PageLayout[] = [];
  let left: LayoutUnit[] = [];
  let right: LayoutUnit[] = [];
  let leftH = 0;
  let rightH = 0;
  let col: "left" | "right" = "left";
  const limitForCurrentPage = () => (pages.length === 0 ? (firstPageHeight ?? pageHeight) : pageHeight);

  const pushPage = () => {
    if (left.length === 0 && right.length === 0) return;
    pages.push({ pageNumber: 0, totalPages: 0, left, right });
    left = [];
    right = [];
    leftH = 0;
    rightH = 0;
    col = "left";
  };

  const moveToNextColumnOrPage = () => {
    if (col === "left") {
      col = "right";
      return;
    }
    pushPage();
  };

  const getHeight = () => (col === "left" ? leftH : rightH);
  const isColumnStart = () => getHeight() === 0;
  const setHeight = (next: number) => {
    if (col === "left") leftH = next;
    else rightH = next;
  };
  const appendUnit = (u: LayoutUnit) => {
    if (col === "left") left.push(u);
    else right.push(u);
  };

  const appendUnitsWithFallback = (unitsToPlace: LayoutUnit[]) => {
    for (const u of unitsToPlace) {
      const pageLimit = limitForCurrentPage();
      if (u.measuredHeight > pageLimit) {
        appendUnit(u);
        setHeight(getHeight() + u.measuredHeight);
        continue;
      }
      if (getHeight() + u.measuredHeight > pageLimit) moveToNextColumnOrPage();
      if (getHeight() + u.measuredHeight > pageLimit) moveToNextColumnOrPage();
      appendUnit(u);
      setHeight(getHeight() + u.measuredHeight);
    }
  };

  for (const block of blocks) {
    let normalized = normalizeBlockForColumnStart(block, isColumnStart());
    let h = blockHeight(normalized);
    const pageLimit = limitForCurrentPage();
    const overflow = getHeight() + h - pageLimit;
    const shouldPreferSplitForSection =
      block.kind === "section" &&
      overflow > 0 &&
      overflow <= Math.min(120, pageLimit * 0.12) &&
      !isColumnStart();
    if (h <= pageLimit && overflow > 0 && !shouldPreferSplitForSection) {
      moveToNextColumnOrPage();
      normalized = normalizeBlockForColumnStart(block, isColumnStart());
      h = blockHeight(normalized);
    }
    if (h <= limitForCurrentPage() - getHeight()) {
      for (const u of normalized) appendUnit(u);
      setHeight(getHeight() + h);
      continue;
    }
    appendUnitsWithFallback(normalized);
  }

  pushPage();
  const total = pages.length;
  return pages.map((p, idx) => ({ ...p, pageNumber: idx + 1, totalPages: total }));
}

export function runLayout(params: {
  units: UgUnit[];
  mode: "single" | "double";
  pageHeight: number;
  pageWidth: number;
  pagePadding: number;
  columnGap: number;
  measure: (s: string) => number;
  measureChord?: (s: string) => number;
  enablePagination: boolean;
  firstPageReservedHeight?: number;
  pipeline?: "legacy" | "row";
  measurementCssVars?: Record<string, string>;
}): PageLayout[] {
  const { units, mode, pageHeight, pageWidth, pagePadding, columnGap, measure, measureChord, enablePagination } =
    params;
  const pipeline = params.pipeline ?? "row";
  const firstPageHeight =
    enablePagination && params.firstPageReservedHeight
      ? Math.max(1, pageHeight - params.firstPageReservedHeight)
      : undefined;
  const { columnWidth } = resolveLayoutGeometry({ mode, pageWidth, pagePadding, columnGap });
  if (pipeline === "row") {
    const semantic = ugUnitsToSemanticTokens(units);
    const rows = semanticTokensToRows(semantic, {
      mode,
      columnWidth,
      measure,
      measureChord: measureChord ?? measure,
      splitCmdae: splitCmdaeTokens,
    });
    const measuredRows = measureRows(rows, columnWidth, params.measurementCssVars);
    if (enablePagination) {
      return paginateRows({
        rows: measuredRows,
        mode,
        pageHeight,
        firstPageHeight,
      });
    }
    return paginateRows({
      rows: measuredRows,
      mode,
      pageHeight: Number.MAX_SAFE_INTEGER / 2,
      firstPageHeight: Number.MAX_SAFE_INTEGER / 2,
    });
  }
  const prepared: Omit<LayoutUnit, "measuredHeight">[] = units.map((unit) => ({
    unit,
    fragments: buildFragmentsForUnit(unit, columnWidth, measure, measureChord ?? measure),
  }));
  const measured = measureLayoutUnits(prepared, columnWidth, params.measurementCssVars);
  if (mode === "double") {
    return enablePagination
      ? paginateDoubleByBlocks(measured, pageHeight, firstPageHeight)
      : [{ pageNumber: 1, totalPages: 1, left: measured, right: [] }];
  }
  const pageUnits = enablePagination ? paginate(measured, pageHeight, firstPageHeight) : [measured];
  const total = pageUnits.length;
  return pageUnits.map((p, idx) => ({ pageNumber: idx + 1, totalPages: total, left: p, right: [] }));
}

