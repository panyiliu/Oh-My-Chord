import { NextResponse } from "next/server";
import { newId } from "@/lib/id";
import { prisma } from "@/lib/server/prisma";
import { defaultStyleConfig, type Song } from "@/lib/types";
import {
  saveSongToDb,
  errorBody,
  isOptionalTrimmedString,
  isSafeEntityId,
  noStoreJsonInit,
  serverErrorBody,
} from "@/lib/server/scoreApiShared";
import { writeScoreFile } from "@/lib/server/scoreRepo";

export const runtime = "nodejs";

const MAX_SONG_TITLE_LENGTH = 200;
const MAX_SONG_ARTIST_LENGTH = 200;
const MAX_RAW_TEXT_LENGTH = 300_000;

export async function POST(req: Request) {
  let body: Partial<Song>;
  try {
    body = (await req.json()) as Partial<Song>;
  } catch {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Invalid JSON"),
      noStoreJsonInit(400),
    );
  }
  if (body.id?.trim() && !isSafeEntityId(body.id)) {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Invalid song id"),
      noStoreJsonInit(400),
    );
  }
  if (
    !isOptionalTrimmedString(body.title, MAX_SONG_TITLE_LENGTH) ||
    !isOptionalTrimmedString(body.artist, MAX_SONG_ARTIST_LENGTH)
  ) {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Song title or artist is too long"),
      noStoreJsonInit(400),
    );
  }
  if (
    typeof body.rawText === "string" &&
    body.rawText.length > MAX_RAW_TEXT_LENGTH
  ) {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "rawText is too large"),
      noStoreJsonInit(400),
    );
  }
  if (typeof body.folderId === "string" && body.folderId.trim() !== "" && !isSafeEntityId(body.folderId)) {
    return NextResponse.json(
      errorBody("BAD_REQUEST", "Invalid folder id"),
      noStoreJsonInit(400),
    );
  }
  const now = Date.now();
  const id = body.id?.trim() || newId();
  const song: Song = {
    id,
    title: body.title?.trim() || "未命名",
    artist: body.artist?.trim() || "",
    folderId: body.folderId ?? null,
    rawText: typeof body.rawText === "string" ? body.rawText : "",
    sections: Array.isArray(body.sections) ? body.sections : [],
    style: body.style ?? defaultStyleConfig(),
    transposeOffset: typeof body.transposeOffset === "number" ? body.transposeOffset : 0,
    createdAt: typeof body.createdAt === "number" ? body.createdAt : now,
    updatedAt: now,
    favorite: !!body.favorite,
    ...(body.key ? { key: body.key } : {}),
    ...(typeof body.capo === "number" ? { capo: body.capo } : {}),
    ...(body.speed ? { speed: body.speed } : {}),
    ...(body.transposeMeta ? { transposeMeta: body.transposeMeta } : {}),
  };
  if (song.folderId) {
    const folder = await prisma.folderRecord.findUnique({ where: { id: song.folderId } });
    if (!folder) {
      return NextResponse.json(
        errorBody("INVALID_FOLDER", "Folder does not exist"),
        noStoreJsonInit(400),
      );
    }
  }
  try {
    const filePath = await writeScoreFile(song.id, song);
    const persisted = { ...song, filePath };
    await saveSongToDb(persisted);
    return NextResponse.json({ ok: true, song: persisted }, noStoreJsonInit(200));
  } catch (e) {
    return NextResponse.json(
      serverErrorBody("FILE_IO_FAILED", "Create failed", e),
      noStoreJsonInit(500),
    );
  }
}
