"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChordSettings } from "svguitar";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { debounce } from "@/lib/debounce";
import { defaultStyleConfig } from "@/lib/types";
import type { Song, StyleConfig } from "@/lib/types";
import { loadDb } from "@/lib/storage/chordDb";
import { printPaperMeta, type PrintPaperSize } from "@/lib/printPaper";
import {
  buildPrintViewHref,
  parsePrintSnapshotParam,
} from "@/lib/printViewSnapshot";
import {
  persistFromStore,
  useStudioStore,
} from "@/store/useStudioStore";
import { ChordScoreSheet } from "@/components/chord-studio/ChordScoreSheet";
import { StylePanel } from "@/components/chord-studio/StylePanel";
import { ThemeRoot } from "@/components/chord-studio/ThemeRoot";
import { PRINT_BROWSER_HINT } from "@/lib/printHint";
import {
  DIAGRAM_LAB_LIVE_SYNC_KEY,
  loadDiagramLabLiveSyncPayload,
  type DiagramLabLiveSyncPayload,
} from "@/lib/diagramLab/diagramLabLiveSync";
import {
  coercePrintSummaryCardGapPx,
  coercePrintSummaryDiagramFooterGapPx,
  coercePrintSummaryTitleDiagramGapPx,
} from "@/lib/printSummaryChordDiagramLayout";

const PRINT_FONT_STEP_MIN = -6;
const PRINT_FONT_STEP_MAX = 10;
const PRINT_PREVIEW_PREFS_KEY = "print-preview-prefs:v1";
/** beforeprint 内联 zoom 兜底：优先按分页几何计算，避免 window.print 末页临界取整。 */
const PRINT_SCORE_ZOOM = "0.99";
const PRINT_SCORE_ZOOM_MIN = 0.95;
const PRINT_ZOOM_EPSILON = 0.005;
const SUMMARY_FRET_LABEL_MIN_PX = 8;
const SUMMARY_FRET_LABEL_MAX_PX = 120;

function coerceSummaryFretLabelFontSize(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return 28;
  return Math.max(
    SUMMARY_FRET_LABEL_MIN_PX,
    Math.min(SUMMARY_FRET_LABEL_MAX_PX, Math.round(n)),
  );
}

type PrintPreviewPrefs = {
  showMeta: boolean;
  showChordDiagrams: boolean;
  summaryFretLabelFontSize: number;
  summaryTitleFontSize: number;
  summaryDiagramCols: number;
  summaryDiagramSvgHeightPx: number;
  summaryDiagramSvgWidthPx: number;
  summaryTitleDiagramGapPx: number;
  summaryDiagramFooterGapPx: number;
  summaryCardGapPx: number;
  summaryFretLabelOffsetXPx: number;
  summaryFretLabelLaneWidthPx: number;
  summaryCardMinWidthPx: number;
  summaryNavArrowSizePx: number;
  summaryNavArrowRadiusPx: number;
  summaryNavArrowBorderWidthPx: number;
  summaryNavArrowOpacity: number;
  summaryNavArrowGlyph: "angle" | "triangle";
  summaryDiagramStyle: "normal" | "handdrawn";
  firstBarreEmphasisEnabled: boolean;
  firstBarreStrokeWidthScale: number;
  firstBarreFillOpacity: number;
  fontStep: number;
  paper: PrintPaperSize;
  twoColumnMode: boolean;
  twoColumnGapEm: number;
};

function loadPrintPreviewPrefs(): PrintPreviewPrefs | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PRINT_PREVIEW_PREFS_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<PrintPreviewPrefs>;
    if (!p || typeof p !== "object") return null;
    return {
      showMeta: p.showMeta ?? true,
      showChordDiagrams: p.showChordDiagrams ?? false,
      summaryFretLabelFontSize: coerceSummaryFretLabelFontSize(
        p.summaryFretLabelFontSize ?? 28,
      ),
      summaryTitleFontSize: Number(p.summaryTitleFontSize ?? 18),
      summaryDiagramCols: Number(p.summaryDiagramCols ?? 10),
      summaryDiagramSvgHeightPx: Number(p.summaryDiagramSvgHeightPx ?? 112),
      summaryDiagramSvgWidthPx: Number(p.summaryDiagramSvgWidthPx ?? 128),
      summaryTitleDiagramGapPx: coercePrintSummaryTitleDiagramGapPx(p.summaryTitleDiagramGapPx),
      summaryDiagramFooterGapPx: coercePrintSummaryDiagramFooterGapPx(p.summaryDiagramFooterGapPx),
      summaryCardGapPx: coercePrintSummaryCardGapPx(p.summaryCardGapPx),
      summaryFretLabelOffsetXPx: Number(p.summaryFretLabelOffsetXPx ?? 0),
      summaryFretLabelLaneWidthPx: Number(p.summaryFretLabelLaneWidthPx ?? 18),
      summaryCardMinWidthPx: Number(p.summaryCardMinWidthPx ?? 104),
      summaryNavArrowSizePx: Number(p.summaryNavArrowSizePx ?? 15),
      summaryNavArrowRadiusPx: Number(p.summaryNavArrowRadiusPx ?? 2),
      summaryNavArrowBorderWidthPx: Number(p.summaryNavArrowBorderWidthPx ?? 1),
      summaryNavArrowOpacity: Number(p.summaryNavArrowOpacity ?? 0.85),
      summaryNavArrowGlyph: p.summaryNavArrowGlyph === "triangle" ? "triangle" : "angle",
      summaryDiagramStyle: p.summaryDiagramStyle === "handdrawn" ? "handdrawn" : "normal",
      firstBarreEmphasisEnabled: Boolean(p.firstBarreEmphasisEnabled),
      firstBarreStrokeWidthScale: Number(p.firstBarreStrokeWidthScale ?? 1.6),
      firstBarreFillOpacity: Number(p.firstBarreFillOpacity ?? 0.9),
      fontStep: Math.max(PRINT_FONT_STEP_MIN, Math.min(PRINT_FONT_STEP_MAX, Math.round(Number(p.fontStep ?? 0)))),
      paper: p.paper === "letter" || p.paper === "legal" ? p.paper : "a4",
      twoColumnMode: Boolean(p.twoColumnMode),
      twoColumnGapEm: Number(p.twoColumnGapEm ?? 2),
    };
  } catch {
    return null;
  }
}

