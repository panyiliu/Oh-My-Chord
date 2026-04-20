import type { Barre, Chord, Finger } from "svguitar";
import type { ChordCollectionShape } from "@/lib/chordCollection/types";

type Pos = "x" | "0" | number;

function parsePos(v: string): Pos {
  const t = String(v ?? "").trim().toLowerCase();
  if (t === "x") return "x";
  if (t === "0") return "0";
  const n = Number.parseInt(t, 10);
  return Number.isFinite(n) ? n : "x";
}

function toStringIndexFromCollectionIndex(i: number): number {
  // chord-collection positions are typically low E -> high e (6 values).
  // SVGuitar expects stringIndex starting at 1 for the high e string.
  // Therefore: collection 0(low E) -> stringIndex 6, ... 5(high e) -> 1.
  return 6 - i;
}

function minFretAbsolute(positions: Pos[]): number {
  let min = Number.POSITIVE_INFINITY;
  for (const p of positions) {
    if (typeof p !== "number") continue;
    if (p <= 0) continue;
    if (p < min) min = p;
  }
  return Number.isFinite(min) ? min : 1;
}

function buildBarres(fingers: Array<{ stringIndex: number; relFret: number; fingerNo: number }>): Barre[] {
  const byFinger = new Map<number, Array<{ stringIndex: number; relFret: number }>>();
  for (const f of fingers) {
    const list = byFinger.get(f.fingerNo) ?? [];
    list.push({ stringIndex: f.stringIndex, relFret: f.relFret });
    byFinger.set(f.fingerNo, list);
  }

  const out: Barre[] = [];
  for (const [fingerNo, list] of byFinger) {
    if (list.length < 2) continue;
    const fret = list[0]!.relFret;
    if (!list.every((x) => x.relFret === fret)) continue;
    const strings = list.map((x) => x.stringIndex);
    const fromString = Math.max(...strings);
    const toString = Math.min(...strings);
    if (fromString === toString) continue;
    out.push({
      fromString,
      toString,
      fret,
      style: "rectangle",
    });
  }
  return out;
}

export function chordCollectionShapeToSvguitar(
  name: string,
  shape: ChordCollectionShape,
  fingeringIndex = 0,
): Chord {
  const parsedPositions = (shape.positions ?? []).map(parsePos);
  const position = minFretAbsolute(parsedPositions);
  const fingerings = shape.fingerings ?? [];
  const chosen = fingerings[fingeringIndex] ?? fingerings[0] ?? [];

  const buildFingers = (basePosition: number) => {
    const fingers: Finger[] = [];
    const pressedForBarre: Array<{ stringIndex: number; relFret: number; fingerNo: number }> = [];
    for (let i = 0; i < 6; i++) {
      const p = parsedPositions[i] ?? "x";
      const stringIndex = toStringIndexFromCollectionIndex(i);

      if (p === "x") {
        fingers.push([stringIndex, "x"]);
        continue;
      }
      if (p === "0") {
        fingers.push([stringIndex, 0]);
        continue;
      }

      const absFret = p;
      const relFret = absFret - basePosition + 1;
      const fingerNoRaw = chosen[i] ?? "0";
      const fingerNo = Number.parseInt(fingerNoRaw, 10);
      const hasFingerNo = Number.isFinite(fingerNo) && fingerNo > 0;
      fingers.push([stringIndex, relFret] as Finger);
      if (hasFingerNo) pressedForBarre.push({ stringIndex, relFret, fingerNo });
    }
    return { fingers, pressedForBarre };
  };

  const canonical = buildFingers(position);
  const barres = buildBarres(canonical.pressedForBarre);
  const hasOpenString = parsedPositions.some((p) => p === "0");
  const pressedFrets = parsedPositions.filter((p): p is number => typeof p === "number" && p > 0);
  const minPressedFret = pressedFrets.length > 0 ? Math.min(...pressedFrets) : 1;
  const shouldHidePositionLabel = barres.length === 0 && hasOpenString && minPressedFret >= 2;

  if (!shouldHidePositionLabel) {
    return { title: name, position, fingers: canonical.fingers, barres };
  }

  const openStyle = buildFingers(1);
  return { title: name, position: 1, fingers: openStyle.fingers, barres: [] };
}

export function describeChordCollectionVariant(shape: ChordCollectionShape): string {
  const parsedPositions = (shape.positions ?? []).map(parsePos);
  const minAbs = minFretAbsolute(parsedPositions);
  const hasOpen = parsedPositions.some((p) => p === "0");
  const hasMute = parsedPositions.some((p) => p === "x");
  const pressedCount = parsedPositions.filter((p) => typeof p === "number" && p > 0).length;

  if (pressedCount === 0) return "空弦";
  if (minAbs <= 1 && hasOpen && !hasMute) return "开放";
  if (minAbs <= 1) return "1品";
  return `${minAbs}FR`;
}

