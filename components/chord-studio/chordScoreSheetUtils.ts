import { transposeSong } from "@/lib/transpose/transposeSong";
import type { Song } from "@/lib/types";

/** 与编辑器预览一致：以解析得到的 sections 为底，再叠 `transposeOffset` */
export function applyTransposeIfNeeded(
  song: Song,
  baseSections: Song["sections"],
): Song {
  const t = song.transposeOffset;
  let next: Song = {
    ...song,
    sections: baseSections,
    transposeOffset: 0,
    updatedAt: Date.now(),
  };
  if (t !== 0) next = transposeSong(next, t);
  return next;
}
