/**
 * UG 模拟抓取 Playwright 引擎（对齐参考 `ug_fetcher.py` + `routes.py` verify 状态机）
 */

import fs from "fs";
import path from "path";
import { chromium, errors, type BrowserContext, type Page } from "playwright";
import {
  assertUsableTabText,
  getDomain,
  isBlockedHtml,
  isUgTabReady,
  preHtmlToUgText,
} from "@/lib/server/fetchTabShared";
import {
  tmpRawDumpBucketBaseDirAbs,
  tmpRawDumpSave,
} from "@/lib/server/tmpRawDump";
import { extractUgHtmlMeta } from "@/lib/parser/ugHtmlMeta";
import {
  getVerifyState,
  incrementAutoAttempts,
  markError,
  markTimeout,
  markVerified,
  resetVerify,
  setStatus,
  setVerifyData,
  startVerify,
} from "@/lib/server/ugVerifyState";

const BLOCKED_PRE_WAIT_MS = 3000;
const NORMAL_PRE_WAIT_MS = 6000;
const VERIFY_CONTENT_STABLE_WAIT_MS = 5000;
const VERIFY_WINDOW_IDLE_TTL_SECONDS = 120;
const GOTO_TIMEOUT_MS = 30_000;

const SESSION_HEADLESS = path.join(process.cwd(), ".chordly-ug-bg");
const SESSION_HEADED = path.join(process.cwd(), ".chordly-ug-verify");

let mutexChain: Promise<void> = Promise.resolve();

function withUgLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = mutexChain.then(() => fn());
  mutexChain = run.then(
    () => {},
    () => {},
  );
  return run;
}

let headlessContext: BrowserContext | null = null;
let headlessPage: Page | null = null;
let headedContext: BrowserContext | null = null;
let headedPage: Page | null = null;
let headedLastActiveAtSec = 0;

function sameTabTarget(currentUrl: string, targetUrl: string): boolean {
  try {
    const c = new URL(currentUrl);
    const t = new URL(targetUrl);
    return c.host === t.host && c.pathname === t.pathname;
  } catch {
    return false;
  }
}

function touchHeaded(): void {
  headedLastActiveAtSec = Date.now() / 1000;
}

async function applyRoutes(page: Page): Promise<void> {
  await page.route("**/*.{png,jpg,jpeg,gif,svg,ico,mp4,webm}", (route) =>
    route.abort(),
  );
  await page.route("**/*googleads*", (route) => route.abort());
  await page.route("**/*doubleclick*", (route) => route.abort());
  await page.route("**/*analytics*", (route) => route.abort());
}

async function syncCookies(
  src: BrowserContext | null,
  dst: BrowserContext | null,
): Promise<void> {
  if (!src || !dst) return;
  try {
    const cookies = await src.cookies();
    if (cookies.length) await dst.addCookies(cookies);
  } catch {
    /* ignore */
  }
}

async function closeHeadedIfIdle(): Promise<void> {
  if (!headedPage) return;
  if (headedLastActiveAtSec <= 0) return;
  if (Date.now() / 1000 - headedLastActiveAtSec < VERIFY_WINDOW_IDLE_TTL_SECONDS) {
    return;
  }
  if (headedContext) {
    try {
      await headedContext.close();
    } catch {
      /* ignore */
    }
  }
  headedContext = null;
  headedPage = null;
  headedLastActiveAtSec = 0;
}

async function ensureHeadless(): Promise<Page> {
  if (headlessPage) {
    try {
      if (!headlessPage.isClosed()) return headlessPage;
    } catch {
      /* fallthrough */
    }
  }
  if (headlessContext) {
    try {
      await headlessContext.close();
    } catch {
      /* ignore */
    }
  }
  fs.mkdirSync(SESSION_HEADLESS, { recursive: true });
  headlessContext = await chromium.launchPersistentContext(SESSION_HEADLESS, {
    headless: true,
    viewport: { width: 1400, height: 900 },
    args: ["--disable-blink-features=AutomationControlled"],
  });
  const pages = headlessContext.pages();
  headlessPage = pages[0] ?? (await headlessContext.newPage());
  await applyRoutes(headlessPage);
  return headlessPage;
}

