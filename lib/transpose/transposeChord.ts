import { Chord } from "tonal";
import { normalizeAsciiAccidentals } from "@/lib/transpose/normalizeChordRoot";
import { transposePcStable } from "@/lib/transpose/transposePcStable";

export function transposeChord(chord: string, semitones: number): string {
  if (semitones === 0) return chord;
  const trimmed = chord.trim();
  if (!trimmed) return chord;
  const ascii = normalizeAsciiAccidentals(trimmed);
  const [tonic, type, bass] = Chord.tokenize(ascii);
  if (!tonic) return chord;
  const newTonic = transposePcStable(tonic, semitones);
  const newBass = bass ? transposePcStable(bass, semitones) : "";
  const slash = newBass ? `/${newBass}` : "";
  return `${newTonic}${type}${slash}`;
}
