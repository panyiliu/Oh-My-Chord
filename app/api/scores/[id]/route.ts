import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/prisma";
import { deleteScoreFile, writeScoreFile } from "@/lib/server/scoreRepo";
import {
  errorBody,
  isSafeEntityId,
  noStoreJsonInit,
  parseSongJson,
  saveSongToDb,
  serverErrorBody,
} from "@/lib/server/scoreApiShared";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function PUT(req: Request, { params }: Params) {
  const { id } = await params;
  if (!isSafeEntityId(id)) {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Invalid song id"),
      noStoreJsonInit(400),
    );
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Invalid JSON"),
      noStoreJsonInit(400),
    );
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Invalid song payload"),
      noStoreJsonInit(400),
    );
  }
  const song = parseSongJson(JSON.stringify(body));
  if (!song || song.id !== id) {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Song id mismatch"),
      noStoreJsonInit(400),
    );
  }
  try {
    const filePath = await writeScoreFile(id, song);
    await saveSongToDb({ ...song, filePath, updatedAt: Date.now() });
    return NextResponse.json({ ok: true }, noStoreJsonInit(200));
  } catch (e) {
    return NextResponse.json(
      serverErrorBody("FILE_IO_FAILED", "Update failed", e),
      noStoreJsonInit(500),
    );
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  if (!isSafeEntityId(id)) {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Invalid song id"),
      noStoreJsonInit(400),
    );
  }
  const p = prisma as unknown as {
    scoreRecord?: {
      findUnique?: (args: unknown) => Promise<unknown | null>;
      delete?: (args: unknown) => Promise<unknown>;
    };
    songRecord?: {
      delete?: (args: unknown) => Promise<unknown>;
    };
  };

  // Most recent schema: `scoreRecord` exists.
  if (typeof p.scoreRecord?.findUnique === "function" && typeof p.scoreRecord?.delete === "function") {
    const row = await p.scoreRecord.findUnique({ where: { id } });
    if (!row) {
      return NextResponse.json(
        errorBody("NOT_FOUND", "Score not found"),
        noStoreJsonInit(404),
      );
    }
    try {
      await p.scoreRecord.delete({ where: { id } });
      await deleteScoreFile(id);
      return NextResponse.json({ ok: true }, noStoreJsonInit(200));
    } catch (e) {
      return NextResponse.json(
        serverErrorBody("DB_TX_FAILED", "Delete failed", e),
        noStoreJsonInit(500),
      );
    }
  }

  // Fallback schema: score lives in `songRecord` (id matches).
  if (typeof p.songRecord?.delete === "function") {
    try {
      await p.songRecord.delete({ where: { id } });
      await deleteScoreFile(id);
      return NextResponse.json({ ok: true }, noStoreJsonInit(200));
    } catch (e) {
      const code =
        e && typeof e === "object" && "code" in e
          ? (e as { code?: unknown }).code
          : undefined;
      if (code === "P2025") {
        return NextResponse.json(
          errorBody("NOT_FOUND", "Score not found"),
          noStoreJsonInit(404),
        );
      }
      return NextResponse.json(
        serverErrorBody("DB_TX_FAILED", "Delete failed", e),
        noStoreJsonInit(500),
      );
    }
  }

  // Last resort: keep API stable and at least delete file.
  await deleteScoreFile(id);
  return NextResponse.json({ ok: true }, noStoreJsonInit(200));
}
