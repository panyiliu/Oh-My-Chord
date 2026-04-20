export type TmpRawDumpPrefsSaved = {
  tmpDumpEnabled?: boolean;
  tmpRetentionDays?: number;
};

export type TmpRawDumpPrefs = {
  tmpDumpEnabled: boolean;
  tmpRetentionDays: number;
};

const KEY = "chordly:tmpRawDump";

export function readTmpRawDumpPrefs(): TmpRawDumpPrefs {
  if (typeof window === "undefined") {
    return { tmpDumpEnabled: false, tmpRetentionDays: 14 };
  }
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { tmpDumpEnabled: false, tmpRetentionDays: 14 };
    const data = JSON.parse(raw) as TmpRawDumpPrefsSaved;
    return {
      tmpDumpEnabled: data.tmpDumpEnabled === true,
      tmpRetentionDays:
        typeof data.tmpRetentionDays === "number" && Number.isFinite(data.tmpRetentionDays)
          ? Math.max(0, Math.floor(data.tmpRetentionDays))
          : 14,
    };
  } catch {
    return { tmpDumpEnabled: false, tmpRetentionDays: 14 };
  }
}

export function writeTmpRawDumpPrefs(prefs: TmpRawDumpPrefs): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(prefs));
  window.dispatchEvent(new Event("chordly-tmp-raw-dump-prefs"));
}

export function clearTmpRawDumpPrefs(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("chordly-tmp-raw-dump-prefs"));
}

