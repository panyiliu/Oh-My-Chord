"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { parseSongChordly, ParseChordlyError } from "@/lib/parser/parseChordly";
import {
  detectUgFormat,
  extractUgMeta,
  parseUgByTemplate,
} from "@/lib/parser/ugSourceParser";
import { readFetchApiToken } from "@/lib/fetchPrefs";
import { printPaperMeta, type PrintPaperSize } from "@/lib/printPaper";
import { buildPrintViewHref, buildPrintViewHrefShort } from "@/lib/printViewSnapshot";
import { readUgTemplate } from "@/lib/ugTemplatePrefs";
import { readTmpRawDumpPrefs } from "@/lib/tmpRawDumpPrefs";
import { defaultStyleConfig, type UgTemplateMeta } from "@/lib/types";
import { useStudioStore } from "@/store/useStudioStore";
import { ChordScoreSheet } from "@/components/chord-studio/ChordScoreSheet";
import { applyTransposeIfNeeded } from "@/components/chord-studio/chordScoreSheetUtils";
import { SectionDnDList } from "@/components/chord-studio/SectionDnDList";
import { StylePanel } from "@/components/chord-studio/StylePanel";
import { useLinkedScroll } from "@/components/chord-studio/useLinkedScroll";

const LIVE_MERGE_MS = 380;
const PRINT_FONT_STEP_MIN = -6;
const PRINT_FONT_STEP_MAX = 10;

function PreviewIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
      <path
        d="M2.2 10s2.9-5 7.8-5 7.8 5 7.8 5-2.9 5-7.8 5-7.8-5-7.8-5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="10"
        cy="10"
        r="2.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

function BackLibraryIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
      <path
        d="M8.6 4.2 2.8 10l5.8 5.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3.2 10H16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SaveIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
      <path
        d="M4 3.5h10.8L17 5.7V16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6 3.5V8h7V3.5M6.2 13.2h7.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ParseIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
      <path
        d="M3.8 4.2h9.4a1 1 0 0 1 1 1v3.4a1 1 0 0 1-1 1H3.8a1 1 0 0 1-1-1V5.2a1 1 0 0 1 1-1Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.2 13.8h7.6M6.2 16h5.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="m14.6 11.8 2.1 2.1m0 0-2.1 2.1m2.1-2.1H12.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
        d="M12 2.8V7h4.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10 9.2v6.2m0 0 2.2-2.2M10 15.4 7.8 13.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
      <path
        d="m10 4 1.3.3.8 1.2 1.6.4 1.1-.8 1 1-1 1.1.4 1.6 1.2.8.3 1.3-.3 1.3-1.2.8-.4 1.6 1 1.1-1 1-1.1-.8-1.6.4-.8 1.2L10 16l-1.3-.3-.8-1.2-1.6-.4-1.1.8-1-1 1-1.1-.4-1.6-1.2-.8L4 10l.3-1.3 1.2-.8.4-1.6-1-1.1 1-1 1.1.8 1.6-.4.8-1.2z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10 7.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

