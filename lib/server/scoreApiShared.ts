import { prisma } from "@/lib/server/prisma";
import type { Song } from "@/lib/types";

const SAFE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;

export function parseSongJson(raw: string): Song | null {
  try {
    return JSON.parse(raw) as Song;
  } catch {
    return null;
  }
}

export function toBigIntTs(n: number): bigint {
  return BigInt(Number.isFinite(n) ? Math.trunc(n) : Date.now());
}

export async function loadSongsFromDb(): Promise<Song[]> {
  const p = prisma as unknown as {
    scoreRecord?: { findMany: (args: unknown) => Promise<Array<{ scoreJson: string }>> };
    songRecord?: { findMany: (args: unknown) => Promise<Array<{ songJson: string }>> };
  };
  if (p.scoreRecord?.findMany) {
    const rows = await p.scoreRecord.findMany({ orderBy: { updatedAt: "desc" } });
    return rows
      .map((r) => parseSongJson(r.scoreJson))
      .filter((x): x is Song => x !== null);
  }
  if (p.songRecord?.findMany) {
    const rows = await p.songRecord.findMany({ orderBy: { updatedAt: "desc" } });
    return rows
      .map((r) => parseSongJson(r.songJson))
      .filter((x): x is Song => x !== null);
  }
  return [];
}

export async function saveSongToDb(song: Song): Promise<void> {
  const filePath = typeof song.filePath === "string" ? song.filePath : `data/scores/${song.id}.json`;
  const p = prisma as unknown as {
    scoreRecord?: { upsert: (args: unknown) => Promise<unknown> };
    songRecord?: { upsert: (args: unknown) => Promise<unknown> };
  };
  if (p.scoreRecord?.upsert) {
    await p.scoreRecord.upsert({
      where: { id: song.id },
      create: {
        id: song.id,
        title: song.title,
        filePath,
        folderId: song.folderId ?? null,
        createdAt: toBigIntTs(song.createdAt),
        updatedAt: toBigIntTs(song.updatedAt),
        scoreJson: JSON.stringify({ ...song, filePath }),
      },
      update: {
        title: song.title,
        filePath,
        folderId: song.folderId ?? null,
        createdAt: toBigIntTs(song.createdAt),
        updatedAt: toBigIntTs(song.updatedAt),
        scoreJson: JSON.stringify({ ...song, filePath }),
      },
    });
    return;
  }
  if (p.songRecord?.upsert) {
    await p.songRecord.upsert({
      where: { id: song.id },
      create: {
        id: song.id,
        title: song.title,
        artist: song.artist ?? "",
        favorite: !!song.favorite,
        createdAt: toBigIntTs(song.createdAt),
        updatedAt: toBigIntTs(song.updatedAt),
        songJson: JSON.stringify({ ...song, filePath }),
      },
      update: {
        title: song.title,
        artist: song.artist ?? "",
        favorite: !!song.favorite,
        createdAt: toBigIntTs(song.createdAt),
        updatedAt: toBigIntTs(song.updatedAt),
        songJson: JSON.stringify({ ...song, filePath }),
      },
    });
  }
}

export async function loadFoldersFromDb(): Promise<Array<{ id: string; name: string }>> {
  const p = prisma as unknown as {
    folderRecord?: { findMany: (args: unknown) => Promise<Array<{ id: string; name: string }>> };
    playlistRecord?: { findMany: (args: unknown) => Promise<Array<{ id: string; name: string }>> };
  };
  if (p.folderRecord?.findMany) {
    const rows = await p.folderRecord.findMany({ orderBy: { name: "asc" } });
    return rows.map((r) => ({ id: r.id, name: r.name }));
  }
  if (p.playlistRecord?.findMany) {
    const rows = await p.playlistRecord.findMany({ orderBy: { name: "asc" } });
    return rows.map((r) => ({ id: r.id, name: r.name }));
  }
  return [];
}

export function errorBody(code: string, message: string) {
  return { code, message };
}

export function serverErrorBody(
  code: string,
  message: string,
  _error?: unknown,
) {
  return { code, message };
}

export function noStoreJsonInit(status = 200): ResponseInit {
  return {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  };
}

export function isSafeEntityId(value: string): boolean {
  return SAFE_ID_RE.test(value.trim());
}

export function isNonEmptyTrimmedString(
  value: unknown,
  maxLength: number,
): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= maxLength
  );
}

export function isOptionalTrimmedString(
  value: unknown,
  maxLength: number,
): value is string | undefined | null {
  return (
    value == null ||
    (typeof value === "string" && value.trim().length <= maxLength)
  );
}
