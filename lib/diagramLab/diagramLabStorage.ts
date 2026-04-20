import {
  defaultDiagramLabState,
  DIAGRAM_LAB_STORAGE_KEY,
  mergeDiagramLabState,
  type DiagramLabState,
} from "@/lib/diagramLab/diagramLabTypes";

export function loadDiagramLabState(): DiagramLabState {
  if (typeof window === "undefined") return defaultDiagramLabState;
  try {
    const raw = window.localStorage.getItem(DIAGRAM_LAB_STORAGE_KEY);
    if (!raw) return defaultDiagramLabState;
    const parsed = JSON.parse(raw) as Partial<DiagramLabState>;
    return mergeDiagramLabState(parsed);
  } catch {
    return defaultDiagramLabState;
  }
}

export function saveDiagramLabState(state: DiagramLabState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DIAGRAM_LAB_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors to avoid breaking rendering.
  }
}
