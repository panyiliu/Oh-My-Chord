import type { Barre, Chord, Finger } from "svguitar";

export type ChordVariant = {
  label?: string;
  chord: Chord;
};

export type MinimalChordShapeMap = Record<string, ChordVariant[]>;

function v(
  chord: {
    title?: string;
    position?: number;
    fingers: Finger[];
    barres?: Barre[];
  },
  label?: string,
): ChordVariant {
  return {
    label,
    chord: {
      title: chord.title,
      position: chord.position,
      fingers: chord.fingers,
      barres: chord.barres ?? [],
    },
  };
}

/**
 * 最小内置指法库（只为第一阶段打印汇总区跑通闭环）。
 *
 * 约定与 SVGuitar demo 一致：
 * - position 表示起始把位（第一品=1）
 * - fingers/barres 的 fret 使用相对品位（窗口内 1..frets）
 */
export const MINIMAL_CHORD_SHAPES: MinimalChordShapeMap = {
  C: [
    v(
      {
        title: "C",
        fingers: [
          [2, 1, "1"], // B string, 1st fret
          [4, 2, "2"], // D string, 2nd fret
          [5, 3, "3"], // A string, 3rd fret
        ],
        barres: [],
      },
      "开放",
    ),
  ],
  Am: [
    v(
      {
        title: "Am",
        fingers: [
          [2, 1, "1"],
          [3, 2, "2"],
          [4, 2, "3"],
        ],
      },
      "开放",
    ),
  ],
  G: [
    v(
      {
        title: "G",
        fingers: [
          [1, 3, "2"],
          [6, 3, "3"],
          [5, 2, "1"],
        ],
      },
      "开放",
    ),
  ],
  Dm: [
    v(
      {
        title: "Dm",
        fingers: [
          [1, 1, "1"],
          [3, 2, "2"],
          [2, 3, "3"],
        ],
      },
      "开放",
    ),
  ],
  Em: [
    v(
      {
        title: "Em",
        fingers: [
          [5, 2, "2"],
          [4, 2, "3"],
        ],
      },
      "开放",
    ),
  ],
  F: [
    // F (E-shape) 1FR full barre
    v(
      {
        title: "F",
        position: 1,
        fingers: [
          [3, 2, "2"],
          [5, 3, "3"],
          [4, 3, "4"],
        ],
        barres: [
          {
            fromString: 6,
            toString: 1,
            fret: 1,
            text: "1",
            style: "rectangle",
          },
        ],
      },
      "1品横按",
    ),
  ],
};

export function normalizeChordKey(raw: string): string {
  return String(raw ?? "").trim();
}