async function ensureHeaded(): Promise<Page> {
  await closeHeadedIfIdle();
  if (headedPage) {
    try {
      if (!headedPage.isClosed()) {
        touchHeaded();
        return headedPage;
      }
    } catch {
      /* fallthrough */
    }
  }
  if (headedContext) {
    try {
      await headedContext.close();
    } catch {
      /* ignore */
    }
  }
  fs.mkdirSync(SESSION_HEADED, { recursive: true });
  headedContext = await chromium.launchPersistentContext(SESSION_HEADED, {
    headless: false,
    viewport: { width: 1400, height: 900 },
    args: ["--disable-blink-features=AutomationControlled", "--start-maximized"],
  });
  const pages = headedContext.pages();
  headedPage = pages[0] ?? (await headedContext.newPage());
  await applyRoutes(headedPage);
  touchHeaded();
  return headedPage;
}

export async function closeUgVerifyWindowLocked(): Promise<void> {
  if (headedContext) {
    try {
      await headedContext.close();
    } catch {
      /* ignore */
    }
  }
  headedContext = null;
  headedPage = null;
  headedLastActiveAtSec = 0;
}

async function hasUgVerifyWindowLocked(): Promise<boolean> {
  await closeHeadedIfIdle();
  if (!headedPage) return false;
  try {
    const alive = !headedPage.isClosed();
    if (alive) touchHeaded();
    return alive;
  } catch {
    return false;
  }
}

type BgResult =
  | { status: "success"; data: string; pageHtml: string }
  | { status: "need_verify"; reason: string }
  | { status: "error"; reason: string; message: string };

async function fetchUgBackgroundLocked(url: string): Promise<BgResult> {
  const page = await ensureHeadless();
  try {
    await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: GOTO_TIMEOUT_MS,
    });
  } catch (e) {
    return {
      status: "error",
      reason: "goto_error",
      message: e instanceof Error ? e.message : String(e),
    };
  }

  let html: string;
  try {
    html = await page.content();
  } catch (e) {
    return {
      status: "error",
      reason: "content_error",
      message: e instanceof Error ? e.message : String(e),
    };
  }

  if (isBlockedHtml(html)) {
    try {
      await page.waitForSelector("pre", { timeout: BLOCKED_PRE_WAIT_MS });
      const preHtml = await page.locator("pre").innerHTML();
      const text = preHtmlToUgText(preHtml);
      return { status: "success", data: text, pageHtml: html };
    } catch (e) {
      if (e instanceof errors.TimeoutError) {
        return { status: "need_verify", reason: "blocked" };
      }
      return {
        status: "error",
        reason: "extract_error",
        message: e instanceof Error ? e.message : String(e),
      };
    }
  }

  try {
    await page.waitForSelector("pre", { timeout: NORMAL_PRE_WAIT_MS });
    const preHtml = await page.locator("pre").innerHTML();
    const text = preHtmlToUgText(preHtml);
    return { status: "success", data: text, pageHtml: html };
  } catch (e) {
    if (e instanceof errors.TimeoutError) {
      return { status: "need_verify", reason: "no_pre" };
    }
    return {
      status: "error",
      reason: "extract_error",
      message: e instanceof Error ? e.message : String(e),
    };
  }
}

async function openUgVerifyWindowLocked(url: string): Promise<{
  status: string;
  message: string;
}> {
  const page = await ensureHeaded();
  await syncCookies(headlessContext, headedContext);
  await page.goto(url, {
    waitUntil: "domcontentloaded",
    timeout: GOTO_TIMEOUT_MS,
  });
  await page.bringToFront();
  touchHeaded();
  return {
    status: "verifying",
    message: "验证窗口已打开，请在窗口中完成验证。",
  };
}

async function checkUgVerifyResultLocked(url: string): Promise<
  | { status: "verified"; data: string; pageHtml: string; message: string }
  | { status: "verifying"; message: string }
  | { status: "error"; message: string; needs_window?: boolean }
