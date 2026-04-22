import type { StyleConfig } from "@/lib/types";
import type { PrintPaperSize } from "@/lib/printPaper";

export type PrintSnapshotPayload = {
  id?: string;
  title: string;
  artist?: string;
  rawText: string;
  style?: StyleConfig;
  printPrefs?: {
    showMeta?: boolean;
    showChordDiagrams?: boolean;
    summaryFretLabelFontSize?: number;
    summaryTitleFontSize?: number;
    summaryDiagramCols?: number;
    summaryDiagramSvgHeightPx?: number;
    summaryDiagramSvgWidthPx?: number;
    summaryTitleDiagramGapPx?: number;
    summaryDiagramFooterGapPx?: number;
    summaryCardGapPx?: number;
    summaryFretLabelOffsetXPx?: number;
    summaryFretLabelLaneWidthPx?: number;
    summaryCardMinWidthPx?: number;
    summaryNavArrowSizePx?: number;
    summaryNavArrowRadiusPx?: number;
    summaryNavArrowBorderWidthPx?: number;
    summaryNavArrowOpacity?: number;
    summaryNavArrowGlyph?: "angle" | "triangle";
    summaryDiagramStyle?: "normal" | "handdrawn";
    firstBarreEmphasisEnabled?: boolean;
    firstBarreStrokeWidthScale?: number;
    firstBarreFillOpacity?: number;
    fontStep?: number;
    paper?: PrintPaperSize;
    twoColumnMode?: boolean;
    twoColumnGapEm?: number;
  };
};

export type PrintViewState = {
  songId: string;
  snapshot: PrintSnapshotPayload;
  paper: PrintPaperSize;
  fontStep: number;
  twoColumnMode: boolean;
  twoColumnGapEm?: number;
  showMeta: boolean;
  /** Whether to show chord diagrams summary in /print. */
  showChordDiagrams: boolean;
};

const PRINT_SNAPSHOT_STORAGE_PREFIX = "print-snapshot:v2:";
const PRINT_SNAPSHOT_STORAGE_TTL_MS = 1000 * 60 * 60 * 4; // 4h

export function parsePrintSnapshotParam(
  raw: string | null,
): PrintSnapshotPayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PrintSnapshotPayload;
    if (!parsed?.title || typeof parsed.rawText !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function createSnapshotToken(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function cleanupExpiredSnapshots(storage: Storage, now: number): void {
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (!key || !key.startsWith(PRINT_SNAPSHOT_STORAGE_PREFIX)) continue;
    const raw = storage.getItem(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as { ts?: number };
      if (typeof parsed.ts !== "number" || now - parsed.ts > PRINT_SNAPSHOT_STORAGE_TTL_MS) {
        storage.removeItem(key);
      }
    } catch {
      storage.removeItem(key);
    }
  }
}

function saveSnapshotToStorage(snapshot: PrintSnapshotPayload): string | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const now = Date.now();
    cleanupExpiredSnapshots(storage, now);
    const token = createSnapshotToken();
    storage.setItem(
      `${PRINT_SNAPSHOT_STORAGE_PREFIX}${token}`,
      JSON.stringify({ ts: now, snapshot }),
    );
    return token;
  } catch {
    return null;
  }
}

function loadSnapshotFromStorage(token: string | null): PrintSnapshotPayload | null {
  if (!token) return null;
  const storage = getStorage();
  if (!storage) return null;
  const key = `${PRINT_SNAPSHOT_STORAGE_PREFIX}${token}`;
  const raw = storage.getItem(key);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { ts?: number; snapshot?: PrintSnapshotPayload };
    if (!parsed || typeof parsed.ts !== "number") return null;
    if (Date.now() - parsed.ts > PRINT_SNAPSHOT_STORAGE_TTL_MS) {
      storage.removeItem(key);
      return null;
    }
    const next = parsed.snapshot ?? null;
    if (!next?.title || typeof next.rawText !== "string") return null;
    return next;
  } catch {
    return null;
  }
}

export function resolvePrintSnapshotPayload(searchParams: {
  get(key: string): string | null;
}): PrintSnapshotPayload | null {
  const fromStorage = loadSnapshotFromStorage(searchParams.get("snapshot_key"));
  if (fromStorage) return fromStorage;
  return parsePrintSnapshotParam(searchParams.get("snapshot"));
}

export function buildPrintViewHref(state: PrintViewState): string {
  const qp = new URLSearchParams({
    paper: state.paper,
    font_size: String(state.fontStep),
    two_col: state.twoColumnMode ? "1" : "0",
    show_meta: state.showMeta ? "1" : "0",
    show_chords: state.showChordDiagrams ? "1" : "0",
    snapshot: JSON.stringify(state.snapshot),
  });
  if (typeof state.twoColumnGapEm === "number") {
    qp.set("col_gap", String(state.twoColumnGapEm));
  }
  return `/print/${state.songId}?${qp.toString()}`;
}

export function buildPrintViewHrefWithSnapshotKey(
  state: Omit<PrintViewState, "snapshot">,
  snapshotKey: string,
): string {
  const qp = new URLSearchParams({
    paper: state.paper,
    font_size: String(state.fontStep),
    two_col: state.twoColumnMode ? "1" : "0",
    show_meta: state.showMeta ? "1" : "0",
    show_chords: state.showChordDiagrams ? "1" : "0",
    snapshot_key: snapshotKey,
  });
  if (typeof state.twoColumnGapEm === "number") {
    qp.set("col_gap", String(state.twoColumnGapEm));
  }
  return `/print/${state.songId}?${qp.toString()}`;
}

/**
 * Best-practice short-link variant for interactive "open preview" actions.
 * Uses localStorage snapshot key when possible, and falls back to raw snapshot URL.
 */
export function buildPrintViewHrefShort(state: PrintViewState): string {
  const qp = new URLSearchParams({
    paper: state.paper,
    font_size: String(state.fontStep),
    two_col: state.twoColumnMode ? "1" : "0",
    show_meta: state.showMeta ? "1" : "0",
    show_chords: state.showChordDiagrams ? "1" : "0",
  });
  const snapshotKey = saveSnapshotToStorage(state.snapshot);
  if (snapshotKey) qp.set("snapshot_key", snapshotKey);
  else qp.set("snapshot", JSON.stringify(state.snapshot));
  if (typeof state.twoColumnGapEm === "number") {
    qp.set("col_gap", String(state.twoColumnGapEm));
  }
  return `/print/${state.songId}?${qp.toString()}`;
}

export async function persistPrintSnapshotToServer(input: {
  snapshot: PrintSnapshotPayload;
  ttlMs?: number;
}): Promise<{ ok: true; id: string; expiresAt: number } | { ok: false }> {
  if (typeof window === "undefined") return { ok: false };
  try {
    const res = await fetch("/api/print-snapshot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) return { ok: false };
    const json = (await res.json()) as unknown;
    if (!json || typeof json !== "object") return { ok: false };
    const r = json as { ok?: unknown; id?: unknown; expiresAt?: unknown };
    if (r.ok !== true || typeof r.id !== "string" || typeof r.expiresAt !== "number") {
      return { ok: false };
    }
    return { ok: true, id: r.id, expiresAt: r.expiresAt };
  } catch {
    return { ok: false };
  }
}
