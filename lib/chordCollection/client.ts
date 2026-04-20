"use client";

import { useEffect, useState } from "react";
import type { ChordCollectionJson } from "@/lib/chordCollection/types";

let cached: ChordCollectionJson | null = null;
let inFlight: Promise<ChordCollectionJson> | null = null;

async function fetchChordCollection(): Promise<ChordCollectionJson> {
  if (cached) return cached;
  if (inFlight) return inFlight;
  // #region agent log
  fetch("http://127.0.0.1:7530/ingest/9e58b33a-d497-4dfa-a194-eaadd689525c", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Debug-Session-Id": "6f8489",
    },
    body: JSON.stringify({
      sessionId: "6f8489",
      runId: "pre-fix",
      hypothesisId: "H3",
      location: "lib/chordCollection/client.ts:fetchChordCollection",
      message: "client fetch starts",
      data: {},
      timestamp: Date.now(),
    }),
  }).catch(() => {});
  // #endregion
  inFlight = fetch("/api/chord-collection", { cache: "no-store" })
    .then(async (r) => {
      if (!r.ok) throw new Error(`Chord collection fetch failed: ${r.status}`);
      const j = (await r.json()) as { ok: boolean; data?: ChordCollectionJson; message?: string };
      if (!j.ok || !j.data) throw new Error(j.message || "Chord collection response invalid");
      // #region agent log
      fetch("http://127.0.0.1:7530/ingest/9e58b33a-d497-4dfa-a194-eaadd689525c", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Debug-Session-Id": "6f8489",
        },
        body: JSON.stringify({
          sessionId: "6f8489",
          runId: "pre-fix",
          hypothesisId: "H3",
          location: "lib/chordCollection/client.ts:fetchChordCollection",
          message: "client fetch success",
          data: { keysCount: Object.keys(j.data).length },
          timestamp: Date.now(),
        }),
      }).catch(() => {});
      // #endregion
      cached = j.data;
      return j.data;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

export function useChordCollection() {
  const [data, setData] = useState<ChordCollectionJson | null>(cached);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cached) return;
    void fetchChordCollection()
      .then((d) => setData(d))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  return { data, error };
}

