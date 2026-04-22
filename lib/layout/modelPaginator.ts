export type ModelLayoutConfig = {
  mode: "single" | "double";
  pageHeight: number;
  firstPageReservedHeight?: number;
};

export type ModelBlock = {
  id: string;
  measuredHeight: number;
};

export type ModelPaginatedPage = {
  pageNumber: number;
  totalPages: number;
  left: string[];
  right: string[];
};

function pageLimit(pageIndex: number, config: ModelLayoutConfig): number {
  const fallback = Math.max(1, config.pageHeight);
  if (pageIndex !== 0) return fallback;
  if (!config.firstPageReservedHeight || config.firstPageReservedHeight <= 0) return fallback;
  return Math.max(1, fallback - config.firstPageReservedHeight);
}

/**
 * Deterministic pagination model:
 * - Input: measured blocks + layout config
 * - Output: page matrix (single: left only; double: left/right)
 */
export function paginateModel(
  blocks: ModelBlock[],
  layoutConfig: ModelLayoutConfig,
): ModelPaginatedPage[] {
  if (layoutConfig.mode === "single") {
    const pages: string[][] = [];
    let current: string[] = [];
    let currentHeight = 0;
    let pageIndex = 0;
    for (const block of blocks) {
      const h = Math.max(1, Math.ceil(block.measuredHeight));
      const limit = pageLimit(pageIndex, layoutConfig);
      if (current.length > 0 && currentHeight + h > limit) {
        pages.push(current);
        current = [];
        currentHeight = 0;
        pageIndex += 1;
      }
      current.push(block.id);
      currentHeight += h;
    }
    if (current.length > 0) pages.push(current);
    return pages.map((left, idx) => ({
      pageNumber: idx + 1,
      totalPages: pages.length,
      left,
      right: [],
    }));
  }

  const pages: Array<{ left: string[]; right: string[] }> = [];
  let left: string[] = [];
  let right: string[] = [];
  let leftHeight = 0;
  let rightHeight = 0;
  let col: "left" | "right" = "left";
  let pageIndex = 0;

  const currentHeight = () => (col === "left" ? leftHeight : rightHeight);
  const setCurrentHeight = (next: number) => {
    if (col === "left") leftHeight = next;
    else rightHeight = next;
  };
  const appendCurrent = (id: string) => {
    if (col === "left") left.push(id);
    else right.push(id);
  };
  const flushPage = () => {
    if (left.length === 0 && right.length === 0) return;
    pages.push({ left, right });
    left = [];
    right = [];
    leftHeight = 0;
    rightHeight = 0;
    col = "left";
    pageIndex += 1;
  };
  const moveNextColumnOrPage = () => {
    if (col === "left") {
      col = "right";
      return;
    }
    flushPage();
  };

  for (const block of blocks) {
    const h = Math.max(1, Math.ceil(block.measuredHeight));
    const limit = pageLimit(pageIndex, layoutConfig);
    if (h > limit) {
      // Oversized block: keep deterministic forward placement.
      appendCurrent(block.id);
      setCurrentHeight(currentHeight() + h);
      continue;
    }
    if (currentHeight() + h > limit) moveNextColumnOrPage();
    if (currentHeight() + h > limit) moveNextColumnOrPage();
    appendCurrent(block.id);
    setCurrentHeight(currentHeight() + h);
  }

  flushPage();

  return pages.map((p, idx) => ({
    pageNumber: idx + 1,
    totalPages: pages.length,
    left: p.left,
    right: p.right,
  }));
}

