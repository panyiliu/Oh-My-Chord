/**
 * 和弦 token / 和弦行判定入口；实现见 chordRecognitionConfig（设置可改后缀与阈值）。
 */
export {
  DEFAULT_CHORD_LINE_RATIO,
  DEFAULT_CHORD_SUFFIX_PART,
  DEFAULT_PAREN_ANNOTATION_PATTERN,
  DEFAULT_USE_TONAL_FALLBACK,
  TONAL_CHORD_TOKEN_MAX_LEN,
  buildChordTokenRegExp,
  createDefaultChordRecognitionRuntime,
  formatChordTokenRegExpSource,
  getChordRecognitionRuntime,
  isChordToken,
  looksLikeChordLine,
  mergeChordSuffixParts,
  normalizeGermanHChordToken,
  splitChordSuffixAlternates,
  tryFullPatternRegExp,
  validateChordRecognitionInput,
} from "@/lib/parser/chordRecognitionConfig";
export type { ChordRecognitionRuntime } from "@/lib/parser/chordRecognitionConfig";
