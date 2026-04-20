import { createDefaultChordRecognitionRuntime } from "@/lib/parser/chordRecognitionConfig";

export const CHORD_TOKEN_RE = createDefaultChordRecognitionRuntime().chordTokenRe;

