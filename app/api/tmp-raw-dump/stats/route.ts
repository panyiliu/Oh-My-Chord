import { NextResponse } from "next/server";
import {
  tmpRawDumpBucketBaseDirAbs,
  tmpRawDumpRootBaseDirAbs,
  tmpRawDumpRootBaseDirRel,
  tmpRawDumpStats,
} from "@/lib/server/tmpRawDump";
import { noStoreJsonInit } from "@/lib/server/scoreApiShared";

export const runtime = "nodejs";

export async function GET() {
  try {
    const api = await tmpRawDumpStats({ baseDirAbs: tmpRawDumpBucketBaseDirAbs("api") });
    const simulate = await tmpRawDumpStats({
      baseDirAbs: tmpRawDumpBucketBaseDirAbs("simulate"),
    });

    const totalRecords = api.totalRecords + simulate.totalRecords;
    const totalBytes = api.totalBytes + simulate.totalBytes;
    const duplicateEntries = api.duplicateEntries + simulate.duplicateEntries;
    const prunedCount = api.prunedCount + simulate.prunedCount;
    const lastPrunedAt = Math.max(api.lastPrunedAt, simulate.lastPrunedAt);

    const stats = {
      baseDirAbs: tmpRawDumpRootBaseDirAbs(),
      baseDirRel: tmpRawDumpRootBaseDirRel(),
      totalRecords,
      totalBytes,
      duplicateEntries,
      prunedCount,
      lastPrunedAt,
      bucketStats: {
        api: {
          totalRecords: api.totalRecords,
          totalBytes: api.totalBytes,
          duplicateEntries: api.duplicateEntries,
          prunedCount: api.prunedCount,
          lastPrunedAt: api.lastPrunedAt,
        },
        simulate: {
          totalRecords: simulate.totalRecords,
          totalBytes: simulate.totalBytes,
          duplicateEntries: simulate.duplicateEntries,
          prunedCount: simulate.prunedCount,
          lastPrunedAt: simulate.lastPrunedAt,
        },
      },
    };

    return NextResponse.json({ status: "success", stats }, noStoreJsonInit(200));
  } catch (e) {
    void e;
    return NextResponse.json(
      {
        status: "error",
        message: "stats failed",
      },
      noStoreJsonInit(500),
    );
  }
}

