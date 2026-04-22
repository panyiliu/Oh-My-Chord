import { NextResponse } from "next/server";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import crypto from "node:crypto";
import type { PrintSnapshotPayload } from "@/lib/printViewSnapshot";

export const runtime = "nodejs";

// Server-side persistence for print snapshots (cross-device replay).
// Storage: local filesystem (best-effort). This is intended for dev/self-hosted setups.
const SNAPSHOT_DIR = join(process.cwd(), "tmp", "print-snapshots");
const DEFAULT_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7d
const MAX_TITLE_LENGTH = 200;
const MAX_ARTIST_LENGTH = 200;
const MAX_RAW_TEXT_LENGTH = 300_000;
const MAX_STYLE_JSON_LENGTH = 50_000;
const MAX_PRINT_PREFS_JSON_LENGTH = 50_000;

type StoredSnapshotV1 = {
  v: 1;
  id: string;
  createdAt: number;
  expiresAt: number;
  snapshot: PrintSnapshotPayload;
};

function json<T>(body: T, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function isFiniteNumber(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

function coerceTtlMs(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n)) return DEFAULT_TTL_MS;
  return Math.max(1000 * 60, Math.min(1000 * 60 * 60 * 24 * 30, Math.round(n)));
}

async function ensureDir() {
  await mkdir(SNAPSHOT_DIR, { recursive: true });
}

function filePathFor(id: string) {
  return join(SNAPSHOT_DIR, `${id}.json`);
}

async function bestEffortCleanup(now: number) {
  try {
    await ensureDir();
    const files = await readdir(SNAPSHOT_DIR);
    // Keep cleanup bounded to avoid slowdowns on large dirs.
    const candidates = files.filter((f) => f.endsWith(".json")).slice(0, 200);
    await Promise.allSettled(
      candidates.map(async (f) => {
        const p = join(SNAPSHOT_DIR, f);
        try {
          const raw = await readFile(p, "utf8");
          const parsed = JSON.parse(raw) as Partial<StoredSnapshotV1>;
          const expiresAt = parsed?.expiresAt;
          if (!isFiniteNumber(expiresAt) || expiresAt <= now) {
            await rm(p, { force: true });
          }
        } catch {
          await rm(p, { force: true });
        }
      }),
    );
  } catch {
    // ignore cleanup errors
  }
}

export async function POST(req: Request) {
  let raw: unknown;
  try {
    raw = (await req.json()) as unknown;
  } catch (e) {
    return json({ ok: false, code: "BAD_REQUEST", message: "Invalid JSON body.", details: String(e) }, 400);
  }
  if (!raw || typeof raw !== "object") {
    return json({ ok: false, code: "BAD_REQUEST", message: "Missing request body." }, 400);
  }
  const body = raw as {
    snapshot?: unknown;
    ttlMs?: unknown;
  };
  if (!body.snapshot || typeof body.snapshot !== "object") {
    return json({ ok: false, code: "BAD_REQUEST", message: "Missing snapshot." }, 400);
  }
  const snapshot = body.snapshot as Partial<PrintSnapshotPayload>;
  const title = typeof snapshot.title === "string" ? snapshot.title : "";
  if (!title.trim()) {
    return json({ ok: false, code: "BAD_REQUEST", message: "snapshot.title is required." }, 400);
  }
  if (title.length > MAX_TITLE_LENGTH) {
    return json({ ok: false, code: "BAD_REQUEST", message: "snapshot.title is too long." }, 400);
  }
  const artist = typeof snapshot.artist === "string" ? snapshot.artist : "";
  if (artist.length > MAX_ARTIST_LENGTH) {
    return json({ ok: false, code: "BAD_REQUEST", message: "snapshot.artist is too long." }, 400);
  }
  const rawText = typeof snapshot.rawText === "string" ? snapshot.rawText : null;
  if (rawText == null) {
    return json({ ok: false, code: "BAD_REQUEST", message: "snapshot.rawText is required." }, 400);
  }
  if (rawText.length > MAX_RAW_TEXT_LENGTH) {
    return json({ ok: false, code: "BAD_REQUEST", message: "snapshot.rawText is too large." }, 400);
  }
  if (snapshot.style != null) {
    try {
      const s = JSON.stringify(snapshot.style);
      if (s.length > MAX_STYLE_JSON_LENGTH) {
        return json({ ok: false, code: "BAD_REQUEST", message: "snapshot.style is too large." }, 400);
      }
    } catch {
      return json({ ok: false, code: "BAD_REQUEST", message: "snapshot.style is invalid." }, 400);
    }
  }
  if (snapshot.printPrefs != null) {
    try {
      const p = JSON.stringify(snapshot.printPrefs);
      if (p.length > MAX_PRINT_PREFS_JSON_LENGTH) {
        return json({ ok: false, code: "BAD_REQUEST", message: "snapshot.printPrefs is too large." }, 400);
      }
    } catch {
      return json({ ok: false, code: "BAD_REQUEST", message: "snapshot.printPrefs is invalid." }, 400);
    }
  }

  const ttlMs = coerceTtlMs(body.ttlMs);
  const now = Date.now();
  const id =
    typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${now.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const record: StoredSnapshotV1 = {
    v: 1,
    id,
    createdAt: now,
    expiresAt: now + ttlMs,
    snapshot: {
      id: typeof snapshot.id === "string" ? snapshot.id : undefined,
      title,
      artist,
      rawText,
      style: snapshot.style as PrintSnapshotPayload["style"],
      printPrefs: snapshot.printPrefs as PrintSnapshotPayload["printPrefs"],
    },
  };

  try {
    await ensureDir();
    await writeFile(filePathFor(id), JSON.stringify(record), "utf8");
    void bestEffortCleanup(now);
    return json({ ok: true, id, expiresAt: record.expiresAt });
  } catch (e) {
    return json(
      { ok: false, code: "INTERNAL", message: "Failed to persist snapshot.", details: String(e) },
      500,
    );
  }
}

export async function GET(req: Request) {
  let id: string | null = null;
  try {
    const u = new URL(req.url);
    id = u.searchParams.get("id");
  } catch {
    // ignore
  }
  if (!id || !id.trim()) {
    return json({ ok: false, code: "BAD_REQUEST", message: "Missing id." }, 400);
  }
  if (id.length > 200) {
    return json({ ok: false, code: "BAD_REQUEST", message: "Invalid id." }, 400);
  }

  try {
    const raw = await readFile(filePathFor(id), "utf8");
    const parsed = JSON.parse(raw) as StoredSnapshotV1;
    if (!parsed || parsed.v !== 1 || parsed.id !== id) {
      return json({ ok: false, code: "NOT_FOUND", message: "Snapshot not found." }, 404);
    }
    const now = Date.now();
    if (!isFiniteNumber(parsed.expiresAt) || parsed.expiresAt <= now) {
      await rm(filePathFor(id), { force: true });
      return json({ ok: false, code: "NOT_FOUND", message: "Snapshot expired." }, 404);
    }
    return json({ ok: true, id, snapshot: parsed.snapshot, expiresAt: parsed.expiresAt });
  } catch {
    return json({ ok: false, code: "NOT_FOUND", message: "Snapshot not found." }, 404);
  }
}

