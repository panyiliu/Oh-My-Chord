import type { UgTemplateConfig } from "@/lib/types";
import { DEFAULT_UG_TEMPLATE } from "@/lib/parser/ugSourceParser";

const KEY = "chordly:ugTemplate";

function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object";
}

export function readUgTemplate(): UgTemplateConfig {
  if (typeof window === "undefined") return { ...DEFAULT_UG_TEMPLATE };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_UG_TEMPLATE };
    const data = JSON.parse(raw) as unknown;
    if (!isRecord(data)) return { ...DEFAULT_UG_TEMPLATE };
    return {
      ...DEFAULT_UG_TEMPLATE,
      ...Object.fromEntries(
        Object.entries(DEFAULT_UG_TEMPLATE).map(([k]) => [
          k,
          typeof data[k] === "string" && String(data[k]).trim() ? String(data[k]) : DEFAULT_UG_TEMPLATE[k as keyof UgTemplateConfig],
        ]),
      ),
    } as UgTemplateConfig;
  } catch {
    return { ...DEFAULT_UG_TEMPLATE };
  }
}

export function writeUgTemplate(next: UgTemplateConfig): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new Event("chordly-ug-template"));
}

export function clearUgTemplate(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("chordly-ug-template"));
}

export function validateUgTemplateInput(input: UgTemplateConfig): { ok: true; saved: UgTemplateConfig } | { ok: false; message: string } {
  const requiredKeys: Array<keyof UgTemplateConfig> = [
    "titleArtistPattern",
    "keyPattern",
    "capoPattern",
    "startBoundaryPattern",
    "stopBoundaryPattern",
    "uiNoisePattern",
  ];
  for (const k of requiredKeys) {
    const value = input[k]?.trim();
    if (!value) return { ok: false, message: `${k} 不能为空` };
    try {
      new RegExp(value, "i");
    } catch {
      return { ok: false, message: `${k} 不是合法正则` };
    }
  }
  const saved: UgTemplateConfig = {
    titleArtistPattern: input.titleArtistPattern.trim(),
    keyPattern: input.keyPattern.trim(),
    capoPattern: input.capoPattern.trim(),
    startBoundaryPattern: input.startBoundaryPattern.trim(),
    stopBoundaryPattern: input.stopBoundaryPattern.trim(),
    uiNoisePattern: input.uiNoisePattern.trim(),
  };
  return { ok: true, saved };
}