> {
  await closeHeadedIfIdle();
  if (!headedPage) {
    return {
      status: "error",
      message: "验证窗口未打开，请先点击“打开验证窗口”。",
      needs_window: true,
    };
  }
  try {
    touchHeaded();
    const currentUrl = headedPage.url();
    if (!sameTabTarget(currentUrl, url)) {
      await headedPage.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: GOTO_TIMEOUT_MS,
      });
    }

    await headedPage.waitForLoadState("domcontentloaded", {
      timeout: VERIFY_CONTENT_STABLE_WAIT_MS,
    });

    let html: string;
    try {
      html = await headedPage.content();
    } catch (e) {
      const msg = (e instanceof Error ? e.message : String(e)).toLowerCase();
      if (
        msg.includes("unable to retrieve content") &&
        msg.includes("navigating")
      ) {
        try {
          await headedPage.waitForLoadState("load", {
            timeout: VERIFY_CONTENT_STABLE_WAIT_MS,
          });
        } catch {
          /* ignore */
        }
        try {
          await headedPage.waitForLoadState("networkidle", { timeout: 3000 });
        } catch {
          /* ignore */
        }
        try {
          html = await headedPage.content();
        } catch {
          return {
            status: "verifying",
            message: "页面仍在跳转，继续等待验证完成...",
          };
        }
      } else {
        throw e;
      }
    }

    let preCount = 0;
    try {
      preCount = await headedPage.locator("pre").count();
    } catch {
      preCount = 0;
    }
    const blocked = isBlockedHtml(html);
    if (preCount <= 0 && blocked) {
      return {
        status: "verifying",
        message: "仍在验证中，请在验证窗口完成挑战。",
      };
    }

    await headedPage.waitForSelector("pre", { timeout: 5000 });
    const preHtml = await headedPage.locator("pre").innerHTML();
    const text = preHtmlToUgText(preHtml);
    await syncCookies(headedContext, headlessContext);
    touchHeaded();
    return {
      status: "verified",
      data: text,
      pageHtml: html,
      message: "验证通过，已获取谱子。",
    };
  } catch (e) {
    if (e instanceof errors.TimeoutError) {
      return {
        status: "verifying",
        message: "等待目标谱子内容加载中...",
      };
    }
    return {
      status: "error",
      message: e instanceof Error ? e.message : String(e),
      needs_window: true,
    };
  }
}

export type UgSimulatePostResult =
  | {
      kind: "success";
      data: string;
      pageHtml: string;
      meta: Record<string, unknown>;
    }
  | {
      kind: "poll";
      body: Record<string, unknown>;
    }
  | {
      kind: "error";
      message: string;
      meta?: Record<string, unknown>;
      httpStatus?: number;
    };

export async function ugSimulateFromUrlPost(
  url: string,
  tmpDump?: { enabled: boolean; retentionDays: number },
): Promise<UgSimulatePostResult> {
  return withUgLock(async () => {
    const domain = getDomain(url);
    const tmpDumpEnabled = tmpDump?.enabled === true;
    const tmpRetentionDays =
      typeof tmpDump?.retentionDays === "number"
        ? Math.max(0, Math.floor(tmpDump.retentionDays))
        : 14;

    if (await hasUgVerifyWindowLocked()) {
      const quick = await checkUgVerifyResultLocked(url);
      if (quick.status === "verified" && isUgTabReady(quick.data)) {
        const data = assertUsableTabText(quick.data, "simulate");
        resetVerify();
        return {
          kind: "success",
          data,
          pageHtml: quick.pageHtml,
          meta: {
            source: "simulate_ug_window_fastpath",
            phase: "visit_target",
            ...extractUgHtmlMeta(quick.pageHtml),
          },
        };
      }
      if (quick.status === "verifying") {
        startVerify(
          url,
          domain,
          "复用验证窗口处理中...",
          "simulate",
          tmpDumpEnabled,
          tmpRetentionDays,
        );
        setStatus("verifying", "复用验证窗口处理中...");
        const st = { ...getVerifyState() } as Record<string, unknown>;
        st.needs_window = false;
        st.can_retry = false;
        st.meta = {
          source: "simulate_ug_verify_window_reused",
          phase: "open_verify_window",
        };
        return { kind: "poll", body: st };
      }
      // verified 但内容未就绪 / error：继续走 headless 快路径
    }

    const bg = await fetchUgBackgroundLocked(url);
    if (bg.status === "success" && isUgTabReady(bg.data)) {
      const verifyWindowAlive = await hasUgVerifyWindowLocked();
      if (verifyWindowAlive) await closeUgVerifyWindowLocked();
      resetVerify();
      const data = assertUsableTabText(bg.data, "simulate");
      return {
        kind: "success",
        data,
        pageHtml: bg.pageHtml,
        meta: {
          source: "simulate_ug_headless",
          phase: "visit_target",
          ...extractUgHtmlMeta(bg.pageHtml),
        },
      };
    }

    let effectiveBg: BgResult = bg;
    if (bg.status === "success" && !isUgTabReady(bg.data)) {
      effectiveBg = { status: "need_verify", reason: "not_ready" };
    }

    if (effectiveBg.status === "need_verify") {
      startVerify(
        url,
        domain,
        "自动恢复检测中...",
        "simulate",
        tmpDumpEnabled,
        tmpRetentionDays,
      );
      setStatus("auto_resolving", "自动恢复检测中...");
      const st = { ...getVerifyState() } as Record<string, unknown>;
      st.needs_window = false;
      st.can_retry = false;
      st.meta = {
        source: "simulate_ug_auto_resolving",
        phase: "auto_resolve",
      };
      return { kind: "poll", body: st };
    }

    if (effectiveBg.status === "error") {
      return {
        kind: "error",
        message: effectiveBg.message,
        meta: { source: "simulate_ug_bg", phase: "visit_target" },
        httpStatus: 200,
      };
    }

    return {
      kind: "error",
      message: "UG 抓取失败",
      meta: { source: "simulate_ug_bg", phase: "visit_target" },
      httpStatus: 200,
    };
  });
}

