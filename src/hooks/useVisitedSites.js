import { useState, useCallback, useEffect, useMemo } from 'react';

const STORAGE_KEY = 'nhle-heritage-passport-v1';

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Pure parser for Heritage Passport JSON exports (v1 `visitedIds` array or v2 `entries` map).
 * Returns `{ entries: Record<string, { visitedAt: string, note: string }> }`.
 */
export function parsePassportJson(text) {
  const parsed = JSON.parse(text);
  const entries = {};

  if (Array.isArray(parsed)) {
    parsed.forEach((id) => {
      const key = String(id).trim();
      if (key && key.length <= 32) entries[key] = { visitedAt: '', note: '' };
    });
    return entries;
  }

  if (parsed && typeof parsed === 'object') {
    if (parsed.entries && typeof parsed.entries === 'object' && !Array.isArray(parsed.entries)) {
      Object.entries(parsed.entries).forEach(([rawKey, val]) => {
        const key = String(rawKey).trim();
        if (!key || key.length > 32) return;
        entries[key] = {
          visitedAt: typeof val?.visitedAt === 'string' ? val.visitedAt.slice(0, 10) : '',
          note: typeof val?.note === 'string' ? val.note.slice(0, 1000) : '',
        };
      });
    }
    if (Array.isArray(parsed.visitedIds)) {
      parsed.visitedIds.forEach((id) => {
        const key = String(id).trim();
        if (key && key.length <= 32 && !entries[key]) {
          entries[key] = { visitedAt: '', note: '' };
        }
      });
      return entries;
    }
    if (Object.keys(entries).length > 0) return entries;
  }

  throw new Error('Invalid Heritage Passport JSON: expected "visitedIds" or "entries".');
}

function loadInitialEntries() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return parsePassportJson(raw);
  } catch {
    return {};
  }
}

/**
 * Zero-backend Heritage Passport hook persisted in browser localStorage.
 * Tracks visited NHLE sites with optional visit dates & personal field notes,
 * plus backward-compatible v1/v2 JSON export and merge-import support.
 */
export function useVisitedSites() {
  const [entries, setEntries] = useState(loadInitialEntries);

  const visitedIds = useMemo(() => new Set(Object.keys(entries)), [entries]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: 2,
          updatedAt: new Date().toISOString(),
          visitedIds: Object.keys(entries),
          entries,
        })
      );
    } catch {
      // Ignore quota/private-mode storage errors
    }
  }, [entries]);

  const toggleVisited = useCallback((listEntry) => {
    const key = String(listEntry);
    setEntries((prev) => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = { visitedAt: todayIsoDate(), note: '' };
      }
      return next;
    });
  }, []);

  const updateVisitMeta = useCallback((listEntry, patch) => {
    const key = String(listEntry);
    setEntries((prev) => {
      const existing = prev[key] || { visitedAt: todayIsoDate(), note: '' };
      return {
        ...prev,
        [key]: {
          visitedAt: patch.visitedAt !== undefined ? String(patch.visitedAt).slice(0, 10) : existing.visitedAt,
          note: patch.note !== undefined ? String(patch.note).slice(0, 1000) : existing.note,
        },
      };
    });
  }, []);

  const getVisitMeta = useCallback(
    (listEntry) => entries[String(listEntry)] || null,
    [entries]
  );

  const isVisited = useCallback(
    (listEntry) => Boolean(entries[String(listEntry)]),
    [entries]
  );

  const exportPassportJson = useCallback(() => {
    const ids = Object.keys(entries);
    const payload = {
      app: 'NHLE Heritage Underground Passport',
      version: 2,
      exportedAt: new Date().toISOString(),
      visitedCount: ids.length,
      visitedIds: ids,
      entries,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nhle-heritage-passport.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [entries]);

  const importPassportJson = useCallback(async (file) => {
    if (!file) return { ok: false, error: 'No file selected.' };
    try {
      const incoming = parsePassportJson(await file.text());
      const incomingKeys = Object.keys(incoming);
      let added = 0;
      setEntries((prev) => {
        const next = { ...prev };
        incomingKeys.forEach((key) => {
          if (!next[key]) {
            added += 1;
            next[key] = incoming[key];
          } else {
            next[key] = {
              visitedAt: next[key].visitedAt || incoming[key].visitedAt,
              note: next[key].note || incoming[key].note,
            };
          }
        });
        return next;
      });
      return { ok: true, total: incomingKeys.length, added };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Could not import Heritage Passport JSON.',
      };
    }
  }, []);

  const clearPassport = useCallback(() => {
    setEntries({});
  }, []);

  return {
    visitedIds,
    visitedCount: visitedIds.size,
    toggleVisited,
    isVisited,
    getVisitMeta,
    updateVisitMeta,
    exportPassportJson,
    importPassportJson,
    clearPassport,
  };
}
