const KEY = "chordly:chordRecognition";

export type ChordRecognitionSaved = {
  chordSuffixPart?: string;
  chordLineRatio?: number;
  parenAnnotationPattern?: string;
  /** 正则未命中时用 Tonal `Chord.get` 回退；默认 true，仅 `false` 关闭 */
  useTonalFallback?: boolean;
};

export function readChordRecognition(): Partial<ChordRecognitionSaved> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const o = JSON.parse(raw) as unknown;
    if (!o || typeof o !== "object") return null;
    return o as Partial<ChordRecognitionSaved>;
  } catch {
    return null;
  }
}

export function writeChordRecognition(data: ChordRecognitionSaved): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(data));
  window.dispatchEvent(new Event("chordly-chord-recognition"));
}

export function clearChordRecognition(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("chordly-chord-recognition"));
}