function enrichVerifyState(base: Record<string, unknown>): Record<string, unknown> {
  return { ...base };
}

export async function verifyStatusTick(): Promise<Record<string, unknown>> {
  return withUgLock(async () => {
    const raw = getVerifyState();
    const state = raw as Record<string, unknown>;
    if ((state.mode as string | undefined) !== "simulate") {
      return enrichVerifyState({
        ...state,
        status: "idle",
        needs_window: false,
        can_retry: false,
      });
    }

    if (state.status === "auto_resolving") {
      const attemptNo = incrementAutoAttempts();
      const url = String(state.url ?? "");
      const bg = await fetchUgBackgroundLocked(url);
      if (bg.status === "success" && isUgTabReady(bg.data)) {
        markVerified("自动处理完成，已获取谱子。");
        setVerifyData(bg.data);
        // Auto-resolve success also needs to dump the *source page HTML*.
        const tmpDumpEnabled = state.tmpDumpEnabled === true;
        const tmpRetentionDays =
          typeof state.tmpRetentionDays === "number"
            ? Math.max(0, Math.floor(state.tmpRetentionDays))
            : 14;
        if (tmpDumpEnabled && bg.pageHtml) {
          try {
            await tmpRawDumpSave({
              url,
              mode: "simulate",
              rawText: bg.pageHtml,
              retentionDays: tmpRetentionDays,
            }, { baseDirAbs: tmpRawDumpBucketBaseDirAbs("simulate") });
          } catch (e) {
            console.warn(
              "[tmpRawDump] save failed (ug auto-resolve success):",
              e instanceof Error ? e.message : String(e),
            );
          }
        }
        const st = { ...getVerifyState() } as Record<string, unknown>;
        st.needs_window = false;
        st.can_retry = false;
        st.meta = {
          source: "simulate_ug_auto_resolved",
          phase: "auto_resolve",
          ...extractUgHtmlMeta(bg.pageHtml),
        };
        return enrichVerifyState(st);
      }
      if (bg.status === "need_verify") {
        if (attemptNo < 2) {
          setStatus("auto_resolving", "自动恢复检测中...");
          const st = { ...getVerifyState() } as Record<string, unknown>;
          st.needs_window = false;
          st.can_retry = false;
          st.meta = {
            source: "simulate_ug_auto_resolving",
            phase: "auto_resolve",
          };
          return enrichVerifyState(st);
        }
        try {
          const reusedWindow = await hasUgVerifyWindowLocked();
          if (!reusedWindow) {
            await openUgVerifyWindowLocked(url);
            setStatus("verifying", "需要人工验证，已打开验证窗口。");
          } else {
            setStatus("verifying", "需要人工验证，已复用现有验证窗口。");
          }
          const st = { ...getVerifyState() } as Record<string, unknown>;
          st.needs_window = false;
          st.can_retry = false;
          st.meta = {
            source: reusedWindow
              ? "simulate_ug_verify_window_reused"
              : "simulate_ug_verify_auto_open",
            phase: "open_verify_window",
          };
          return enrichVerifyState(st);
        } catch (e) {
          markError(`打开验证窗口失败: ${e instanceof Error ? e.message : String(e)}`);
          const st = { ...getVerifyState() } as Record<string, unknown>;
          st.needs_window = true;
          st.can_retry = true;
          st.meta = {
            source: "simulate_ug_verify_open_failed",
            phase: "open_verify_window",
          };
          return enrichVerifyState(st);
        }
      }
      setStatus("auto_resolving", "自动恢复检测中...");
      const st2 = { ...getVerifyState() } as Record<string, unknown>;
      st2.needs_window = false;
      st2.can_retry = false;
      st2.meta = {
        source: "simulate_ug_auto_resolving",
        phase: "auto_resolve",
      };
      return enrichVerifyState(st2);
    }

    if (state.status !== "verifying") {
      const st = { ...state } as Record<string, unknown>;
      st.needs_window = false;
      st.can_retry = ["timeout", "error"].includes(String(state.status));
      return enrichVerifyState(st);
    }

    const timeoutSec = Number(state.timeout_seconds ?? 120);
    const elapsed = Number(state.elapsed_seconds ?? 0);
    if (elapsed >= timeoutSec) {
      markTimeout("验证超时，请重试。");
      const st = { ...getVerifyState() } as Record<string, unknown>;
      st.needs_window = false;
      st.can_retry = true;
      return enrichVerifyState(st);
    }

    const result = await checkUgVerifyResultLocked(String(state.url ?? ""));
    if (result.status === "verified") {
      markVerified(String(result.message ?? "验证完成"));
      setVerifyData(String(result.data ?? ""));
      // When TMP dump enabled, persist the *source page HTML* for offline re-parse.
      const tmpDumpEnabled = state.tmpDumpEnabled === true;
      const tmpRetentionDays =
        typeof state.tmpRetentionDays === "number"
          ? Math.max(0, Math.floor(state.tmpRetentionDays))
          : 14;
      if (tmpDumpEnabled && typeof result.pageHtml === "string") {
        const url = String(state.url ?? "");
        if (url) {
          try {
            await tmpRawDumpSave({
              url,
              mode: "simulate",
              rawText: result.pageHtml,
              retentionDays: tmpRetentionDays,
            }, { baseDirAbs: tmpRawDumpBucketBaseDirAbs("simulate") });
          } catch (e) {
            console.warn(
              "[tmpRawDump] save failed (ug verify success):",
              e instanceof Error ? e.message : String(e),
            );
          }
        }
      }
      const st = { ...getVerifyState() } as Record<string, unknown>;
      st.needs_window = false;
      st.can_retry = false;
      st.meta = {
        source: "simulate_ug_verified_window_reused",
        phase: "visit_target",
        ...extractUgHtmlMeta(result.pageHtml),
      };
      return enrichVerifyState(st);
    }
    if (result.status === "verifying") {
      const st = { ...getVerifyState() } as Record<string, unknown>;
      st.message = result.message;
      st.needs_window = false;
      st.can_retry = false;
      return enrichVerifyState(st);
    }
    markError(String(result.message ?? "验证失败"));
    const st = { ...getVerifyState() } as Record<string, unknown>;
    st.needs_window = Boolean(result.needs_window ?? true);
    st.can_retry = true;
    return enrichVerifyState(st);
  });
}

