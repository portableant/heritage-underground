import { useEffect } from 'react';

/**
 * Global keyboard shortcuts for the Heritage Underground map:
 * - / or Cmd/Ctrl+K: focus station search
 * - +/-: zoom in / out
 * - 0 or R: fit network to screen
 * - F: toggle filter rail
 * - Esc: clear selection & highlights
 */
export function useKeyboardShortcuts({
  onOpenSearch,
  onZoomIn,
  onZoomOut,
  onFitToNetwork,
  onToggleFilter,
  onEscape,
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      const target = e.target;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenSearch?.();
        return;
      }

      if (e.key === 'Escape') {
        if (isTyping) target.blur();
        onEscape?.();
        return;
      }

      if (isTyping) return;

      if (e.key === '/') {
        e.preventDefault();
        onOpenSearch?.();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        onZoomIn?.();
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        onZoomOut?.();
      } else if (e.key === '0' || e.key.toLowerCase() === 'r') {
        e.preventDefault();
        onFitToNetwork?.();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        onToggleFilter?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onOpenSearch, onZoomIn, onZoomOut, onFitToNetwork, onToggleFilter, onEscape]);
}
