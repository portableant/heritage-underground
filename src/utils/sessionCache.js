/**
 * Lightweight in-memory + sessionStorage-backed cache for browser API responses
 * (Wikidata/Wikimedia Commons photography and Historic England statutory polygons).
 * Gracefully degrades to memory-only in Node/SSR or private browsing modes.
 */
export function createSessionCache(namespace, maxEntries = 80) {
  const memory = new Map();
  const prefix = `nhle-cache:${namespace}:`;

  function get(key) {
    if (memory.has(key)) return { hit: true, value: memory.get(key) };
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        const raw = window.sessionStorage.getItem(prefix + key);
        if (raw !== null) {
          const parsed = JSON.parse(raw);
          memory.set(key, parsed);
          return { hit: true, value: parsed };
        }
      } catch {
        // Ignore malformed or restricted storage
      }
    }
    return { hit: false, value: undefined };
  }

  function set(key, value) {
    if (memory.size >= maxEntries) {
      const oldestKey = memory.keys().next().value;
      if (oldestKey !== undefined) memory.delete(oldestKey);
    }
    memory.set(key, value);

    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        const serialized = JSON.stringify(value);
        // Avoid filling sessionStorage with huge multi-ring polygons (> 180 KB)
        if (serialized.length <= 180_000) {
          window.sessionStorage.setItem(prefix + key, serialized);
        }
      } catch {
        // Ignore storage quota errors
      }
    }
  }

  return { get, set };
}
