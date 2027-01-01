import { useState, useEffect, useCallback } from 'react';

/**
 * Dark/light theme state synchronized with the root `dark` class.
 */
export function useTheme(initialTheme) {
  const [isDark, setIsDark] = useState(() => initialTheme === 'dark');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => !prev);
  }, []);

  return { isDark, setIsDark, toggleTheme };
}