export function SongEditorShell({ songId }: { songId: string }) {
  const song = useStudioStore((s) => s.songs.find((x) => x.id === songId));
  const upsert = useStudioStore((s) => s.upsertSong);
  const close = useStudioStore((s) => s.closeEditor);
  const applyTranspose = useStudioStore((s) => s.applyTranspose);
  const persistUi = useStudioStore((s) => s.persistUi);
  const setPersistUi = useStudioStore((s) => s.setPersistUi);
  const setSettingsOpen = useStudioStore((s) => s.setSettingsOpen);

  const [draftRaw, setDraftRaw] = useState("");
  const [draftTitle, setDraftTitle] = useState("");
  const [draftArtist, setDraftArtist] = useState("");
  const [parseError, setParseError] = useState<string | null>(null);
  const [printShowMeta, setPrintShowMeta] = useState(false);
  const [printFontStep, setPrintFontStep] = useState(0);
  const [printPaper, setPrintPaper] = useState<PrintPaperSize>("a4");
  const [printTwoColumnMode, setPrintTwoColumnMode] = useState(false);
  const [fetchingMode, setFetchingMode] = useState<"api" | "simulate" | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [fetchLogOpen, setFetchLogOpen] = useState(false);
  const [fetchLogs, setFetchLogs] = useState<string[]>([]);
  const [fetchDone, setFetchDone] = useState(false);
  const [fetchPromptUrl, setFetchPromptUrl] = useState("");
  const [parseNotice, setParseNotice] = useState<string | null>(null);
  const [unsupportedFormatNotice, setUnsupportedFormatNotice] = useState<
    string | null
  >(null);
  const ugDetectedRef = useRef(false);
  const draftEditedRef = useRef(false);
  const draftRawRef = useRef("");
  const rawScrollRef = useRef<HTMLTextAreaElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const prevEditorSongId = useRef<string | null>(null);
  const { syncFromLeft, syncFromRight } = useLinkedScroll({
    leftRef: rawScrollRef,
    rightRef: previewScrollRef,
  });

  /** 当前抓取目标 URL（用于「打开验证窗口」） */
  const fetchTargetUrlRef = useRef<string | null>(null);
  const fetchRunIdRef = useRef(0);
  const pollAbortRef = useRef<AbortController | null>(null);

  draftRawRef.current = draftRaw;

  /** 仅切换歌曲时从 store 拉草稿，避免 live merge 的 upsert 把 draftEditedRef 清掉 */
  useEffect(() => {
    if (!song) return;
    if (prevEditorSongId.current === songId) return;
    // Switching songs should stop any in-flight verify polling.
    pollAbortRef.current?.abort();
    draftEditedRef.current = false;
    setDraftRaw(song.rawText ?? "");
    setDraftTitle(song.title ?? "");
    setDraftArtist(song.artist ?? "");
    setFetchPromptUrl("");
    ugDetectedRef.current = detectUgFormat(song.rawText ?? "", readUgTemplate());
    prevEditorSongId.current = songId;
  }, [songId, song]);

  useEffect(() => {
    return () => {
      // Avoid background polling and "setState after unmount" edge cases.
      pollAbortRef.current?.abort();
    };
  }, []);

  /** 防抖：原始稿变更时合并进当前段落顺序，不重置顺序；移调照旧叠回 */
  useEffect(() => {
    if (!songId) return;
    if (!draftEditedRef.current) return;
    const id = window.setTimeout(() => {
      if (!draftEditedRef.current) return;
      const raw = draftRawRef.current;
      const cur = useStudioStore.getState().songs.find((x) => x.id === songId);
      if (!cur) return;
      try {
        const parsed = parseSongChordly(raw, undefined, {
          implicitSongHeader: false,
        });
        const next = applyTransposeIfNeeded(
          {
            ...cur,
            rawText: raw,
            key: parsed.key,
            capo: parsed.capo,
            speed: parsed.speed,
            transposeMeta: parsed.transposeMeta,
          },
          parsed.sections,
        );
        upsert(next);
        setParseError(null);
      } catch (e) {
        if (e instanceof ParseChordlyError) {
          setParseError(`无法解析第 ${e.lineNumber} 行附近：${e.message}`);
        } else {
          setParseError(e instanceof Error ? e.message : "解析失败");
        }
      }
    }, LIVE_MERGE_MS);
    return () => window.clearTimeout(id);
  }, [draftRaw, songId, upsert]);

  const applyFullParseFromRaw = useCallback(
    (
      raw: string,
      metaOverride?: {
        title?: string;
        artist?: string;
        key?: string;
        capo?: number;
      },
    ) => {
      setParseError(null);
      try {
        const parsed = parseSongChordly(raw, undefined, {
          implicitSongHeader: false,
        });
        const cur = useStudioStore.getState().songs.find((x) => x.id === songId);
        if (!cur) return;
        const hasTitleLine = /^title\s*:/im.test(raw);
        const hasArtistLine = /^artist\s*:/im.test(raw);
        const nextMetaTitle = metaOverride?.title?.trim();
        const nextMetaArtist = metaOverride?.artist?.trim();
        const nextTitle = hasTitleLine
          ? parsed.title
          : nextMetaTitle || draftTitle.trim() || cur.title;
        const nextArtist = hasArtistLine
          ? parsed.artist
          : nextMetaArtist || draftArtist.trim() || cur.artist;
        const next = applyTransposeIfNeeded(
          {
            ...cur,
            rawText: raw,
            title: nextTitle,
            artist: nextArtist,
            key: metaOverride?.key ?? parsed.key,
            capo: metaOverride?.capo ?? parsed.capo,
            speed: parsed.speed,
            transposeMeta: parsed.transposeMeta,
          },
          parsed.sections,
        );
        upsert(next);
        setDraftTitle(next.title);
        setDraftArtist(next.artist);
      } catch (e) {
        if (e instanceof ParseChordlyError) {
          setParseError(`无法解析第 ${e.lineNumber} 行附近：${e.message}`);
        } else {
          setParseError(e instanceof Error ? e.message : "解析失败");
        }
      }
    },
    [songId, upsert, draftTitle, draftArtist],
  );

  const doParse = useCallback(() => {
    if (!song) return;
    const template = readUgTemplate();
    const isUg = detectUgFormat(draftRaw, template) || ugDetectedRef.current;
    if (!isUg) {
      setUnsupportedFormatNotice("格式暂不支持，请尝试其他方式");
      return;
    }
    ugDetectedRef.current = true;
    const { cleanedRaw, meta, missingMeta } = parseUgByTemplate(draftRaw, template);
    draftEditedRef.current = true;
    setDraftRaw(cleanedRaw);
    if (meta.title) setDraftTitle(meta.title);
    if (meta.artist) setDraftArtist(meta.artist);
    setParseNotice("解析完成");
    applyFullParseFromRaw(cleanedRaw, meta);
    void missingMeta;
  }, [song, draftRaw, applyFullParseFromRaw]);

  const doSave = useCallback(() => {
    if (!song) return;
    upsert({
      ...song,
      rawText: draftRaw,
      title: draftTitle.trim() || song.title,
      artist: draftArtist.trim(),
      updatedAt: Date.now(),
    });
  }, [song, draftRaw, draftTitle, draftArtist, upsert]);

  const extractFetchedText = (payload: unknown): string | null => {
    if (!payload || typeof payload !== "object") return null;
    const r = payload as Record<string, unknown>;
    if (typeof r.data === "string" && r.data.trim() !== "") return r.data;
    if (typeof r.text === "string" && r.text.trim() !== "") return r.text;
    if (
      r.result &&
      typeof r.result === "object" &&
      typeof (r.result as Record<string, unknown>).data === "string"
    ) {
      const data = (r.result as Record<string, unknown>).data as string;
      if (data.trim() !== "") return data;
    }
    return null;
  };

  const extractFetchedMeta = (payload: unknown): UgTemplateMeta => {
    if (!payload || typeof payload !== "object") return {};
    const meta =
      (payload as Record<string, unknown>).meta &&
      typeof (payload as Record<string, unknown>).meta === "object"
        ? ((payload as Record<string, unknown>).meta as Record<string, unknown>)
        : null;
    if (!meta) return {};
    return {
      title: typeof meta.title === "string" ? meta.title.trim() || undefined : undefined,
      artist: typeof meta.artist === "string" ? meta.artist.trim() || undefined : undefined,
      key: typeof meta.key === "string" ? meta.key.trim() || undefined : undefined,
      capo: typeof meta.capo === "number" && Number.isFinite(meta.capo) ? meta.capo : undefined,
    };
  };

  // Prefs/template derived values must be declared before fetchFromUrl
  // to avoid "Cannot access ... before initialization" runtime TDZ errors.
  const hasFetchApiToken = readFetchApiToken() !== "";
  const ugTemplate = readUgTemplate();
  const tmpRawDumpPrefs = readTmpRawDumpPrefs();

  const fetchFromUrl = useCallback(
    async (mode: "api" | "simulate") => {
      if (fetchingMode) return;
      const url = fetchPromptUrl.trim();
      if (!url) return;
      const runId = ++fetchRunIdRef.current;
      pollAbortRef.current?.abort();
      const abortController = new AbortController();
      pollAbortRef.current = abortController;
      fetchTargetUrlRef.current = url;
      const appendLog = (line: string) =>
        setFetchLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${line}`]);
      setFetchLogs([]);
      setFetchDone(false);
      setFetchLogOpen(true);
      setFetchingMode(mode);
      setParseError(null);
      setParseNotice(null);
      setUnsupportedFormatNotice(null);
      appendLog(`开始抓取（模式：${mode === "api" ? "API" : "模拟"}）`);
      appendLog(`目标地址：${url}`);
      try {
        const apiToken = mode === "api" ? readFetchApiToken() : "";
        if (mode === "api" && !apiToken) {
          throw new Error("请先在设置里配置抓取 API Token。");
        }
        appendLog("请求已发送，等待服务返回...");
        const resp = await fetch("/api/fetch-from-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: abortController.signal,
          body: JSON.stringify({
            url,
            mode,
            apiToken,
            tmpDumpEnabled: tmpRawDumpPrefs.tmpDumpEnabled,
            tmpRetentionDays: tmpRawDumpPrefs.tmpRetentionDays,
          }),
        });
        const payload = (await resp.json()) as unknown;
        appendLog(`收到响应：HTTP ${resp.status}`);
        if (
          payload &&
          typeof payload === "object" &&
          (payload as Record<string, unknown>).meta &&
          typeof (payload as Record<string, unknown>).meta === "object"
        ) {
          const meta = (payload as Record<string, unknown>).meta as Record<string, unknown>;
          if (typeof meta.source === "string") {
            appendLog(`数据来源：${meta.source}`);
          }
          if (typeof meta.phase === "string") {
            appendLog(`阶段：${meta.phase}`);
          }
        }
        if (!resp.ok) {
          const msg =
            payload &&
            typeof payload === "object" &&
            typeof (payload as Record<string, unknown>).message === "string"
              ? ((payload as Record<string, unknown>).message as string)
              : `抓取失败（HTTP ${resp.status}）`;
          throw new Error(msg);
        }
        if (
          payload &&
          typeof payload === "object" &&
          (payload as Record<string, unknown>).status === "error"
        ) {
          const msg =
            typeof (payload as Record<string, unknown>).message === "string"
              ? ((payload as Record<string, unknown>).message as string)
              : "抓取失败";
          throw new Error(msg);
        }

        const sleep = (ms: number, signal?: AbortSignal) =>
          new Promise<void>((resolve, reject) => {
            const t = window.setTimeout(() => resolve(), ms);
            if (!signal) return;
            if (signal.aborted) {
              window.clearTimeout(t);
              reject(new DOMException("Aborted", "AbortError"));
              return;
            }
            signal.addEventListener(
              "abort",
              () => {
                window.clearTimeout(t);
                reject(new DOMException("Aborted", "AbortError"));
              },
              { once: true },
            );
          });

        let pollPayload: unknown = payload;
        if (
          mode === "simulate" &&
          payload &&
          typeof payload === "object"
        ) {
          const p = payload as Record<string, unknown>;
          const needsPoll =
            p.needsPoll === true ||
            p.status === "auto_resolving" ||
            p.status === "verifying";
          if (needsPoll) {
            appendLog(
              "进入验证/自动恢复流程：将轮询 /api/fetch-verify-status（最长约 120s）…",
            );
            const deadline = Date.now() + 120_000;
            while (Date.now() < deadline) {
              if (runId !== fetchRunIdRef.current) return;
              const stResp = await fetch("/api/fetch-verify-status", {
                signal: abortController.signal,
              });
              const stJson = (await stResp.json()) as Record<string, unknown>;
              if (typeof stJson.message === "string" && stJson.message) {
                appendLog(stJson.message as string);
              }
              if (
                stJson.meta &&
                typeof stJson.meta === "object" &&
                typeof (stJson.meta as Record<string, unknown>).phase === "string"
              ) {
                appendLog(
                  `阶段：${(stJson.meta as Record<string, unknown>).phase as string}`,
                );
              }
              if (stJson.status === "verified") {
                pollPayload = stJson;
                appendLog("验证完成，已取得谱面文本。");
                break;
              }
              if (stJson.status === "timeout") {
                throw new Error(
                  typeof stJson.message === "string"
                    ? stJson.message
                    : "验证超时，请重试。",
                );
              }
              if (stJson.status === "error") {
                throw new Error(
                  typeof stJson.message === "string"
                    ? stJson.message
                    : "验证失败",
                );
              }
              if (!stResp.ok) {
                throw new Error(`verify_status HTTP ${stResp.status}`);
              }
              await sleep(1000, abortController.signal);
            }
            if (
              pollPayload &&
              typeof pollPayload === "object" &&
              (pollPayload as Record<string, unknown>).status !== "verified"
            ) {
              throw new Error("验证等待超时，请重试或检查验证窗口。");
            }
          }
        }

        const fetched = extractFetchedText(pollPayload);
        if (!fetched) {
          throw new Error("抓取成功但未返回可用文本");
        }
        appendLog(`抓取成功，文本长度 ${fetched.length}，正在替换 RAW 并解析...`);
        draftEditedRef.current = true;
        setDraftRaw(fetched);
        const textMeta = extractUgMeta(fetched, ugTemplate);
        const fetchedMeta = extractFetchedMeta(pollPayload);
        const mergedMeta: UgTemplateMeta = {
          title: textMeta.title ?? fetchedMeta.title,
          artist: textMeta.artist ?? fetchedMeta.artist,
          key: textMeta.key ?? fetchedMeta.key,
          capo: textMeta.capo ?? fetchedMeta.capo,
        };
        applyFullParseFromRaw(fetched, mergedMeta);
        setParseNotice("解析完成");
        appendLog("完成。可手动关闭日志窗口。");
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") {
          appendLog("已取消。");
          appendLog("可手动关闭日志窗口。");
        } else {
          const msg = e instanceof Error ? e.message : "抓取失败";
          setParseError(msg);
          appendLog(`失败：${msg}`);
          appendLog("可手动关闭日志窗口。");
        }
      } finally {
        setFetchingMode(null);
        setFetchDone(true);
        if (pollAbortRef.current === abortController) {
          pollAbortRef.current = null;
        }
      }
    },
    [applyFullParseFromRaw, fetchingMode, fetchPromptUrl, tmpRawDumpPrefs, ugTemplate],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        doSave();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        doParse();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doSave, doParse]);

  useEffect(() => {
    if (persistUi.status !== "saved") return;
    const t = window.setTimeout(() => {
      setPersistUi({ status: "idle" });
    }, 2600);
    return () => window.clearTimeout(t);
  }, [persistUi.status, persistUi.at, setPersistUi]);

  useEffect(() => {
    if (!unsupportedFormatNotice) return;
    const t = window.setTimeout(() => {
      setUnsupportedFormatNotice(null);
    }, 3000);
    return () => window.clearTimeout(t);
  }, [unsupportedFormatNotice]);

  useEffect(() => {
    if (!song) return;
    // When user is not actively editing the raw textarea, keep it in sync with
    // the latest transposed/parsed `song.rawText` so preview updates reliably.
    if (!draftEditedRef.current && typeof song.rawText === "string" && song.rawText !== draftRaw) {
      setDraftRaw(song.rawText);
    }
    const sectionChordSample =
      song.sections?.[0]?.lines?.[0]?.chords?.[0]?.chord ?? "";
    const draftPrefix = draftRaw.slice(0, 80);
    // #region agent log
    fetch("http://127.0.0.1:7530/ingest/9e58b33a-d497-4dfa-a194-eaadd689525c", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Debug-Session-Id": "9ee376",
      },
      body: JSON.stringify({
        sessionId: "9ee376",
        runId: `moveobserve_${Date.now()}`,
        hypothesisId: "H1",
        location: "SongEditorShell.tsx:transposeOffset:observe",
        message: "transposeOffset changed; log raw draft prefix + chord sample",
        data: {
          songId: song.id,
          transposeOffset: song.transposeOffset,
          draftRawPrefix: draftPrefix,
          sectionChordSample,
        },
        timestamp: Date.now(),
      }),
    }).catch(() => {});
    // #endregion
  }, [songId, song, draftRaw]);

  useEffect(() => {
    const meta = printPaperMeta(printPaper);
    const id = "chord-studio-dynamic-print-page";
    let el = document.getElementById(id) as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement("style");
      el.id = id;
      document.head.appendChild(el);
    }
    // Keep editor print geometry aligned with /print route.
    el.textContent = `@page { size: ${meta.pageSizeCss}; margin: 0; @bottom-right { content: none; } }`;
    return () => {
      el?.remove();
    };
  }, [printPaper]);

  const paperPreview = useMemo(() => printPaperMeta(printPaper), [printPaper]);

  const scoreStyle = useMemo(() => {
    const base = { ...defaultStyleConfig(), ...(song?.style ?? {}) };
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
  }, [song?.style, printFontStep]);

  const printViewHref = useMemo(() => {
    if (!song) return `/print/${songId}`;
    return buildPrintViewHref({
      songId,
      snapshot: {
        id: song.id,
        title: draftTitle.trim() || song.title,
        artist: draftArtist.trim() || song.artist,
        rawText: draftRaw,
        style: song.style,
      },
      paper: printPaper,
      fontStep: printFontStep,
      twoColumnMode: printTwoColumnMode,
      showMeta: printShowMeta,
      showChordDiagrams: false,
    });
  }, [
    song,
    songId,
    draftTitle,
    draftArtist,
    draftRaw,
    printPaper,
    printFontStep,
    printTwoColumnMode,
    printShowMeta,
  ]);

  const buildExportPayload = useCallback(() => {
    if (!song) return null;
    return {
      song: {
        id: song.id,
        title: draftTitle.trim() || song.title,
        artist: draftArtist.trim() || song.artist || "",
      },
      rawText: draftRaw,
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
      twoColumnGapEm: 2,
      includeMeta: printShowMeta,
      printUrl: printViewHref,
    };
  }, [
    song,
    draftTitle,
    draftArtist,
    draftRaw,
    scoreStyle,
    printPaper,
    paperPreview.widthMm,
    paperPreview.heightMm,
    printTwoColumnMode,
    printShowMeta,
    printViewHref,
  ]);

  const exportProfessionalPdf = useCallback(async () => {
    if (!song || exportingPdf) return;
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
      a.download = `${payload.song.title || "score"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
      alert("导出PDF失败，请稍后重试。");
    } finally {
      setExportingPdf(false);
    }
  }, [song, exportingPdf, buildExportPayload]);

  if (!song) {
    return (
      <div className="p-8 text-sm text-[var(--muted)]">未找到该歌曲。</div>
    );
  }

  return (
    <div className="chord-studio-editor-shell flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[color-mix(in_oklab,var(--surface)_90%,transparent)]">
      <header className="chord-studio-no-print cs-toolbar flex-col sm:px-4">
        <div className="flex w-full flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={close}
              title="返回曲库"
              aria-label="返回曲库"
              className="cs-btn cs-btn-secondary cs-btn-icon h-auto rounded-xl text-sm transition"
            >
              <BackLibraryIcon />
            </button>
            <button
              type="button"
              onClick={doSave}
              title="保存"
              aria-label="保存"
              className="cs-btn cs-btn-primary cs-btn-icon h-auto rounded-xl px-3 text-sm font-medium transition"
            >
              <span className="flex items-center gap-1">
                <SaveIcon />
                <span>保存</span>
              </span>
            </button>
            <button
              type="button"
              onClick={doParse}
              title="解析"
              aria-label="解析"
              className="cs-btn cs-btn-primary cs-btn-icon h-auto rounded-xl px-3 text-sm font-medium transition"
            >
              <span className="flex items-center gap-1">
                <ParseIcon />
                <span>解析</span>
              </span>
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={fetchPromptUrl}
              onChange={(e) => setFetchPromptUrl(e.target.value)}
              placeholder="https://..."
              spellCheck={false}
              className="cs-control h-auto min-w-[14rem] flex-1 rounded-xl bg-white/90 px-3 py-1.5 text-sm text-stone-800 shadow-inner outline-none ring-amber-600/20 focus:ring-2"
              aria-label="抓取网址"
            />
            <button
              type="button"
              onClick={() => {
                void fetchFromUrl("api");
              }}
              disabled={
                fetchingMode !== null ||
                fetchPromptUrl.trim() === "" ||
                !hasFetchApiToken
              }
              title={!hasFetchApiToken ? "未配置API" : undefined}
              className="cs-btn cs-btn-secondary h-auto rounded-xl px-4 py-1.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50"
            >
              {fetchingMode === "api" ? "抓取中…" : "抓取(API)"}
            </button>
            <button
              type="button"
              onClick={() => {
                void fetchFromUrl("simulate");
              }}
              disabled={fetchingMode !== null || fetchPromptUrl.trim() === ""}
              className="cs-btn cs-btn-secondary h-auto rounded-xl px-4 py-1.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50"
            >
              {fetchingMode === "simulate" ? "抓取中…" : "抓取(模拟)"}
            </button>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!song) return;
                const shortHref = buildPrintViewHrefShort({
                  songId,
                  snapshot: {
                    id: song.id,
                    title: draftTitle.trim() || song.title,
                    artist: draftArtist.trim() || song.artist,
                    rawText: draftRaw,
                    style: song.style,
                  },
                  paper: printPaper,
                  fontStep: printFontStep,
                  twoColumnMode: printTwoColumnMode,
                  showMeta: printShowMeta,
                  showChordDiagrams: false,
                });
                window.open(shortHref, "_blank", "noopener,noreferrer");
              }}
              title="预览"
              aria-label="预览"
              className="cs-btn cs-btn-primary cs-btn-icon h-auto rounded-xl px-3 text-sm font-medium transition"
            >
              <span className="flex items-center gap-1">
                <PreviewIcon />
                <span>预览</span>
              </span>
            </button>
            <button
              type="button"
              onClick={exportProfessionalPdf}
              disabled={exportingPdf}
              title={exportingPdf ? "导出中" : "导出PDF"}
              aria-label={exportingPdf ? "导出中" : "导出PDF"}
              className="cs-btn cs-btn-primary cs-btn-icon h-auto rounded-xl px-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="flex items-center gap-1">
                <PdfIcon />
                <span>{exportingPdf ? "导出中" : "导出PDF"}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="设置"
              aria-label="设置"
              className="cs-btn cs-btn-secondary cs-btn-icon h-auto rounded-xl px-3 text-sm font-medium transition"
            >
              <span className="flex items-center gap-1">
                <SettingsIcon />
                <span>设置</span>
              </span>
            </button>
            <span className="ml-auto hidden text-xs text-[var(--muted)] sm:inline">
              Ctrl+S 保存 · Ctrl+Enter 解析
            </span>
          {persistUi.status === "pending" ? (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-950">
              保存中…
            </span>
          ) : null}
          {persistUi.status === "saved" ? (
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-900">
              已同步
            </span>
          ) : null}
          {persistUi.status === "error" ? (
            <span
              title={persistUi.message}
              className="max-w-[10rem] truncate rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-900"
            >
              保存失败
            </span>
          ) : null}
          </div>
        </div>
        <div className="flex w-full min-w-0 flex-wrap items-end gap-2 sm:gap-3">
          <label className="flex min-w-[8rem] flex-1 flex-col text-xs text-[var(--muted)]">
            标题
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => {
                draftEditedRef.current = true;
                setDraftTitle(e.target.value);
              }}
              spellCheck={false}
              className="cs-control mt-0.5 text-sm text-stone-900"
              placeholder="歌曲标题"
            />
          </label>
          <label className="flex min-w-[8rem] flex-1 flex-col text-xs text-[var(--muted)]">
            艺人
            <input
              type="text"
              value={draftArtist}
              onChange={(e) => {
                draftEditedRef.current = true;
                setDraftArtist(e.target.value);
              }}
              spellCheck={false}
              className="cs-control mt-0.5 text-sm text-stone-900"
              placeholder="可选"
            />
          </label>
        </div>
      </header>

      {parseError ? (
        <div className="chord-studio-no-print border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">
          {parseError}
        </div>
      ) : null}
      {parseNotice ? (
        <div className="chord-studio-no-print border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">
          {parseNotice}
        </div>
      ) : null}
      {unsupportedFormatNotice ? (
        <div className="chord-studio-no-print pointer-events-none fixed left-1/2 top-5 z-[70] -translate-x-1/2">
          <div className="rounded-xl border border-amber-200 bg-amber-50/95 px-4 py-2 text-sm font-medium text-amber-900 shadow-lg backdrop-blur">
            {unsupportedFormatNotice}
          </div>
        </div>
      ) : null}
      {fetchLogOpen ? (
        <div className="chord-studio-no-print fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="cs-panel w-full max-w-2xl rounded-2xl bg-[var(--surface)] shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hair)] px-4 py-3">
              <h3 className="text-sm font-semibold text-[var(--ink)]">抓取日志</h3>
              <div className="flex flex-wrap items-center gap-2">
                {fetchingMode === "simulate" && fetchTargetUrlRef.current ? (
                  <button
                    type="button"
                    onClick={() => {
                      void (async () => {
                        const u = fetchTargetUrlRef.current;
                        if (!u) return;
                        const ts = `[${new Date().toLocaleTimeString()}]`;
                        setFetchLogs((prev) => [
                          ...prev,
                          `${ts} 请求打开验证窗口（POST /api/fetch-verify-open）…`,
                        ]);
                        try {
                          const r = await fetch("/api/fetch-verify-open", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ url: u }),
                          });
                          const j = (await r.json()) as Record<string, unknown>;
                          const msg =
                            typeof j.message === "string"
                              ? j.message
                              : `HTTP ${r.status}`;
                          setFetchLogs((prev) => [...prev, `${ts} ${msg}`]);
                        } catch (e) {
                          setFetchLogs((prev) => [
                            ...prev,
                            `${ts} ${e instanceof Error ? e.message : String(e)}`,
                          ]);
                        }
                      })();
                    }}
                    className="cs-btn cs-btn-secondary h-auto rounded-lg px-2.5 py-1 text-xs font-medium"
                  >
                    打开验证窗口
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    pollAbortRef.current?.abort();
                    setFetchLogOpen(false);
                  }}
                  className="cs-btn cs-btn-secondary h-auto rounded-lg px-2.5 py-1 text-xs"
                >
                  {fetchDone ? "关闭" : "手动关闭"}
                </button>
              </div>
            </div>
            <div className="max-h-[55vh] overflow-y-auto px-4 py-3">
              <pre className="whitespace-pre-wrap font-mono text-xs leading-5 text-stone-800">
                {fetchLogs.length > 0 ? fetchLogs.join("\n") : "准备中..."}
              </pre>
            </div>
          </div>
        </div>
      ) : null}

      <div className="chord-studio-print-grid cs-split-shell flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto lg:grid lg:min-h-0 lg:grid-cols-[minmax(200px,1fr)_minmax(240px,1.1fr)]">
          <div className="chord-studio-no-print flex min-h-0 flex-col border-b border-[var(--hair)] p-3 lg:border-b-0 lg:border-r">
            <label className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              原始稿
            </label>
            <textarea
              ref={rawScrollRef}
              value={draftRaw}
              onChange={(e) => {
                draftEditedRef.current = true;
                setDraftRaw(e.target.value);
              }}
              onScroll={syncFromLeft}
              spellCheck={false}
              className="min-h-[200px] flex-1 resize-y rounded-xl border border-stone-200/90 bg-white p-3 font-mono whitespace-pre text-stone-900 shadow-inner outline-none ring-amber-600/20 focus:ring-2 lg:min-h-0"
              style={{
                fontSize: `${scoreStyle.lyricFontSize}px`,
                lineHeight: scoreStyle.lyricLineHeight,
              }}
              placeholder="粘贴和弦谱文本…"
            />
          </div>

          <div className="chord-studio-print-column chord-studio-preview-column flex min-h-0 flex-col border-b border-[var(--hair)] lg:border-b-0 lg:border-r">
            <p className="chord-studio-no-print mb-0 shrink-0 px-1 py-1 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
              预览
            </p>
            <ChordScoreSheet
              song={song}
              rawText={draftRaw}
              metaTitle={draftTitle.trim() || song.title}
              metaArtist={draftArtist || song.artist || " "}
              scoreStyle={scoreStyle}
              printShowMeta={printShowMeta}
              printTwoColumnMode={false}
              paperPreview={paperPreview}
              paged={false}
              showOuterFrame={false}
              frameMode="editor-fixed"
              viewportMode="flush"
              scrollRef={previewScrollRef}
              onScroll={syncFromRight}
            />
          </div>
        </div>

        <div className="chord-studio-no-print cs-sidepanel h-full w-full border-t lg:w-[min(280px,100%)] lg:border-t-0">
          <div className="cs-sidepanel-scroll">
            <SectionDnDList
              songId={songId}
              draftRaw={draftRaw}
              onDraftRawChange={(raw) => {
                draftEditedRef.current = true;
                setDraftRaw(raw);
              }}
            />
            <StylePanel
              songId={songId}
              embedded
              showColumnControls={false}
              transposeControls={{
                offset: song.transposeOffset,
                dec: () => {
                  const draftPrefix = draftRaw.slice(0, 80);
                  // #region agent log
                  fetch(
                    "http://127.0.0.1:7530/ingest/9e58b33a-d497-4dfa-a194-eaadd689525c",
                    {
                      method: "POST",
                      headers: {
                        "Content-Type": "application/json",
                        "X-Debug-Session-Id": "9ee376",
                      },
                      body: JSON.stringify({
                        sessionId: "9ee376",
                        runId: `moveclick_${Date.now()}`,
                        hypothesisId: "H2",
                        location:
                          "SongEditorShell.tsx:transposeControls:dec:click",
                        message: "transpose dec clicked",
                        data: {
                          songId: song.id,
                          delta: -1,
                          transposeOffset: song.transposeOffset,
                          draftRawPrefix: draftPrefix,
                        },
                        timestamp: Date.now(),
                      }),
                    },
                  ).catch(() => {});
                  // #endregion
                  applyTranspose(song.id, -1);
                },
                inc: () => {
                  const draftPrefix = draftRaw.slice(0, 80);
                  // #region agent log
                  fetch(
                    "http://127.0.0.1:7530/ingest/9e58b33a-d497-4dfa-a194-eaadd689525c",
                    {
                      method: "POST",
                      headers: {
                        "Content-Type": "application/json",
                        "X-Debug-Session-Id": "9ee376",
                      },
                      body: JSON.stringify({
                        sessionId: "9ee376",
                        runId: `moveclick_${Date.now()}`,
                        hypothesisId: "H2",
                        location:
                          "SongEditorShell.tsx:transposeControls:inc:click",
                        message: "transpose inc clicked",
                        data: {
                          songId: song.id,
                          delta: 1,
                          transposeOffset: song.transposeOffset,
                          draftRawPrefix: draftPrefix,
                        },
                        timestamp: Date.now(),
                      }),
                    },
                  ).catch(() => {});
                  // #endregion
                  applyTranspose(song.id, 1);
                },
                reset: () => {
                  const draftPrefix = draftRaw.slice(0, 80);
                  const delta = -song.transposeOffset;
                  // #region agent log
                  fetch(
                    "http://127.0.0.1:7530/ingest/9e58b33a-d497-4dfa-a194-eaadd689525c",
                    {
                      method: "POST",
                      headers: {
                        "Content-Type": "application/json",
                        "X-Debug-Session-Id": "9ee376",
                      },
                      body: JSON.stringify({
                        sessionId: "9ee376",
                        runId: `moveclick_${Date.now()}`,
                        hypothesisId: "H2",
                        location:
                          "SongEditorShell.tsx:transposeControls:reset:click",
                        message: "transpose reset clicked",
                        data: {
                          songId: song.id,
                          delta,
                          transposeOffset: song.transposeOffset,
                          draftRawPrefix: draftPrefix,
                        },
                        timestamp: Date.now(),
                      }),
                    },
                  ).catch(() => {});
                  // #endregion
                  applyTranspose(song.id, delta);
                },
              }}
              printControls={{
                showMeta: printShowMeta,
                setShowMeta: setPrintShowMeta,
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
                showTwoColumnToggle: false,
                printPageHref: printViewHref,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
