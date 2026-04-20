/** Unicode accidentals → ASCII for Tonal tokenize. */

export function normalizeAsciiAccidentals(s: string): string {
  return s
    .replace(/\u266f/g, "#")
    .replace(/\u266d/g, "b")
    .replace(/＃/g, "#");
}

/** First whitespace-delimited token only (e.g. key line `D♯ major`). */
export function normalizeKeyStringForTranspose(key: string): string {
  const t = key.trim();
  const m = t.match(/^(\S+)(.*)$/);
  if (!m) return t;
  return normalizeAsciiAccidentals(m[1]) + m[2];
}
