"use client";

import { useEffect, useState } from "react";
import type { ChordCollectionJson } from "@/lib/chordCollection/types";

let cached: ChordCollectionJson | null = null;
let inFlight: Promise<ChordCollectionJson> | null = null;

async function fetchChordCollection(): Promise<ChordCollectionJson> {
  if (cached) return cached;
  if (inFlight) return inFlight;
  inFlight = fetch("/api/chord-collection", { cache: "no-store" })
    .then(async (r) => {
      if (!r.ok) throw new Error(`Chord collection fetch failed: ${r.status}`);
      const j = (await r.json()) as { ok: boolean; data?: ChordCollectionJson; message?: string };
      if (!j.ok || !j.data) throw new Error(j.message || "Chord collection response invalid");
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

