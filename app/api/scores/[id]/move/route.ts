import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/prisma";
import {
  loadSongsFromDb,
  saveSongToDb,
  errorBody,
  isSafeEntityId,
  noStoreJsonInit,
  serverErrorBody,
} from "@/lib/server/scoreApiShared";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const { id } = await params;
  if (!isSafeEntityId(id)) {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Invalid song id"),
      noStoreJsonInit(400),
    );
  }
  let body: { folderId?: string | null };
  try {
    body = (await req.json()) as { folderId?: string | null };
  } catch {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Invalid JSON"),
      noStoreJsonInit(400),
    );
  }
  const folderId = typeof body.folderId === "string" ? body.folderId.trim() || null : null;
  if (folderId && !isSafeEntityId(folderId)) {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Invalid folder id"),
      noStoreJsonInit(400),
    );
  }
  if (folderId) {
    const folder = await prisma.folderRecord.findUnique({ where: { id: folderId } });
    if (!folder) {
      return NextResponse.json(errorBody("INVALID_FOLDER", "Folder does not exist"), {
        ...noStoreJsonInit(400),
      });
    }
  }
  const songs = await loadSongsFromDb();
  const target = songs.find((s) => s.id === id);
  if (!target) {
    return NextResponse.json(
      errorBody("NOT_FOUND", "Score not found"),
      noStoreJsonInit(404),
    );
  }
  try {
    await saveSongToDb({ ...target, folderId, updatedAt: Date.now() });
    return NextResponse.json({ ok: true }, noStoreJsonInit(200));
  } catch (e) {
    return NextResponse.json(
      serverErrorBody("DB_TX_FAILED", "Move failed", e),
      noStoreJsonInit(500),
    );
  }
}
