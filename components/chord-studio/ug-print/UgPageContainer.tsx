"use client";

import type { ReactNode } from "react";
import type { PageLayout } from "@/lib/layout/ugTypes";
import { UgTokenRow } from "@/components/chord-studio/ug-print/UgLine";

function renderUnit(unit: PageLayout["left"][number], key: string) {
  if (unit.unit.kind === "sectionTitle") {
    return (
      <div key={key} className="_6yV4q sectionTitle">
        {unit.unit.title}
      </div>
    );
  }
  if (unit.unit.kind === "emptyLine") {
    return (
      <div key={key} className="_6yV4q emptyLine">
        {"\u00A0"}
      </div>
    );
  }
  return (
    <div key={key} className="CMdAe">
      {unit.fragments.map((f, i) => (
        <div key={i}>
          <UgTokenRow tokens={f.chordTokens} isChord />
          {f.lyricTokens.length > 0 ? (
            <UgTokenRow tokens={f.lyricTokens} isChord={false} />
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function UgPageContainer({
  page,
  mode,
  paged,
  showMeta,
  summaryNode,
  metaTitle,
  metaArtist,
}: {
  page: PageLayout;
  mode: "single" | "double";
  paged: boolean;
  showMeta: boolean;
  summaryNode?: ReactNode;
  metaTitle: string;
  metaArtist: string;
}) {
  const metaNode = showMeta ? (
    <div className="chord-score-meta mb-3 border-b border-[var(--hair)] pb-2">
      <h1 className="cs-font-display text-2xl font-semibold text-[var(--ink)]">
        {metaTitle}
      </h1>
      <p className="text-sm text-[var(--muted)]">{metaArtist}</p>
    </div>
  ) : null;

  const body =
    mode === "single" ? (
      <div className="_22BVQ">
        {page.left.map((u, i) => renderUnit(u, `single-${i}`))}
      </div>
    ) : (
      <div className="_22BVQ uwJ7i">
        <div className="EWlOf">
          {page.left.map((u, i) => renderUnit(u, `left-${i}`))}
        </div>
        <div className="EWlOf">
          {page.right.map((u, i) => renderUnit(u, `right-${i}`))}
        </div>
      </div>
    );

  if (!paged) {
    return (
      <div className="ug-flow-container">
        {metaNode}
        {summaryNode}
        {body}
      </div>
    );
  }

  return (
    <div className="page-container chord-print-page-frame">
      {metaNode}
      {summaryNode}
      {body}
      <div className="HH2dX">
        Page {page.pageNumber}/{page.totalPages}
      </div>
    </div>
  );
}
