import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { normalizePersistShape } from "@/lib/normalizePersisted";
import { prisma } from "@/lib/server/prisma";
import type { PersistShape } from "@/lib/storage/chordDb";
import type { Song } from "@/lib/types";

export const runtime = "nodejs";

const SNAPSHOT_ID = "main";
const SCORES_DIR = path.join(process.cwd(), "data", "scores");
const SCORE_FOLDER_SCHEMA_VERSION = "score-folder-v1";
const SCORE_FOLDER_DATA_VERSION = "score-folder-data-v1";

function toBigIntTs(n: number): bigint {
  return BigInt(Number.isFinite(n) ? Math.trunc(n) : Date.now());
}

function parseSongJson(raw: string): Song | null {
  try {
    return JSON.parse(raw) as Song;
  } catch {
    return null;
  }
}

async function ensureScoresDir() {
  await fs.mkdir(SCORES_DIR, { recursive: true });
}

function scoreFilePath(songId: string): string {
  return path.join(SCORES_DIR, `${songId}.json`);
}

async function loadFromRelational(): Promise<PersistShape | null> {
  const p = prisma as unknown as {
    scoreRecord?: { findMany: (args: unknown) => Promise<Array<{ scoreJson: string }>> };
    folderRecord?: { findMany: (args: unknown) => Promise<Array<{ id: string; name: string }>> };
    songRecord?: { findMany: (args: unknown) => Promise<Array<{ songJson: string }>> };
    playlistRecord?: { findMany: (args: unknown) => Promise<Array<{ id: string; name: string; songs?: Array<{ songId: string }> }>> };
  };

  if (p.scoreRecord?.findMany && p.folderRecord?.findMany) {
    const [scoresRows, folderRows] = await Promise.all([
      p.scoreRecord.findMany({ orderBy: { updatedAt: "desc" } }),
      p.folderRecord.findMany({ orderBy: { name: "asc" } }),
    ]);
    if (scoresRows.length === 0 && folderRows.length === 0) return null;

    const songs = scoresRows
      .map((row) => parseSongJson(row.scoreJson))
      .filter((x): x is Song => x !== null);
    const playlists = folderRows.map((pl) => ({
      id: pl.id,
      name: pl.name,
      songIds: [],
    }));
    const normalized = normalizePersistShape({ songs, playlists });
    const withFolderDefaults: Song[] = normalized.songs.map((song) => ({
      ...song,
      folderId:
        typeof song.folderId === "string" && song.folderId.trim() !== ""
          ? song.folderId
          : null,
    }));
    return { songs: withFolderDefaults, playlists: normalized.playlists };
  }

  if (p.songRecord?.findMany && p.playlistRecord?.findMany) {
    const [songRows, playlistRows] = await Promise.all([
      p.songRecord.findMany({ orderBy: { updatedAt: "desc" } }),
      p.playlistRecord.findMany({ orderBy: { name: "asc" } }),
    ]);
    const songs = songRows
      .map((row) => parseSongJson(row.songJson))
      .filter((x): x is Song => x !== null);
    const playlists = playlistRows.map((pl) => ({
      id: pl.id,
      name: pl.name,
      songIds: [],
    }));
    return normalizePersistShape({ songs, playlists });
  }
  return null;
}

