"use client";

import type { UgToken } from "@/lib/layout/ugTypes";

export function UgTokenRow({
  tokens,
  isChord,
}: {
  tokens: UgToken[];
  isChord: boolean;
}) {
  const show = (value: string, isSpace: boolean) =>
    isSpace ? value.replace(/ /g, "\u00A0") : value;

  return (
    <div className={`_6yV4q ${isChord ? "ug-row-chord" : "ug-row-lyric"}`}>
      {tokens.map((t, i) => {
        if (isChord && t.type === "chord") {
          return (
            <span key={i} className="c2VLQ eSJpP">
              {show(t.value, false)}
            </span>
          );
        }
        if (!isChord && t.type === "text") {
          return <span key={i}>{show(t.value, false)}</span>;
        }
        return <span key={i}>{show(t.value, t.type === "space")}</span>;
      })}
    </div>
  );
}

