import { useState, useCallback, useEffect } from 'react';

/**
 * Ephemeral status toast state with automatic dismissal.
 */
export function useToast(durationMs = 3200) {
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message) => {
    setToast(message);
  }, []);

  const clearToast = useCallback(() => {
    setToast(null);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), durationMs);
    return () => clearTimeout(timer);
  }, [toast, durationMs]);

  return { toast, showToast, clearToast };
}
