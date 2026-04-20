import { Note } from "tonal";

/** One spelling per pitch class; avoids chained Note.transpose multi-accidental drift. */
const CHROMATIC_SHARP = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;

export function transposePcStable(pc: string, semitones: number): string {
  if (semitones === 0) return pc;
  const chroma = Note.chroma(pc);
  if (chroma === undefined) return pc;
  const idx = ((chroma + semitones) % 12 + 12) % 12;
  return CHROMATIC_SHARP[idx]!;
}
