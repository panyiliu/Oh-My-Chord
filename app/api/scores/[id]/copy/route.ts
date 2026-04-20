import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/prisma";
import { newId } from "@/lib/id";
import {
  loadSongsFromDb,
  saveSongToDb,
  errorBody,
  isSafeEntityId,
  noStoreJsonInit,
  serverErrorBody,
} from "@/lib/server/scoreApiShared";
import { copyScoreFile } from "@/lib/server/scoreRepo";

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
  let body: { folderId?: string };
  try {
    body = (await req.json()) as { folderId?: string };
  } catch {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Invalid JSON"),
      noStoreJsonInit(400),
    );
  }
  const folderId = body.folderId?.trim();
  if (!folderId || !isSafeEntityId(folderId)) {
    return NextResponse.json(errorBody("INVALID_FOLDER", "folderId is required"), {
      ...noStoreJsonInit(400),
    });
  }
  const folder = await prisma.folderRecord.findUnique({ where: { id: folderId } });
  if (!folder) {
    return NextResponse.json(errorBody("INVALID_FOLDER", "Folder does not exist"), {
      ...noStoreJsonInit(400),
    });
  }
  const songs = await loadSongsFromDb();
  const source = songs.find((s) => s.id === id);
  if (!source) {
    return NextResponse.json(
      errorBody("NOT_FOUND", "Score not found"),
      noStoreJsonInit(404),
    );
  }
  const targetId = newId();
  const now = Date.now();
  const copied = {
    ...source,
    id: targetId,
    title: `${source.title}（副本）`,
    folderId,
    createdAt: now,
    updatedAt: now,
  };
  try {
    const filePath = await copyScoreFile(source.id, targetId);
    await saveSongToDb({ ...copied, filePath });
    return NextResponse.json(
      { ok: true, song: { ...copied, filePath } },
      noStoreJsonInit(200),
    );
  } catch (e) {
    return NextResponse.json(
      serverErrorBody("FILE_IO_FAILED", "Copy failed", e),
      noStoreJsonInit(500),
    );
  }
}
