import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

export type FetchMode = "api" | "simulate";

export type TmpRawDumpSaveArgs = {
  url: string;
  mode: FetchMode;
  rawText: string;
  retentionDays: number; // >= 0
};

export type TmpRawDumpEntry = {
  urlHash: string;
  url: string;
  mode: FetchMode;
  savedAt: number;
  lastFetchedAt: number;
  hitCount: number;
  expiresAt: number;
  sizeBytes: number;
  contentHash: string;
};

export type TmpRawDumpStats = {
  baseDirAbs: string;
  baseDirRel: string;
  totalRecords: number;
  totalBytes: number;
  duplicateEntries: number;
  prunedCount: number;
  lastPrunedAt: number;
};

export type TmpRawDumpListEntry = Pick<
  TmpRawDumpEntry,
  | "urlHash"
  | "url"
  | "mode"
  | "lastFetchedAt"
  | "hitCount"
  | "sizeBytes"
  | "contentHash"
>;

type IndexShape = {
  version: 1;
  entries: Record<string, TmpRawDumpEntry>;
  lastPrunedAt: number;
};

const DEFAULT_BASE_DIR_REL = ".chordly-tmp/fetch-raw";
const DEFAULT_BASE_DIR_ABS = path.join(process.cwd(), DEFAULT_BASE_DIR_REL);
const INDEX_FILE = "index.json";

export function tmpRawDumpRootBaseDirAbs(): string {
  return DEFAULT_BASE_DIR_ABS;
}

export function tmpRawDumpRootBaseDirRel(): string {
  return DEFAULT_BASE_DIR_REL;
}

export function tmpRawDumpBucketBaseDirAbs(mode: FetchMode): string {
  return path.join(DEFAULT_BASE_DIR_ABS, mode);
}

export function tmpRawDumpBucketBaseDirRel(mode: FetchMode): string {
  return path.join(DEFAULT_BASE_DIR_REL, mode);
}

const DAY_MS = 24 * 60 * 60 * 1000;

let lock: Promise<void> = Promise.resolve();
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = lock.then(fn);
  lock = run.then(
    () => {},
    () => {},
  );
  return run;
}

function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

function normalizeUrl(url: string): string {
  // Keep enough to make "same page" stable; we dedupe by URL so normalize should be deterministic.
  const s = url.trim();
  if (!s) return "";
  try {
    const u = new URL(s);
    u.hash = "";
    // Keep query as part of "page identity". Lowercase hostname is a safe normalization.
    u.hostname = u.hostname.toLowerCase();
    return u.toString();
  } catch {
    return s.toLowerCase();
  }
}

function validateUrlHash(urlHash: string): boolean {
  return /^[a-f0-9]{64}$/i.test(urlHash.trim());
}

