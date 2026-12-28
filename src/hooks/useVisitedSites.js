import { useState, useCallback, useEffect } from 'react';

const STORAGE_KEY = 'nhle-heritage-passport-v1';

function loadInitialVisited() {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.map(String));
    }
    if (parsed && Array.isArray(parsed.visitedIds)) {
      return new Set(parsed.visitedIds.map(String));
    }
  } catch {
    // Ignore storage read errors
  }
  return new Set();
}

/**
 * Zero-backend Heritage Passport hook persisted in browser localStorage.
 * Tracks which NHLE sites the user has visited with JSON export/import support.
 */
export function useVisitedSites() {
  const [visitedIds, setVisitedIds] = useState(loadInitialVisited);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: 1,
          updatedAt: new Date().toISOString(),
          visitedIds: Array.from(visitedIds),
        })
      );
    } catch {
      // Ignore quota/private-mode storage errors
    }
  }, [visitedIds]);

  const toggleVisited = useCallback((listEntry) => {
    const key = String(listEntry);
    setVisitedIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const isVisited = useCallback(
    (listEntry) => visitedIds.has(String(listEntry)),
    [visitedIds]
  );

  const exportPassportJson = useCallback(() => {
    const payload = {
      app: 'NHLE Heritage Underground Passport',
      exportedAt: new Date().toISOString(),
      visitedCount: visitedIds.size,
      visitedIds: Array.from(visitedIds),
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
  }, [visitedIds]);

  const clearPassport = useCallback(() => {
    setVisitedIds(new Set());
  }, []);

  return {
    visitedIds,
    visitedCount: visitedIds.size,
    toggleVisited,
    isVisited,
    exportPassportJson,
    clearPassport,
  };
}
