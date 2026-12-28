import type { AnalysisRecord, AppSettings } from '../types';

export const HISTORY_KEY = 'threatlens.history.v2';
export const SETTINGS_KEY = 'threatlens.settings.v1';
export const MAX_HISTORY_ITEMS = 40;

export const DEFAULT_SETTINGS: AppSettings = {
  displayName: 'Investigator',
  motionEffects: true,
  smoothScroll: true,
  defaultScanMode: 'heuristic',
};

export function loadSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      displayName:
        typeof parsed.displayName === 'string' && parsed.displayName.trim()
          ? parsed.displayName.trim().slice(0, 40)
          : DEFAULT_SETTINGS.displayName,
      motionEffects: parsed.motionEffects !== false,
      smoothScroll: parsed.smoothScroll !== false,
      defaultScanMode: parsed.defaultScanMode === 'demo' ? 'demo' : 'heuristic',
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* Storage can be unavailable in private or hardened browser contexts. */
  }
}

export function loadHistory(): AnalysisRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as AnalysisRecord[])
      .filter((item) => item && typeof item.id === 'string' && typeof item.createdAt === 'string')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export function saveHistory(records: AnalysisRecord[]) {
  if (typeof window === 'undefined') return;
  let safe = records.slice(0, MAX_HISTORY_ITEMS);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(safe));
      return;
    } catch {
      // Thumbnails dominate storage size. If the quota is tight, drop them from
      // the oldest records first and try again instead of losing the history.
      const withoutOldestThumb = [...safe];
      let removed = false;
      for (let index = withoutOldestThumb.length - 1; index >= 0; index -= 1) {
        if (withoutOldestThumb[index].thumbnail) {
          withoutOldestThumb[index] = { ...withoutOldestThumb[index], thumbnail: undefined };
          removed = true;
          break;
        }
      }
      if (!removed) {
        safe = safe.slice(0, Math.max(1, safe.length - 5));
      } else {
        safe = withoutOldestThumb;
      }
    }
  }
}

export function clearStoredHistory() {
  try {
    window.localStorage.removeItem(HISTORY_KEY);
  } catch {
    /* ignore */
  }
}