export async function openVerifyWindowManual(url: string): Promise<Record<string, unknown>> {
  return withUgLock(async () => {
    const domain = getDomain(url);
    const cur = getVerifyState() as Record<string, unknown>;
    const tmpDumpEnabled = cur.tmpDumpEnabled === true;
    const tmpRetentionDays =
      typeof cur.tmpRetentionDays === "number"
        ? Math.max(0, Math.floor(cur.tmpRetentionDays))
        : 14;
    startVerify(
      url,
      domain,
      "请在验证窗口中完成人机验证。",
      "simulate",
      tmpDumpEnabled,
      tmpRetentionDays,
    );
    try {
      const result = await openUgVerifyWindowLocked(url);
      const st = { ...getVerifyState() } as Record<string, unknown>;
      st.status = "verifying";
      st.message = String(result.message ?? "验证窗口已打开");
      st.needs_window = false;
      st.can_retry = false;
      st.meta = {
        source: "simulate_ug_verify_manual_open",
        phase: "open_verify_window",
      };
      return enrichVerifyState(st);
    } catch (e) {
      markError(`打开验证窗口失败: ${e instanceof Error ? e.message : String(e)}`);
      const st = { ...getVerifyState() } as Record<string, unknown>;
      st.needs_window = true;
      st.can_retry = true;
      st.meta = {
        source: "simulate_ug_verify_open_failed",
        phase: "open_verify_window",
      };
      return enrichVerifyState(st);
    }
  });
}

let warmupDone = false;

export async function warmupUgHeadless(): Promise<void> {
  if (warmupDone) return;
  await withUgLock(async () => {
    await ensureHeadless();
    warmupDone = true;
  });
}

export default {
  ugSimulateFromUrlPost,
  verifyStatusTick,
  openVerifyWindowManual,
  closeUgVerifyWindowLocked,
  warmupUgHeadless,
};

