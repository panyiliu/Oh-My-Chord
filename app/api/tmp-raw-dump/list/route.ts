import { NextResponse } from "next/server";
import {
  tmpRawDumpBucketBaseDirAbs,
  tmpRawDumpList,
} from "@/lib/server/tmpRawDump";
import { noStoreJsonInit } from "@/lib/server/scoreApiShared";

export const runtime = "nodejs";

function parseLimit(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return undefined;
  return Math.max(1, Math.min(200, n));
}

export async function GET(req: Request) {
  try {
    const u = new URL(req.url);
    const limit = parseLimit(u.searchParams.get("limit"));
    const apiEntries = await tmpRawDumpList({
      limit,
      baseDirAbs: tmpRawDumpBucketBaseDirAbs("api"),
    });
    const simulateEntries = await tmpRawDumpList({
      limit,
      baseDirAbs: tmpRawDumpBucketBaseDirAbs("simulate"),
    });
    const entries = [...apiEntries, ...simulateEntries].sort(
      (a, b) => b.lastFetchedAt - a.lastFetchedAt,
    );
    const sliced = limit ? entries.slice(0, limit) : entries;
    return NextResponse.json(
      { status: "success", entries: sliced },
      noStoreJsonInit(200),
    );
  } catch (e) {
    void e;
    return NextResponse.json(
      {
        status: "error",
        message: "list failed",
      },
      noStoreJsonInit(500),
    );
  }
}