function normalizeRawForHash(rawText: string): string {
  // For content-hash comparisons only; do not mutate stored rawText.
  return rawText.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

async function readIndex(baseDirAbs: string): Promise<IndexShape> {
  const p = path.join(baseDirAbs, INDEX_FILE);
  try {
    const raw = await fs.readFile(p, "utf-8");
    const parsed = JSON.parse(raw) as IndexShape;
    if (!parsed || parsed.version !== 1 || !parsed.entries) throw new Error("bad index");
    return parsed;
  } catch {
    return { version: 1, entries: {}, lastPrunedAt: 0 };
  }
}

async function writeIndex(baseDirAbs: string, idx: IndexShape): Promise<void> {
  const p = path.join(baseDirAbs, INDEX_FILE);
  await fs.writeFile(p, JSON.stringify(idx, null, 2), "utf-8");
}

function txtPathFor(baseDirAbs: string, urlHash: string): string {
  return path.join(baseDirAbs, `${urlHash}.txt`);
}

async function ensureDir(baseDirAbs: string): Promise<void> {
  await fs.mkdir(baseDirAbs, { recursive: true });
}

async function pruneExpired(
  baseDirAbs: string,
  idx: IndexShape,
  now: number,
): Promise<{ prunedCount: number }> {
  let prunedCount = 0;
  const entries = idx.entries;
  for (const [urlHash, entry] of Object.entries(entries)) {
    if (!entry || typeof entry.expiresAt !== "number") continue;
    if (entry.expiresAt > now) continue;
    // Expired: delete file then remove from index.
    try {
      await fs.rm(txtPathFor(baseDirAbs, urlHash), { force: true });
    } catch {
      // ignore
    }
    Reflect.deleteProperty(entries, urlHash);
    prunedCount++;
  }
  idx.lastPrunedAt = now;
  return { prunedCount };
}

export async function tmpRawDumpSave(
  args: TmpRawDumpSaveArgs,
  opts?: { baseDirAbs?: string },
): Promise<{ created: boolean; hitCount: number; overwritten: boolean; prunedCount: number }> {
  const baseDirAbs = opts?.baseDirAbs ?? DEFAULT_BASE_DIR_ABS;
  const baseDirRel = opts?.baseDirAbs ? path.relative(process.cwd(), baseDirAbs) : DEFAULT_BASE_DIR_REL;
  void baseDirRel;

  return withLock(async () => {
    await ensureDir(baseDirAbs);
    const now = Date.now();
    const urlNormalized = normalizeUrl(args.url);
    if (!urlNormalized) throw new Error("url 不能为空");
    const urlHash = sha256Hex(urlNormalized);

    const retentionDays = Number.isFinite(args.retentionDays) ? Math.max(0, args.retentionDays) : 14;
    const expiresAt = now + retentionDays * DAY_MS;

    const contentHash = sha256Hex(normalizeRawForHash(args.rawText));
    const sizeBytes = Buffer.byteLength(args.rawText, "utf-8");

    const idx = await readIndex(baseDirAbs);
    const { prunedCount } = await pruneExpired(baseDirAbs, idx, now);

    const existed = !!idx.entries[urlHash];
    let overwritten = false;

    const prev = idx.entries[urlHash];
    if (prev) {
      // Dedup by URL: update hit and expiry.
      prev.hitCount += 1;
      prev.lastFetchedAt = now;
      prev.expiresAt = expiresAt;
      prev.mode = args.mode;
      if (prev.contentHash !== contentHash) {
        await fs.writeFile(txtPathFor(baseDirAbs, urlHash), args.rawText, "utf-8");
        overwritten = true;
        prev.contentHash = contentHash;
        prev.sizeBytes = sizeBytes;
      }
      // else keep file content and sizeBytes.
    } else {
      await fs.writeFile(txtPathFor(baseDirAbs, urlHash), args.rawText, "utf-8");
      idx.entries[urlHash] = {
        urlHash,
        url: urlNormalized,
        mode: args.mode,
        savedAt: now,
        lastFetchedAt: now,
        hitCount: 1,
        expiresAt,
        sizeBytes,
        contentHash,
      };
    }

    await writeIndex(baseDirAbs, idx);
    const entry = idx.entries[urlHash]!;
    return {
      created: !existed,
      hitCount: entry.hitCount,
      overwritten,
      prunedCount,
    };
  });
}

export async function tmpRawDumpStats(opts?: {
  baseDirAbs?: string;
}): Promise<TmpRawDumpStats> {
  const baseDirAbs = opts?.baseDirAbs ?? DEFAULT_BASE_DIR_ABS;
  const baseDirRel = opts?.baseDirAbs ? path.relative(process.cwd(), baseDirAbs) : DEFAULT_BASE_DIR_REL;
  return withLock(async () => {
    await ensureDir(baseDirAbs);
    const now = Date.now();
    const idx = await readIndex(baseDirAbs);
    const { prunedCount } = await pruneExpired(baseDirAbs, idx, now);
    await writeIndex(baseDirAbs, idx);

    const entries = Object.values(idx.entries);
    const totalRecords = entries.length;
    const totalBytes = entries.reduce((sum, e) => sum + (e?.sizeBytes ?? 0), 0);
    const duplicateEntries = entries.filter((e) => (e?.hitCount ?? 0) > 1).length;
    return {
      baseDirAbs,
      baseDirRel,
      totalRecords,
      totalBytes,
      duplicateEntries,
      prunedCount,
      lastPrunedAt: idx.lastPrunedAt,
    };
  });
}

export async function tmpRawDumpList(opts?: {
  limit?: number;
  baseDirAbs?: string;
}): Promise<TmpRawDumpListEntry[]> {
  const baseDirAbs = opts?.baseDirAbs ?? DEFAULT_BASE_DIR_ABS;
  const limit = Math.max(1, Math.min(200, Math.floor(opts?.limit ?? 50)));
  return withLock(async () => {
    await ensureDir(baseDirAbs);
    const now = Date.now();
    const idx = await readIndex(baseDirAbs);
    await pruneExpired(baseDirAbs, idx, now);
    await writeIndex(baseDirAbs, idx);

    const entries = Object.values(idx.entries)
      .sort((a, b) => b.lastFetchedAt - a.lastFetchedAt)
      .slice(0, limit);
    return entries.map((e) => ({
      urlHash: e.urlHash,
      url: e.url,
      mode: e.mode,
      lastFetchedAt: e.lastFetchedAt,
      hitCount: e.hitCount,
      sizeBytes: e.sizeBytes,
      contentHash: e.contentHash,
    }));
  });
}

export async function tmpRawDumpViewRaw(
  urlHash: string,
  opts?: { baseDirAbs?: string },
): Promise<string> {
  const baseDirAbs = opts?.baseDirAbs ?? DEFAULT_BASE_DIR_ABS;
  const h = urlHash.trim();
  if (!validateUrlHash(h)) throw new Error("urlHash 无效");
  return withLock(async () => {
    await ensureDir(baseDirAbs);
    const now = Date.now();
    const idx = await readIndex(baseDirAbs);
    await pruneExpired(baseDirAbs, idx, now);
    await writeIndex(baseDirAbs, idx);

    const entry = idx.entries[h];
    if (!entry) throw new Error("not_found");
    return fs.readFile(txtPathFor(baseDirAbs, h), "utf-8");
  });
}

export async function tmpRawDumpClear(opts?: { baseDirAbs?: string }): Promise<void> {
  const baseDirAbs = opts?.baseDirAbs ?? DEFAULT_BASE_DIR_ABS;
  return withLock(async () => {
    try {
      await fs.rm(baseDirAbs, { recursive: true, force: true });
    } catch {
      // ignore
    }
    await ensureDir(baseDirAbs);
    await writeIndex(baseDirAbs, { version: 1, entries: {}, lastPrunedAt: Date.now() });
  });
}

