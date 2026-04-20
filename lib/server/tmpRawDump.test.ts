import { describe, expect, it, beforeEach, afterEach } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  tmpRawDumpList,
  tmpRawDumpSave,
  tmpRawDumpStats,
  tmpRawDumpViewRaw,
  tmpRawDumpBucketBaseDirAbs,
  tmpRawDumpRootBaseDirAbs,
} from "@/lib/server/tmpRawDump";

function mkBaseDirAbs(): string {
  const root = path.join(os.tmpdir(), `chordly-tmp-rawdump-test-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  // The module expects baseDirAbs to contain index.json and <hash>.txt files.
  return path.join(root, "fetch-raw");
}

describe("tmpRawDump", () => {
  let baseDirAbs: string;

  beforeEach(() => {
    baseDirAbs = mkBaseDirAbs();
  });

  afterEach(async () => {
    await fs.rm(baseDirAbs, { recursive: true, force: true });
  });

  it("dedup by url and increments hitCount; keeps raw content", async () => {
    const url =
      "https://tabs.ultimate-guitar.com/tab/john-denver/leaving-on-a-jet-plane-chords-32979";
    const raw1 = "Hello\r\nWorld";
    const raw2 = "Hello\r\nWorld";

    await tmpRawDumpSave(
      { url, mode: "api", rawText: raw1, retentionDays: 14 },
      { baseDirAbs },
    );
    await tmpRawDumpSave(
      { url, mode: "api", rawText: raw2, retentionDays: 14 },
      { baseDirAbs },
    );

    const stats = await tmpRawDumpStats({ baseDirAbs });
    expect(stats.totalRecords).toBe(1);

    const list = await tmpRawDumpList({ baseDirAbs, limit: 10 });
    expect(list).toHaveLength(1);
    expect(list[0]!.hitCount).toBe(2);

    const raw = await tmpRawDumpViewRaw(list[0]!.urlHash, { baseDirAbs });
    expect(raw).toBe(raw1);
  });

  it("overwrites raw when content differs (same url)", async () => {
    const url =
      "https://tabs.ultimate-guitar.com/tab/john-denver/leaving-on-a-jet-plane-chords-32979";
    const raw1 = "A";
    const raw2 = "B\nC";

    await tmpRawDumpSave(
      { url, mode: "simulate", rawText: raw1, retentionDays: 14 },
      { baseDirAbs },
    );
    await tmpRawDumpSave(
      { url, mode: "simulate", rawText: raw2, retentionDays: 14 },
      { baseDirAbs },
    );

    const list = await tmpRawDumpList({ baseDirAbs, limit: 10 });
    expect(list).toHaveLength(1);
    expect(list[0]!.hitCount).toBe(2);

    const raw = await tmpRawDumpViewRaw(list[0]!.urlHash, { baseDirAbs });
    expect(raw).toBe(raw2);
  });

  it("prunes expired entries on stats/list/view", async () => {
    const url = "https://example.com/a";
    const raw = "X";

    await tmpRawDumpSave(
      { url, mode: "api", rawText: raw, retentionDays: 0 },
      { baseDirAbs },
    );

    // Immediately after save the entry exists; later calls will prune it.
    const indexRaw = await fs.readFile(
      path.join(baseDirAbs, "index.json"),
      "utf-8",
    );
    const idx = JSON.parse(indexRaw) as { entries?: Record<string, unknown> };
    const urlHash = idx.entries ? Object.keys(idx.entries)[0] : undefined;
    expect(urlHash).toBeDefined();

    const stats = await tmpRawDumpStats({ baseDirAbs });
    expect(stats.totalRecords).toBe(0);

    const list = await tmpRawDumpList({ baseDirAbs, limit: 10 });
    expect(list).toHaveLength(0);

    await expect(
      tmpRawDumpViewRaw(urlHash!, { baseDirAbs }),
    ).rejects.toThrow();
  });

  it("rejects invalid urlHash in view", async () => {
    await expect(
      tmpRawDumpViewRaw("not-a-hash", { baseDirAbs }),
    ).rejects.toThrow();
  });

  it("bucket helper resolves api/simulate base directories", () => {
    const root = tmpRawDumpRootBaseDirAbs();
    expect(tmpRawDumpBucketBaseDirAbs("api")).toBe(path.join(root, "api"));
    expect(tmpRawDumpBucketBaseDirAbs("simulate")).toBe(
      path.join(root, "simulate"),
    );
  });
});

