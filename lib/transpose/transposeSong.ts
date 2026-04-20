import { Chord } from "tonal";
import type { Song } from "@/lib/types";
import { normalizeKeyStringForTranspose } from "@/lib/transpose/normalizeChordRoot";
import { transposeChord } from "@/lib/transpose/transposeChord";
import { transposePcStable } from "@/lib/transpose/transposePcStable";
import { serializeSongToRaw } from "@/lib/serializeSongToRaw";

function transposeKeyField(key: string, delta: number): string {
  const t = key.trim();
  const m = t.match(/^(\S+)(.*)$/);
  if (!m) return key;
  const word = normalizeKeyStringForTranspose(m[1]);
  const [tonic, type] = Chord.tokenize(word);
  if (!tonic) return key;
  const newTonic = transposePcStable(tonic, delta);
  return newTonic + type + m[2];
}

export function transposeSong(song: Song, delta: number): Song {
  if (delta === 0) return song;
  const sections = song.sections.map((sec) => ({
    ...sec,
    lines: sec.lines.map((line) => ({
      ...line,
      chords: line.chords.map((c) => ({
        ...c,
        chord: transposeChord(c.chord, delta),
      })),
    })),
  }));

  let key = song.key;
  if (key) key = transposeKeyField(key, delta);

  const transposeOffset = song.transposeOffset + delta;
  const { rawText: _rawText, ...songWithoutRaw } = song;
  void _rawText;

  const next: Song = {
    ...song,
    sections,
    key,
    transposeOffset,
    updatedAt: Date.now(),
  };

  // Keep persisted/edit rawText consistent with transposed sections.
  return {
    ...next,
    rawText: serializeSongToRaw({
      ...songWithoutRaw,
      sections: next.sections,
      key: next.key,
      transposeOffset: next.transposeOffset,
      updatedAt: next.updatedAt,
    }),
  };
}
