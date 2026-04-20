import type { LayoutUnit, PageLayout, UgUnit } from "@/lib/layout/ugTypes";
import type { RowModel } from "@/lib/layout/rowModelTypes";

/**
 * Phase 3 row-stream pagination (logic-only; height is provided by RowModel.heightPx).
 */
export function paginateRows(params: {
  rows: RowModel[];
  mode: "single" | "double";
  pageHeight: number;
  firstPageHeight?: number;
}): PageLayout[] {
  const { rows, mode, pageHeight, firstPageHeight } = params;
  const firstLimit = firstPageHeight ?? pageHeight;

  const rowToLayoutUnit = (r: RowModel): LayoutUnit => {
    let unit: UgUnit;
    if (r.rowKind === "empty") unit = { kind: "emptyLine" };
    else if (r.rowKind === "sectionTitle") unit = { kind: "sectionTitle", title: r.title ?? "" };
    else {
      unit = {
        kind: "CMdAe",
        chordLine: r.rowKind === "cmdaeChord" ? r.chordTokens : [],
        lyricLine: r.rowKind === "cmdaeLyric" ? r.lyricTokens : [],
      };
    }
    return {
      unit,
      fragments: [{ chordTokens: r.chordTokens, lyricTokens: r.lyricTokens }],
      measuredHeight: Math.max(1, Math.ceil(r.heightPx)),
    };
  };

  const pages: PageLayout[] = [];

  const limitForPageIndex = (pageIdx: number) => (pageIdx === 0 ? firstLimit : pageHeight);

  if (mode === "single") {
    let current: LayoutUnit[] = [];
    let h = 0;
    let pageIdx = 0;
    for (const r of rows) {
      const u = rowToLayoutUnit(r);
      const limit = limitForPageIndex(pageIdx);
      if (h + u.measuredHeight > limit && current.length > 0) {
        pages.push({ pageNumber: 0, totalPages: 0, left: current, right: [] });
        current = [];
        h = 0;
        pageIdx++;
      }
      current.push(u);
      h += u.measuredHeight;
    }
    if (current.length) pages.push({ pageNumber: 0, totalPages: 0, left: current, right: [] });
  } else {
    let left: LayoutUnit[] = [];
    let right: LayoutUnit[] = [];
    let leftH = 0;
    let rightH = 0;
    let col: "left" | "right" = "left";
    let pageIdx = 0;

    const pushPage = () => {
      if (left.length === 0 && right.length === 0) return;
      pages.push({ pageNumber: 0, totalPages: 0, left, right });
      left = [];
      right = [];
      leftH = 0;
      rightH = 0;
      col = "left";
      pageIdx++;
    };

    const moveToNextColumnOrPage = () => {
      if (col === "left") {
        col = "right";
        return;
      }
      pushPage();
    };

    const getHeight = () => (col === "left" ? leftH : rightH);
    const setHeight = (v: number) => {
      if (col === "left") leftH = v;
      else rightH = v;
    };
    const append = (u: LayoutUnit) => {
      if (col === "left") left.push(u);
      else right.push(u);
    };
    const isColumnStart = () => getHeight() === 0;
    const currentLimit = () => limitForPageIndex(pageIdx);

    const shouldDropAtColumnStart = (r: RowModel) =>
      r.rowKind === "empty" && r.spacingSource === "sectionLeading" && isColumnStart();

    const ensuresTitleBound = (idx: number): boolean => {
      const r = rows[idx]!;
      if (r.rowKind !== "sectionTitle") return false;
      const next = rows[idx + 1];
      if (!next) return false;
      // Bind title with at least one following row (simplest rule: immediate next row).
      const uTitle = rowToLayoutUnit(r);
      const uNext = rowToLayoutUnit(next);
      return getHeight() + uTitle.measuredHeight + uNext.measuredHeight > currentLimit();
    };

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i]!;

      if (shouldDropAtColumnStart(r)) continue;

      // Title binding: if title+next won't fit, move first.
      if (isColumnStart() === false && ensuresTitleBound(i)) {
        moveToNextColumnOrPage();
        // after moving, also apply sectionLeading drop if title preceded by sectionLeading empties
      }
      if (isColumnStart() === true && r.rowKind === "sectionTitle") {
        // If at fresh column start, still enforce title binding.
        const next = rows[i + 1];
        if (next) {
          const uTitle = rowToLayoutUnit(r);
          const uNext = rowToLayoutUnit(next);
          if (uTitle.measuredHeight + uNext.measuredHeight > currentLimit()) {
            // Can't satisfy binding even at column start; allow title alone to avoid infinite loop.
          }
        }
      }

      const u = rowToLayoutUnit(r);
      if (u.measuredHeight > currentLimit()) {
        append(u);
        setHeight(getHeight() + u.measuredHeight);
        continue;
      }
      if (getHeight() + u.measuredHeight > currentLimit()) {
        moveToNextColumnOrPage();
        if (shouldDropAtColumnStart(r)) continue;
      }
      if (getHeight() + u.measuredHeight > currentLimit()) {
        moveToNextColumnOrPage();
        if (shouldDropAtColumnStart(r)) continue;
      }
      append(u);
      setHeight(getHeight() + u.measuredHeight);
    }

    pushPage();
  }

  const total = pages.length;
  return pages.map((p, idx) => ({ ...p, pageNumber: idx + 1, totalPages: total }));
}