async function ensureScoreFolderMigration(): Promise<void> {
  type MigrationTx = {
    folderRecord: {
      create: (args: unknown) => Promise<unknown>;
      upsert: (args: unknown) => Promise<unknown>;
    };
    scoreRecord: {
      create: (args: unknown) => Promise<unknown>;
      upsert: (args: unknown) => Promise<unknown>;
    };
    appMeta: {
      upsert: (args: unknown) => Promise<unknown>;
    };
  };
  const p = prisma as unknown as {
    appMeta?: { findUnique: (args: unknown) => Promise<{ value: string } | null> };
    songRecord?: { findMany: (args?: unknown) => Promise<Array<{ id: string; title: string; songJson: string; createdAt: bigint; updatedAt: bigint }>> };
    playlistRecord?: { findMany: (args?: unknown) => Promise<Array<{ id: string; name: string }>> };
    scoreRecord?: { findMany: (args: unknown) => Promise<Array<{ id: string }>> };
    folderRecord?: { findMany: (args: unknown) => Promise<Array<{ id: string }>> };
    $transaction?: (fn: (tx: MigrationTx) => Promise<void>) => Promise<void>;
  };
  if (!p.appMeta?.findUnique || !p.scoreRecord?.findMany || !p.folderRecord?.findMany || !p.songRecord?.findMany || !p.playlistRecord?.findMany || !p.$transaction) {
    return;
  }
  const marker = await p.appMeta.findUnique({
    where: { key: "scoreFolder.dataVersion" },
  });
  if (marker?.value === SCORE_FOLDER_DATA_VERSION) return;

  const [songRows, playlistRows, scoreRows, folderRows] = await Promise.all([
    p.songRecord.findMany(),
    p.playlistRecord.findMany(),
    p.scoreRecord.findMany({ select: { id: true } }),
    p.folderRecord.findMany({ select: { id: true } }),
  ]);

  const existingScoreIds = new Set(scoreRows.map((x) => x.id));
  const existingFolderIds = new Set(folderRows.map((x) => x.id));

  await ensureScoresDir();
  await p.$transaction(async (tx) => {
    for (const pl of playlistRows) {
      if (!existingFolderIds.has(pl.id)) {
        await tx.folderRecord.create({ data: { id: pl.id, name: pl.name } });
      }
    }
    for (const row of songRows) {
      if (existingScoreIds.has(row.id)) continue;
      const parsed = parseSongJson(row.songJson);
      if (!parsed) continue;
      const absPath = scoreFilePath(row.id);
      const relPath = path.relative(process.cwd(), absPath).replaceAll("\\", "/");
      const payload = {
        ...parsed,
        folderId: null,
        filePath: relPath,
      };
      await fs.writeFile(absPath, JSON.stringify(payload, null, 2), "utf-8");
      await tx.scoreRecord.create({
        data: {
          id: row.id,
          title: row.title,
          filePath: relPath,
          folderId: null,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          scoreJson: JSON.stringify(payload),
        },
      });
    }
    await tx.appMeta.upsert({
      where: { key: "scoreFolder.schemaVersion" },
      create: { key: "scoreFolder.schemaVersion", value: SCORE_FOLDER_SCHEMA_VERSION },
      update: { value: SCORE_FOLDER_SCHEMA_VERSION },
    });
    await tx.appMeta.upsert({
      where: { key: "scoreFolder.dataVersion" },
      create: { key: "scoreFolder.dataVersion", value: SCORE_FOLDER_DATA_VERSION },
      update: { value: SCORE_FOLDER_DATA_VERSION },
    });
  });
}

async function saveToRelational(data: PersistShape) {
  // Legacy bootstrap path only. Keeps compatibility for first-time migration from snapshot.
  await prisma.$transaction(async (tx) => {
    for (const pl of data.playlists) {
      await tx.folderRecord.upsert({
        where: { id: pl.id },
        create: { id: pl.id, name: pl.name },
        update: { name: pl.name },
      });
    }
    for (const song of data.songs) {
      const absPath = scoreFilePath(song.id);
      const relPath = path.relative(process.cwd(), absPath).replaceAll("\\", "/");
      await fs.writeFile(absPath, JSON.stringify({ ...song, filePath: relPath }, null, 2), "utf-8");
      await tx.scoreRecord.upsert({
        where: { id: song.id },
        create: {
          id: song.id,
          title: song.title,
          filePath: relPath,
          folderId: song.folderId ?? null,
          createdAt: toBigIntTs(song.createdAt),
          updatedAt: toBigIntTs(song.updatedAt),
          scoreJson: JSON.stringify({ ...song, filePath: relPath }),
        },
        update: {
          title: song.title,
          filePath: relPath,
          folderId: song.folderId ?? null,
          createdAt: toBigIntTs(song.createdAt),
          updatedAt: toBigIntTs(song.updatedAt),
          scoreJson: JSON.stringify({ ...song, filePath: relPath }),
        },
      });
    }
  });
}

async function loadFromSnapshot(): Promise<PersistShape | null> {
  const row = await prisma.persistSnapshot.findUnique({
    where: { id: SNAPSHOT_ID },
  });
  if (!row) return null;
  const songs = JSON.parse(row.songsJson) as unknown;
  const playlists = JSON.parse(row.playlistsJson) as unknown;
  return normalizePersistShape({ songs, playlists });
}

export async function GET() {
  try {
    await ensureScoreFolderMigration();
    const relational = await loadFromRelational();
    if (relational) {
      return NextResponse.json(relational satisfies PersistShape);
    }

    const snapshot = await loadFromSnapshot();
    if (snapshot) {
      // 关系表为空时自动把旧快照迁移到关系表
      await saveToRelational(snapshot);
      return NextResponse.json(snapshot satisfies PersistShape);
    }
    return NextResponse.json({ songs: [], playlists: [] } satisfies PersistShape);
  } catch (e) {
    return NextResponse.json(
      { message: e instanceof Error ? e.message : "DB 读取失败" },
      { status: 500 },
    );
  }
}

export async function POST() {
  try {
    await ensureScoreFolderMigration();
    return NextResponse.json(
      {
        code: "DEPRECATED_WRITE_PATH",
        message: "POST /api/db is deprecated. Use operation APIs under /api/scores and /api/folders.",
      },
      { status: 410 },
    );
  } catch (e) {
    return NextResponse.json(
      { message: e instanceof Error ? e.message : "DB 路径冻结失败" },
      { status: 500 },
    );
  }
}