function resolvePrintPreviewZoom(root: HTMLElement): string {
  const fallback = Number.parseFloat(PRINT_SCORE_ZOOM);
  const pages = Array.from(root.querySelectorAll(".page-container")) as HTMLElement[];
  if (pages.length === 0) return PRINT_SCORE_ZOOM;
  const firstHeight = pages[0]?.offsetHeight ?? 0;
  if (!(firstHeight > 0)) return PRINT_SCORE_ZOOM;

  const totalHeight = root.scrollHeight;
  if (!(totalHeight > 0)) return PRINT_SCORE_ZOOM;

  const targetTotal = pages.length * firstHeight;
  if (!(targetTotal > 0)) return PRINT_SCORE_ZOOM;

  const ratio = targetTotal / totalHeight;
  const next = Math.min(fallback, ratio - PRINT_ZOOM_EPSILON);
  if (!Number.isFinite(next)) return PRINT_SCORE_ZOOM;
  return Math.max(PRINT_SCORE_ZOOM_MIN, next).toFixed(3);
}

function HomeDuotoneIcon() {
  return (
    <svg viewBox="0 0 20 20" className="cs-duotone-icon" aria-hidden>
      <path d="M3 9.3L10 3l7 6.3V17a1 1 0 0 1-1 1h-3.8v-4.6H7.8V18H4a1 1 0 0 1-1-1V9.3z" />
      <path d="M10 3l7 6.3" />
    </svg>
  );
}

function BackDuotoneIcon() {
  return (
    <svg viewBox="0 0 20 20" className="cs-duotone-icon" aria-hidden>
      <path d="M11.6 4.2 5.8 10l5.8 5.8" />
      <path d="M6.2 10H16" />
    </svg>
  );
}

function PrintIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
      <path
        d="M6 6.2V3.5h8V6.2M6 14.2v2.3h8v-2.3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="3.5"
        y="7"
        width="13"
        height="7.2"
        rx="1.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <circle cx="14.2" cy="10.6" r="0.8" fill="currentColor" />
    </svg>
  );
}

function PdfIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
      <path
        d="M5 2.8h7.2L16.5 7v10.2a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3.8a1 1 0 0 1 1-1Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 2.8V7h4.2M6.2 13.8h1.9m1.5 0h1.8m1.4 0h1.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function SongPrintShell({ songId }: { songId: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const urlInitRef = useRef(false);

  const loaded = useStudioStore((s) => s.loaded);
  const song = useStudioStore((s) => s.songs.find((x) => x.id === songId));
  const openEditor = useStudioStore((s) => s.openEditor);
  const snapshotFromUrl = useMemo(() => {
    return parsePrintSnapshotParam(sp.get("snapshot"));
  }, [sp]);
  const labSyncEnabled = sp.get("lab_sync") === "1";
  const [labSyncPayload, setLabSyncPayload] = useState<DiagramLabLiveSyncPayload | null>(null);

  const [printShowMeta, setPrintShowMeta] = useState(true);
  const [printShowChordDiagrams, setPrintShowChordDiagrams] = useState(false);
  const [summaryFretLabelFontSize, setSummaryFretLabelFontSize] = useState(28);
  const [summaryTitleFontSize, setSummaryTitleFontSize] = useState(18);
  const [summaryDiagramCols, setSummaryDiagramCols] = useState(10);
  const [summaryDiagramSvgHeightPx, setSummaryDiagramSvgHeightPx] = useState(112);
  const [summaryDiagramSvgWidthPx, setSummaryDiagramSvgWidthPx] = useState(128);
  const [summaryTitleDiagramGapPx, setSummaryTitleDiagramGapPx] = useState(() =>
    coercePrintSummaryTitleDiagramGapPx(undefined),
  );
  const [summaryDiagramFooterGapPx, setSummaryDiagramFooterGapPx] = useState(() =>
    coercePrintSummaryDiagramFooterGapPx(undefined),
  );
  const [summaryCardGapPx, setSummaryCardGapPx] = useState(() =>
    coercePrintSummaryCardGapPx(undefined),
  );
  const [summaryFretLabelOffsetXPx, setSummaryFretLabelOffsetXPx] = useState(0);
  const [summaryFretLabelLaneWidthPx, setSummaryFretLabelLaneWidthPx] = useState(18);
  const [summaryCardMinWidthPx, setSummaryCardMinWidthPx] = useState(104);
  const [summaryNavArrowSizePx, setSummaryNavArrowSizePx] = useState(15);
  const [summaryNavArrowRadiusPx, setSummaryNavArrowRadiusPx] = useState(2);
  const [summaryNavArrowBorderWidthPx, setSummaryNavArrowBorderWidthPx] = useState(1);
  const [summaryNavArrowOpacity, setSummaryNavArrowOpacity] = useState(0.85);
  const [summaryNavArrowGlyph, setSummaryNavArrowGlyph] = useState<"angle" | "triangle">("angle");
  const [summaryCardShadowOpacity, setSummaryCardShadowOpacity] = useState(0.0);
  const [summaryCardShadowBlurPx, setSummaryCardShadowBlurPx] = useState(0);
  const [summaryCardShadowOffsetYPx, setSummaryCardShadowOffsetYPx] = useState(0);
  const [summaryCardEnabled] = useState(false);
  const [summaryDiagramStyle, setSummaryDiagramStyle] = useState<
    "normal" | "handdrawn"
  >("normal");
  const [summaryChordSettingsOverride, setSummaryChordSettingsOverride] = useState<Partial<ChordSettings>>({});
  const [firstBarreEmphasisEnabled, setFirstBarreEmphasisEnabled] = useState(false);
  const [firstBarreStrokeWidthScale, setFirstBarreStrokeWidthScale] = useState(1.6);
  const [firstBarreFillOpacity, setFirstBarreFillOpacity] = useState(0.9);
  const [printFontStep, setPrintFontStep] = useState(0);
  const [printPaper, setPrintPaper] = useState<PrintPaperSize>("a4");
  const [printTwoColumnMode, setPrintTwoColumnMode] = useState(false);
  const [printTwoColumnGapEm, setPrintTwoColumnGapEm] = useState(2);
  const [layoutTwoColumnGapEm, setLayoutTwoColumnGapEm] = useState(2);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [snapshotStyle, setSnapshotStyle] = useState<StyleConfig | null>(null);
  const gapSliderRef = useRef(2);
  const labSyncUpdatedAtRef = useRef(0);
  const prefsLoadedRef = useRef(false);

  useEffect(() => {
    if (prefsLoadedRef.current) return;
    prefsLoadedRef.current = true;
    const prefs = loadPrintPreviewPrefs();
    if (!prefs) return;
    setPrintShowMeta(prefs.showMeta);
    setPrintShowChordDiagrams(prefs.showChordDiagrams);
    setSummaryFretLabelFontSize(prefs.summaryFretLabelFontSize);
    setSummaryTitleFontSize(prefs.summaryTitleFontSize);
    setSummaryDiagramCols(prefs.summaryDiagramCols);
    setSummaryDiagramSvgHeightPx(prefs.summaryDiagramSvgHeightPx);
    setSummaryDiagramSvgWidthPx(prefs.summaryDiagramSvgWidthPx);
    setSummaryTitleDiagramGapPx(prefs.summaryTitleDiagramGapPx);
    setSummaryDiagramFooterGapPx(prefs.summaryDiagramFooterGapPx);
    setSummaryCardGapPx(coercePrintSummaryCardGapPx(prefs.summaryCardGapPx));
    setSummaryFretLabelOffsetXPx(
      Math.max(-48, Math.min(48, Math.round(Number(prefs.summaryFretLabelOffsetXPx ?? 0)))),
    );
    setSummaryFretLabelLaneWidthPx(
      Math.max(10, Math.min(80, Math.round(Number(prefs.summaryFretLabelLaneWidthPx ?? 18)))),
    );
    setSummaryCardMinWidthPx(prefs.summaryCardMinWidthPx);
    setSummaryNavArrowSizePx(prefs.summaryNavArrowSizePx);
    setSummaryNavArrowRadiusPx(prefs.summaryNavArrowRadiusPx);
    setSummaryNavArrowBorderWidthPx(prefs.summaryNavArrowBorderWidthPx);
    setSummaryNavArrowOpacity(prefs.summaryNavArrowOpacity);
    setSummaryNavArrowGlyph(prefs.summaryNavArrowGlyph);
    setSummaryDiagramStyle(prefs.summaryDiagramStyle);
    setFirstBarreEmphasisEnabled(prefs.firstBarreEmphasisEnabled);
    setFirstBarreStrokeWidthScale(prefs.firstBarreStrokeWidthScale);
    setFirstBarreFillOpacity(prefs.firstBarreFillOpacity);
    setPrintFontStep(prefs.fontStep);
    setPrintPaper(prefs.paper);
    setPrintTwoColumnMode(prefs.twoColumnMode);
    setPrintTwoColumnGapEm(prefs.twoColumnGapEm);
    setLayoutTwoColumnGapEm(prefs.twoColumnGapEm);
  }, []);

  useEffect(() => {
    if (snapshotFromUrl) return;
    void loadDb()
      .then((d) => {
        useStudioStore.getState().hydrate(d);
      })
      .catch((err) => {
        console.error("ChordStudio: 读取本地库失败", err);
        useStudioStore.getState().hydrate({ songs: [], playlists: [] });
      });
  }, [snapshotFromUrl]);

  useEffect(() => {
    if (urlInitRef.current) return;
    urlInitRef.current = true;
    const fs = sp.get("font_size");
    if (fs != null && fs !== "") {
      const n = Number(fs);
      if (Number.isFinite(n)) {
        setPrintFontStep(
          Math.min(
            PRINT_FONT_STEP_MAX,
            Math.max(PRINT_FONT_STEP_MIN, Math.round(n)),
          ),
        );
      }
    }
    const p = sp.get("paper");
    if (p === "a4" || p === "letter" || p === "legal") {
      setPrintPaper(p);
    }
    const tc = sp.get("two_col");
    if (tc === "1" || tc === "true") setPrintTwoColumnMode(true);
    const gap = sp.get("col_gap");
    if (gap != null && gap !== "") {
      const g = Number(gap);
      if (Number.isFinite(g)) {
        const next = Math.max(0.8, Math.min(6, g));
        setPrintTwoColumnGapEm(next);
        setLayoutTwoColumnGapEm(next);
      }
    }
    const sm = sp.get("show_meta");
    if (sm === "0" || sm === "false") setPrintShowMeta(false);
  }, [sp]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const prefs: PrintPreviewPrefs = {
      showMeta: printShowMeta,
      showChordDiagrams: printShowChordDiagrams,
      summaryFretLabelFontSize,
      summaryTitleFontSize,
      summaryDiagramCols,
      summaryDiagramSvgHeightPx,
      summaryDiagramSvgWidthPx,
      summaryTitleDiagramGapPx,
      summaryDiagramFooterGapPx,
      summaryCardGapPx,
      summaryFretLabelOffsetXPx,
      summaryFretLabelLaneWidthPx,
      summaryCardMinWidthPx,
      summaryNavArrowSizePx,
      summaryNavArrowRadiusPx,
      summaryNavArrowBorderWidthPx,
      summaryNavArrowOpacity,
      summaryNavArrowGlyph,
      summaryDiagramStyle,
      firstBarreEmphasisEnabled,
      firstBarreStrokeWidthScale,
      firstBarreFillOpacity,
      fontStep: printFontStep,
      paper: printPaper,
      twoColumnMode: printTwoColumnMode,
      twoColumnGapEm: printTwoColumnGapEm,
    };
    try {
      window.localStorage.setItem(PRINT_PREVIEW_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage write errors
    }
  }, [
    printShowMeta,
    printShowChordDiagrams,
    summaryFretLabelFontSize,
    summaryTitleFontSize,
    summaryDiagramCols,
    summaryDiagramSvgHeightPx,
    summaryDiagramSvgWidthPx,
    summaryTitleDiagramGapPx,
    summaryDiagramFooterGapPx,
    summaryCardGapPx,
    summaryFretLabelOffsetXPx,
    summaryFretLabelLaneWidthPx,
    summaryCardMinWidthPx,
    summaryNavArrowSizePx,
    summaryNavArrowRadiusPx,
    summaryNavArrowBorderWidthPx,
    summaryNavArrowOpacity,
    summaryNavArrowGlyph,
    summaryDiagramStyle,
    firstBarreEmphasisEnabled,
    firstBarreStrokeWidthScale,
    firstBarreFillOpacity,
    printFontStep,
    printPaper,
    printTwoColumnMode,
    printTwoColumnGapEm,
  ]);

  useEffect(() => {
    if (!labSyncEnabled) return;
    const loadAndUpdate = () => {
      const next = loadDiagramLabLiveSyncPayload();
      if (!next) return;
      if (next.updatedAt <= labSyncUpdatedAtRef.current) return;
      labSyncUpdatedAtRef.current = next.updatedAt;
      setLabSyncPayload(next);
    };
    loadAndUpdate();
    const onStorage = (e: StorageEvent) => {
      if (e.key !== DIAGRAM_LAB_LIVE_SYNC_KEY) return;
      loadAndUpdate();
    };
    const timer = window.setInterval(loadAndUpdate, 350);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.clearInterval(timer);
    };
  }, [labSyncEnabled]);

  useEffect(() => {
    if (!labSyncEnabled || !labSyncPayload) return;
    setPrintShowMeta(labSyncPayload.showMeta);
    setPrintPaper(labSyncPayload.paper);
    setPrintTwoColumnMode(labSyncPayload.twoColumnMode);
    setPrintTwoColumnGapEm(labSyncPayload.twoColumnGapEm);
    setLayoutTwoColumnGapEm(labSyncPayload.twoColumnGapEm);
    setSummaryFretLabelFontSize(
      coerceSummaryFretLabelFontSize(labSyncPayload.summaryFretLabelFontSize),
    );
    setSummaryTitleFontSize(labSyncPayload.summaryTitleFontSize);
    setSummaryDiagramCols(labSyncPayload.summaryDiagramCols);
    setSummaryDiagramSvgHeightPx(labSyncPayload.summaryDiagramSvgHeightPx);
    // Requirement: bottom blank is fixed to 0 in print preview.
    setSummaryDiagramSvgWidthPx(labSyncPayload.summaryDiagramSvgWidthPx);
    setSummaryTitleDiagramGapPx(
      coercePrintSummaryTitleDiagramGapPx(labSyncPayload.summaryTitleDiagramGapPx),
    );
    setSummaryDiagramFooterGapPx(
      coercePrintSummaryDiagramFooterGapPx(labSyncPayload.summaryDiagramFooterGapPx),
    );
    setSummaryCardGapPx(
      coercePrintSummaryCardGapPx(labSyncPayload.summaryCardGapPx),
    );
    setSummaryFretLabelOffsetXPx(
      Math.max(
        -48,
        Math.min(48, Math.round(Number(labSyncPayload.summaryFretLabelOffsetXPx ?? 0))),
      ),
    );
    setSummaryFretLabelLaneWidthPx(
      Math.max(
        10,
        Math.min(80, Math.round(Number(labSyncPayload.summaryFretLabelLaneWidthPx ?? 18))),
      ),
    );
    setSummaryCardMinWidthPx(labSyncPayload.summaryCardMinWidthPx);
    setSummaryNavArrowSizePx(labSyncPayload.summaryNavArrowSizePx);
    setSummaryNavArrowRadiusPx(labSyncPayload.summaryNavArrowRadiusPx);
    setSummaryNavArrowBorderWidthPx(labSyncPayload.summaryNavArrowBorderWidthPx);
    setSummaryNavArrowOpacity(labSyncPayload.summaryNavArrowOpacity);
    setSummaryNavArrowGlyph(labSyncPayload.summaryNavArrowGlyph);
    setSummaryCardShadowOpacity(labSyncPayload.summaryCardShadowOpacity);
    setSummaryCardShadowBlurPx(labSyncPayload.summaryCardShadowBlurPx);
    setSummaryCardShadowOffsetYPx(labSyncPayload.summaryCardShadowOffsetYPx);
    // Requirement: hide card background option and keep plain mode.
    setFirstBarreEmphasisEnabled(labSyncPayload.firstBarreEmphasisEnabled);
    setFirstBarreStrokeWidthScale(labSyncPayload.firstBarreStrokeWidthScale);
    setFirstBarreFillOpacity(labSyncPayload.firstBarreFillOpacity);
    setSummaryChordSettingsOverride(labSyncPayload.summaryChordSettings ?? {});
    if (labSyncPayload.summaryChordSettings?.style === "handdrawn") {
      setSummaryDiagramStyle("handdrawn");
    } else {
      setSummaryDiagramStyle("normal");
    }
    setPrintShowChordDiagrams(labSyncPayload.showChordDiagrams);
    setSnapshotStyle(labSyncPayload.style);
  }, [labSyncEnabled, labSyncPayload]);

  useEffect(() => {
    const meta = printPaperMeta(printPaper);
    const id = "chord-studio-dynamic-print-page";
    let el = document.getElementById(id) as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement("style");
      el.id = id;
      document.head.appendChild(el);
    }
    // Keep print viewport geometry equal to in-app preview geometry.
    // Page content already has 12mm inner padding via .page-container, so @page margin must be 0.
    // globals.css @page defines @bottom-right; without resetting it here, @page rules cascade and
    // Chromium can emit an extra print/PDF sheet (Playwright page.pdf without pageRanges).
    el.textContent = `@page { size: ${meta.pageSizeCss}; margin: 0; @bottom-right { content: none; } }`;
    return () => {
      el?.remove();
    };
  }, [printPaper]);

  gapSliderRef.current = printTwoColumnGapEm;

  useEffect(() => {
    const id = window.setTimeout(() => {
      setLayoutTwoColumnGapEm(printTwoColumnGapEm);
    }, 180);
    return () => window.clearTimeout(id);
  }, [printTwoColumnGapEm]);

  useEffect(() => {
    const onBeforePrint = () => {
      setLayoutTwoColumnGapEm(gapSliderRef.current);
      document
        .querySelectorAll(".chord-studio-print-route .ug-score-root")
        .forEach((node) => {
          const root = node as HTMLElement;
          const nextZoom = resolvePrintPreviewZoom(root);
          root.style.setProperty("zoom", nextZoom);
          // Force reflow so Chromium system print preview picks inline zoom deterministically.
          void root.offsetHeight;
        });
      // #region agent log
      fetch(
        "http://127.0.0.1:7530/ingest/9e58b33a-d497-4dfa-a194-eaadd689525c",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Debug-Session-Id": "a2da1b",
          },
          body: JSON.stringify({
            sessionId: "a2da1b",
            hypothesisId: "H_print_inline_zoom",
            location: "SongPrintShell.tsx:beforeprint",
            message: "inline zoom applied for window.print preview",
            data: {
              roots: document.querySelectorAll(
                ".chord-studio-print-route .ug-score-root",
              ).length,
              zoom: Array.from(
                document.querySelectorAll(".chord-studio-print-route .ug-score-root"),
              ).map((node) => (node as HTMLElement).style.zoom || PRINT_SCORE_ZOOM),
            },
            timestamp: Date.now(),
          }),
        },
      ).catch(() => {});
      // #endregion
    };
    const onAfterPrint = () => {
      document
        .querySelectorAll(".chord-studio-print-route .ug-score-root")
        .forEach((node) => {
          (node as HTMLElement).style.removeProperty("zoom");
        });
    };
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", onAfterPrint);
    const media = window.matchMedia("print");
    const onPrintMediaChange = (e: MediaQueryListEvent) => {
      void e;
    };
    media.addEventListener("change", onPrintMediaChange);
    return () => {
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", onAfterPrint);
      media.removeEventListener("change", onPrintMediaChange);
    };
  }, [printTwoColumnMode, printShowMeta, printPaper, printFontStep]);

  useEffect(() => {
    const host = document.querySelector("main.chord-studio-print-column") as HTMLElement | null;
    const scrollHost = host?.querySelector('[data-score-scroll-host="1"]') as HTMLElement | null;
    void host;
    void scrollHost;
  }, [printTwoColumnMode, printShowMeta, printFontStep, printPaper, layoutTwoColumnGapEm]);

  const save = useMemo(
    () =>
      debounce(() => {
        void persistFromStore().catch(() => {});
      }, 800),
    [],
  );

  useEffect(() => {
    return useStudioStore.subscribe((state, prev) => {
      if (!state.loaded) return;
      if (state.songs === prev.songs && state.playlists === prev.playlists)
        return;
      save();
    });
  }, [save]);

  const paperPreview = useMemo(() => printPaperMeta(printPaper), [printPaper]);

  const effectiveSong: Song | undefined = useMemo(() => {
    if (labSyncEnabled && labSyncPayload) {
      const now = Date.now();
      const styleFromLab = snapshotStyle ?? labSyncPayload.style ?? defaultStyleConfig();
      return {
        id: labSyncPayload.songId || songId,
        title: labSyncPayload.title,
        artist: labSyncPayload.artist ?? "",
        rawText: labSyncPayload.rawText,
        style: styleFromLab,
        createdAt: now,
        updatedAt: now,
        sections: [],
        transposeOffset: 0,
      };
    }
    if (snapshotFromUrl) {
      const now = Date.now();
      const styleFromSnapshot = snapshotStyle ?? snapshotFromUrl.style ?? defaultStyleConfig();
      return {
        id: snapshotFromUrl.id ?? songId,
        title: snapshotFromUrl.title,
        artist: snapshotFromUrl.artist ?? "",
        rawText: snapshotFromUrl.rawText,
        style: styleFromSnapshot,
        createdAt: now,
        updatedAt: now,
        sections: [],
        transposeOffset: 0,
      };
    }
    return song ?? undefined;
  }, [labSyncEnabled, labSyncPayload, snapshotFromUrl, snapshotStyle, songId, song]);
  const effectiveLoaded = snapshotFromUrl ? true : loaded;

  useEffect(() => {
    if (!snapshotFromUrl) {
      setSnapshotStyle(null);
      return;
    }
    setSnapshotStyle(snapshotFromUrl.style ?? defaultStyleConfig());
  }, [snapshotFromUrl]);

  const scoreStyle = useMemo(() => {
    if (!effectiveSong) return defaultStyleConfig();
    const base = { ...defaultStyleConfig(), ...(effectiveSong.style ?? {}) };
    const d = printFontStep;
    const unifiedFontSize = Math.min(
      36,
      Math.max(10, Math.round(base.lyricFontSize + d)),
    );
    return {
      ...base,
      lyricFontSize: unifiedFontSize,
      chordFontSize: unifiedFontSize,
      sectionFontSize: unifiedFontSize,
    };
  }, [effectiveSong, printFontStep]);
  const summaryDiagramSettings = useMemo<Partial<ChordSettings>>(
    () => ({
      ...summaryChordSettingsOverride,
      style: summaryDiagramStyle,
      fretLabelFontSize: summaryFretLabelFontSize,
      showFingerText: false,
      showBarreText: false,
      suppressFingersCoveredByBarre: true,
    }),
    [
      summaryChordSettingsOverride,
      summaryDiagramStyle,
      summaryFretLabelFontSize,
    ],
  );

  useEffect(() => {
    // #region agent log
    fetch("http://127.0.0.1:7530/ingest/9e58b33a-d497-4dfa-a194-eaadd689525c", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Debug-Session-Id": "6e8d0b" },
      body: JSON.stringify({
        sessionId: "6e8d0b",
        runId: "pre-fix",
        hypothesisId: "H1",
        location: "components/chord-studio/SongPrintShell.tsx:summaryDiagramSettings",
        message: "print summary diagram settings",
        data: {
          summaryFretLabelFontSize,
          summaryTitleFontSize,
          summaryDiagramSvgHeightPx,
          summaryDiagramSvgWidthPx,
          summaryDiagramCols,
          summaryCardEnabled,
          summaryDiagramStyle,
        },
        timestamp: Date.now(),
      }),
    }).catch(() => {});
    // #endregion
  }, [
    summaryFretLabelFontSize,
    summaryTitleFontSize,
    summaryDiagramSvgHeightPx,
    summaryDiagramSvgWidthPx,
    summaryDiagramCols,
    summaryCardEnabled,
    summaryDiagramStyle,
  ]);

  const goEditor = useCallback(() => {
    openEditor(songId);
    router.push("/");
  }, [openEditor, router, songId]);

  const buildExportPayload = useCallback(() => {
    if (!effectiveSong) return null;
    const printUrl = buildPrintViewHref({
      songId: effectiveSong.id,
      snapshot: {
        id: effectiveSong.id,
        title: effectiveSong.title,
        artist: effectiveSong.artist,
        rawText: effectiveSong.rawText ?? "",
        style: effectiveSong.style,
      },
      paper: printPaper,
      fontStep: printFontStep,
      twoColumnMode: printTwoColumnMode,
      twoColumnGapEm: layoutTwoColumnGapEm,
      showMeta: printShowMeta,
    });
    return {
      song: {
        id: effectiveSong.id,
        title: effectiveSong.title,
        artist: effectiveSong.artist,
      },
      rawText: effectiveSong.rawText ?? "",
      style: scoreStyle,
      paper:
        printPaper === "a4"
          ? { kind: "A4" as const }
          : printPaper === "letter"
            ? { kind: "Letter" as const }
            : {
                kind: "Custom" as const,
                widthMm: paperPreview.widthMm,
                heightMm: paperPreview.heightMm,
              },
      marginsMm: { top: 12, right: 12, bottom: 12, left: 12 },
      twoColumn: printTwoColumnMode,
      twoColumnGapEm: layoutTwoColumnGapEm,
      includeMeta: printShowMeta,
      printUrl,
    };
  }, [
    effectiveSong,
    scoreStyle,
    printPaper,
    printFontStep,
    printTwoColumnMode,
    layoutTwoColumnGapEm,
    printShowMeta,
    paperPreview.widthMm,
    paperPreview.heightMm,
  ]);

  const exportProfessionalPdf = useCallback(async () => {
    if (!effectiveSong || exportingPdf) return;
    setExportingPdf(true);
    try {
      const payload = buildExportPayload();
      if (!payload) return;
      const res = await fetch("/api/export-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`导出失败：${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${effectiveSong.title || "score"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
      alert("专业 PDF 导出失败，请稍后重试。");
    } finally {
      setExportingPdf(false);
    }
  }, [
    effectiveSong,
    exportingPdf,
    buildExportPayload,
  ]);

  if (!effectiveLoaded) {
    return (
      <div className="cs-font-display flex min-h-[100dvh] items-center justify-center bg-[var(--paper)] text-lg text-[var(--muted)]">
        载入曲库…
      </div>
    );
  }

  if (!effectiveSong) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-stone-100 p-8 text-center text-stone-700">
        <p className="text-sm">未找到该歌曲，可能链接已失效。</p>
        <Link
          href="/"
          className="cs-control h-auto rounded-xl bg-white px-4 py-2 text-sm font-medium text-stone-800 hover:bg-stone-50"
        >
          返回 ChordStudio
        </Link>
      </div>
    );
  }

  return (
    <ThemeRoot>
      <div className="chord-studio-print-route flex h-dvh max-h-dvh min-h-0 flex-col overflow-hidden bg-stone-100 text-[var(--ink)]">
        <header className="chord-studio-no-print cs-toolbar shrink-0 shadow-sm">
          <Link
            href="/"
            title="主页"
            aria-label="主页"
            className="cs-icon-btn cs-control cs-btn-icon cs-btn-secondary h-auto rounded-lg px-2.5 py-1.5 text-sm"
          >
            <HomeDuotoneIcon />
          </Link>
          <button
            type="button"
            onClick={goEditor}
            title="返回编辑器"
            aria-label="返回编辑器"
            className="cs-icon-btn cs-control cs-btn-icon cs-btn-secondary h-auto rounded-lg px-2.5 py-1.5 text-sm"
          >
            <BackDuotoneIcon />
          </button>
          <span className="hidden h-4 w-px bg-stone-200 sm:block" aria-hidden />
          <h1 className="min-w-0 flex-1 truncate text-sm font-semibold text-stone-900 sm:text-base">
            打印 · {effectiveSong.title}
          </h1>
          <button
            type="button"
            onClick={() => window.print()}
            className="cs-control cs-btn-icon cs-btn-secondary h-auto rounded-lg px-3 py-1.5 text-xs font-medium sm:text-sm"
          >
            <PrintIcon />
            打印预览
          </button>
          <button
            type="button"
            onClick={exportProfessionalPdf}
            disabled={exportingPdf}
            className="cs-control cs-btn-icon cs-btn-primary h-auto rounded-lg px-3 py-1.5 text-xs font-medium disabled:opacity-60 sm:text-sm"
          >
            <PdfIcon />
            {exportingPdf ? "导出中..." : "导出PDF"}
          </button>
        </header>
        <p className="chord-studio-no-print border-b border-stone-100 bg-white px-3 py-1.5 text-[11px] leading-relaxed text-stone-500">
          <span>{PRINT_BROWSER_HINT}</span>
          {labSyncEnabled ? (
            <span className="ml-2 inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
              {labSyncPayload ? "已连接 Diagram Lab 实时同步" : "等待 Diagram Lab 同步数据..."}
            </span>
          ) : null}
        </p>

        <div className="chord-studio-print-grid cs-split-shell flex-col overflow-hidden lg:flex-row">
          <main className="chord-studio-print-column flex min-h-0 min-w-0 flex-1 flex-col overflow-x-auto overflow-y-hidden border-stone-200/80 lg:border-r">
            {printTwoColumnMode &&
            printTwoColumnGapEm !== layoutTwoColumnGapEm ? (
              <p className="chord-studio-no-print shrink-0 border-b border-amber-200/80 bg-amber-50 px-3 py-1.5 text-center text-[11px] text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-100">
                排版更新中…（双栏间距已调整，稍候同步预览）
              </p>
            ) : null}
            <div
              id="score-container"
              className={`min-h-0 min-w-0 flex-1 flex flex-col ${
                printShowMeta ? "" : "score-print-hide-meta"
              }`.trim()}
              style={{
                ["--paper-height-mm" as string]: `${paperPreview.heightMm}mm`,
                ["--chord-diagram-summary-svg-h" as string]: `${summaryDiagramSvgHeightPx}px`,
                ["--chord-diagram-summary-card-h" as string]: "0px",
                ["--chord-diagram-summary-svg-w" as string]: `${summaryDiagramSvgWidthPx}px`,
                ["--chord-diagram-summary-title-gap" as string]: `${summaryTitleDiagramGapPx}px`,
                ["--chord-diagram-summary-title-font-size" as string]: `${summaryTitleFontSize}px`,
                ["--chord-diagram-summary-footer-gap" as string]: `${summaryDiagramFooterGapPx}px`,
                ["--chord-diagram-summary-gap" as string]: `${summaryCardGapPx}px`,
                ["--chord-diagram-summary-fret-label-offset-x" as string]: `${summaryFretLabelOffsetXPx}px`,
                ["--chord-diagram-summary-fret-label-lane-w" as string]: `${summaryFretLabelLaneWidthPx}px`,
                ["--chord-diagram-summary-card-min-w" as string]: `${summaryCardMinWidthPx}px`,
                ["--chord-diagram-summary-nav-size" as string]: `${summaryNavArrowSizePx}px`,
                ["--chord-diagram-summary-nav-radius" as string]: `${summaryNavArrowRadiusPx}px`,
                ["--chord-diagram-summary-nav-border-w" as string]: `${summaryNavArrowBorderWidthPx}px`,
                ["--chord-diagram-summary-nav-opacity" as string]: String(summaryNavArrowOpacity),
                ["--chord-diagram-summary-shadow-opacity" as string]: String(summaryCardShadowOpacity),
                ["--chord-diagram-summary-shadow-blur" as string]: `${summaryCardShadowBlurPx}px`,
                ["--chord-diagram-summary-shadow-offset-y" as string]: `${summaryCardShadowOffsetYPx}px`,
                ["--chord-diagram-summary-card-border-w" as string]: "0px",
                ["--chord-diagram-summary-card-bg" as string]: "transparent",
                ["--chord-diagram-summary-card-radius" as string]: "0px",
                ["--chord-diagram-summary-card-padding" as string]: "0px",
              }}
            >
              <ChordScoreSheet
                song={effectiveSong}
                rawText={effectiveSong.rawText ?? ""}
                metaTitle={effectiveSong.title}
                metaArtist={effectiveSong.artist || " "}
                scoreStyle={scoreStyle}
                printShowMeta={printShowMeta}
                printShowChordDiagrams={printShowChordDiagrams}
                printTwoColumnMode={printTwoColumnMode}
                printTwoColumnGapEm={layoutTwoColumnGapEm}
                paperPreview={paperPreview}
                paged
                showOuterFrame={false}
                summaryDiagramSettings={summaryDiagramSettings}
                summaryFirstBarreEmphasis={{
                  enabled: firstBarreEmphasisEnabled,
                  strokeWidthScale: firstBarreStrokeWidthScale,
                  fillOpacity: firstBarreFillOpacity,
                }}
                summaryDiagramLayout={{
                  cols: summaryDiagramCols,
                  svgHeightPx: summaryDiagramSvgHeightPx,
                  svgWidthPx: summaryDiagramSvgWidthPx,
                  cardHeightPx: 0,
                  cardMinWidthPx: summaryCardMinWidthPx,
                  navArrowSizePx: summaryNavArrowSizePx,
                  navArrowRadiusPx: summaryNavArrowRadiusPx,
                  navArrowBorderWidthPx: summaryNavArrowBorderWidthPx,
                  navArrowOpacity: summaryNavArrowOpacity,
                  navArrowGlyph: summaryNavArrowGlyph,
                  cardShadowOpacity: summaryCardShadowOpacity,
                  cardShadowBlurPx: summaryCardShadowBlurPx,
                  cardShadowOffsetYPx: summaryCardShadowOffsetYPx,
                  cardEnabled: false,
                  titleDiagramGapPx: summaryTitleDiagramGapPx,
                  diagramFooterGapPx: summaryDiagramFooterGapPx,
                  cardGapPx: summaryCardGapPx,
                  fretLabelOffsetXPx: summaryFretLabelOffsetXPx,
                  fretLabelLaneWidthPx: summaryFretLabelLaneWidthPx,
                }}
              />
            </div>
          </main>
          <div className="chord-studio-no-print cs-sidepanel h-auto max-h-[40vh] w-full border-t border-stone-200 bg-white lg:h-auto lg:max-h-none lg:w-[min(300px,100%)] lg:border-t-0">
            <div className="cs-sidepanel-scroll">
              <StylePanel
                songId={songId}
                songOverride={effectiveSong}
                onStyleChange={
                  snapshotFromUrl
                    ? (nextStyle) => setSnapshotStyle(nextStyle)
                    : undefined
                }
                embedded
                showColumnControls={false}
                printControls={{
                  showMeta: printShowMeta,
                  setShowMeta: setPrintShowMeta,
                  showChordDiagrams: printShowChordDiagrams,
                  setShowChordDiagrams: setPrintShowChordDiagrams,
                  summaryDiagramCols,
                  setSummaryDiagramCols,
                  summaryDiagramSvgHeightPx,
                  setSummaryDiagramSvgHeightPx,
                  summaryDiagramSvgWidthPx,
                  setSummaryDiagramSvgWidthPx,
                  summaryTitleDiagramGapPx,
                  setSummaryTitleDiagramGapPx,
                  summaryDiagramFooterGapPx,
                  setSummaryDiagramFooterGapPx,
                  summaryCardGapPx,
                  setSummaryCardGapPx: (v) =>
                    setSummaryCardGapPx(coercePrintSummaryCardGapPx(v)),
                  summaryFretLabelOffsetXPx,
                  setSummaryFretLabelOffsetXPx,
                  summaryFretLabelLaneWidthPx,
                  setSummaryFretLabelLaneWidthPx,
                  summaryCardMinWidthPx,
                  setSummaryCardMinWidthPx,
                  summaryNavArrowSizePx,
                  setSummaryNavArrowSizePx,
                  summaryNavArrowRadiusPx,
                  setSummaryNavArrowRadiusPx,
                  summaryNavArrowBorderWidthPx,
                  setSummaryNavArrowBorderWidthPx,
                  summaryNavArrowOpacity,
                  setSummaryNavArrowOpacity,
                  summaryNavArrowGlyph,
                  setSummaryNavArrowGlyph,
                  summaryFretLabelFontSize,
                  setSummaryFretLabelFontSize: (v) =>
                    setSummaryFretLabelFontSize(coerceSummaryFretLabelFontSize(v)),
                  summaryTitleFontSize,
                  setSummaryTitleFontSize,
                  firstBarreEmphasisEnabled,
                  setFirstBarreEmphasisEnabled,
                  firstBarreStrokeWidthScale,
                  setFirstBarreStrokeWidthScale,
                  firstBarreFillOpacity,
                  setFirstBarreFillOpacity,
                  summaryCardEnabled: false,
                  summaryDiagramStyle,
                  setSummaryDiagramStyle,
                  fontStep: printFontStep,
                  decFont: () =>
                    setPrintFontStep((s) =>
                      Math.max(PRINT_FONT_STEP_MIN, s - 1),
                    ),
                  incFont: () =>
                    setPrintFontStep((s) =>
                      Math.min(PRINT_FONT_STEP_MAX, s + 1),
                    ),
                  fontStepMin: PRINT_FONT_STEP_MIN,
                  fontStepMax: PRINT_FONT_STEP_MAX,
                  paper: printPaper,
                  setPaper: setPrintPaper,
                  twoColumnMode: printTwoColumnMode,
                  setTwoColumnMode: setPrintTwoColumnMode,
                  twoColumnGapEm: printTwoColumnGapEm,
                  setTwoColumnGapEm: setPrintTwoColumnGapEm,
                  printView: true,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </ThemeRoot>
  );
}
