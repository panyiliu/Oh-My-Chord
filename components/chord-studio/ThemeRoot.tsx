"use client";

import { useEffect } from "react";
import { readTheme } from "@/lib/uiPrefs";

function applyThemeToDocument() {
  const t = readTheme();
  const root = document.documentElement;
  let mode: "light" | "dark" = "light";
  if (t === "dark") mode = "dark";
  else if (t === "light") mode = "light";
  else mode = window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
  root.dataset.theme = mode;
}

export function ThemeRoot({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    applyThemeToDocument();
    const onChange = () => applyThemeToDocument();
    window.addEventListener("chordly-theme-change", onChange);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", onChange);
    return () => {
      window.removeEventListener("chordly-theme-change", onChange);
      mq.removeEventListener("change", onChange);
    };
  }, []);

  return <>{children}</>;
}
