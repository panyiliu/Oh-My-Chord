export type TextMeasurer = {
  measure: (text: string) => number;
  destroy: () => void;
};

function normalizeMeasureText(text: string): string {
  // Align measurement semantics with rendered token rows.
  return text.replace(/ /g, "\u00A0");
}

export function createMeasure(font: string, opts?: { fontWeight?: number | string }): TextMeasurer {
  // SSR safety: Next.js may evaluate client component render paths on server.
  // In that phase, `document` is unavailable; use a deterministic fallback.
  if (typeof document === "undefined") {
    return {
      measure: (text: string) => normalizeMeasureText(text).length * 8,
      destroy: () => {},
    };
  }

  let span: HTMLSpanElement | null = null;

  const ensureSpan = () => {
    if (span && span.isConnected) return span;
    span = document.createElement("span");
    span.style.position = "absolute";
    span.style.visibility = "hidden";
    span.style.whiteSpace = "pre";
    span.style.font = font;
    if (opts?.fontWeight != null) {
      span.style.fontWeight = String(opts.fontWeight);
    }
    document.body.appendChild(span);
    return span;
  };

  return {
    measure: (text: string) => {
      const live = ensureSpan();
      live.textContent = normalizeMeasureText(text);
      return live.getBoundingClientRect().width;
    },
    destroy: () => {
      span?.remove();
      span = null;
    },
  };
}
