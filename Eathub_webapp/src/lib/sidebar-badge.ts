export function markSidebarIdsSeen(storageKey: string, ids: string[]): void {
  if (typeof window === 'undefined' || !ids.length) return;
  try {
    const raw = localStorage.getItem(storageKey);
    const existing: string[] = raw ? JSON.parse(raw) : [];
    const merged = Array.from(new Set([...(Array.isArray(existing) ? existing : []), ...ids])).slice(-200);
    localStorage.setItem(storageKey, JSON.stringify(merged));
  } catch {
    // Ignore storage quota/JSON errors
  }
}

export function getUnseenSidebarCount(
  storageKey: string,
  ids: string[],
  isTargetScreenOpen: boolean
): number {
  if (isTargetScreenOpen) {
    markSidebarIdsSeen(storageKey, ids);
    return 0;
  }
  if (typeof window === 'undefined' || !ids.length) return 0;
  try {
    const raw = localStorage.getItem(storageKey);
    const seen = new Set<string>(raw ? JSON.parse(raw) : []);
    return ids.filter((id) => id && !seen.has(id)).length;
  } catch {
    return ids.length;
  }
}
