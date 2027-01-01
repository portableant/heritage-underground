import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

const TRIGGER_VARIANTS = {
  rail: 'w-full rounded-xl border border-slate-200/90 bg-slate-50/90 px-3.5 py-2.5 text-xs font-semibold hover:border-slate-300 hover:bg-white dark:border-slate-700/90 dark:bg-slate-900/80 dark:hover:border-slate-600 dark:hover:bg-slate-900',
  panel:
    'w-full rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs font-semibold hover:border-slate-300 hover:bg-slate-50/60 dark:border-slate-700/90 dark:bg-slate-900 dark:hover:border-slate-600 dark:hover:bg-slate-800/80',
  compact:
    'rounded-lg border border-slate-200/90 bg-white px-2.5 py-2 text-xs font-bold hover:border-slate-300 hover:bg-slate-50/60 dark:border-slate-700/90 dark:bg-slate-900 dark:hover:border-slate-600 dark:hover:bg-slate-800/80',
};

/**
 * Custom non-native accessible listbox dropdown with generous spacing,
 * portal positioning (never clipped by scroll containers), grouped options,
 * optional secondary descriptions, and full keyboard navigation.
 */
export function SelectDropdown({
  id,
  ariaLabel,
  value,
  onChange,
  options = [],
  groups = [],
  placeholder = 'Select…',
  disabled = false,
  variant = 'rail',
  minMenuWidth,
  className = '',
}) {
  const generatedId = useId();
  const triggerId = id || generatedId;
  const listboxId = `${triggerId}-listbox`;

  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const optionRefs = useRef([]);

  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [menuStyle, setMenuStyle] = useState(null);

  // Build ordered flat list of selectable options for keyboard navigation & value lookup
  const { sections, flatOptions } = useMemo(() => {
    const secs = [];
    const flat = [];

    if (options.length > 0) {
      const startIndex = flat.length;
      options.forEach((opt) => flat.push(opt));
      secs.push({ label: null, startIndex, options });
    }

    groups.forEach((group) => {
      if (!group.options || group.options.length === 0) return;
      const startIndex = flat.length;
      group.options.forEach((opt) => flat.push(opt));
      secs.push({ label: group.label, startIndex, options: group.options });
    });

    return { sections: secs, flatOptions: flat };
  }, [options, groups]);

  const selectedIndex = flatOptions.findIndex((opt) => opt.value === value);
  const selectedOption = selectedIndex >= 0 ? flatOptions[selectedIndex] : null;

  const updatePosition = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const gap = 6;
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const spaceBelow = viewportH - rect.bottom - gap - 12;
    const spaceAbove = rect.top - gap - 12;
    const openUpward = spaceBelow < 210 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(140, Math.min(300, openUpward ? spaceAbove : spaceBelow));
    const width = Math.max(rect.width, minMenuWidth || 0);
    const left = Math.min(Math.max(8, rect.left), viewportW - width - 8);

    setMenuStyle({
      position: 'fixed',
      left: `${left}px`,
      width: `${width}px`,
      maxHeight: `${maxHeight}px`,
      ...(openUpward
        ? { bottom: `${viewportH - rect.top + gap}px` }
        : { top: `${rect.bottom + gap}px` }),
    });
  };

  useLayoutEffect(() => {
    if (!isOpen) return undefined;
    updatePosition();
    setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);

    const handleReposition = (e) => {
      if (e?.target === menuRef.current) return;
      updatePosition();
    };
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isOpen]);

  // Close on outside click or Escape (capture phase prevents Escape from closing drawers behind it)
  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (e) => {
      if (triggerRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen]);

  // Keep keyboard-highlighted item scrolled into view
  useEffect(() => {
    if (!isOpen || highlightedIndex < 0) return;
    optionRefs.current[highlightedIndex]?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, highlightedIndex]);

  const selectIndex = (idx) => {
    const opt = flatOptions[idx];
    if (!opt) return;
    onChange?.(opt.value);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else {
        setHighlightedIndex((i) => Math.min(flatOptions.length - 1, i + 1));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else {
        setHighlightedIndex((i) => Math.max(0, i - 1));
      }
    } else if (e.key === 'Home' && isOpen) {
      e.preventDefault();
      setHighlightedIndex(0);
    } else if (e.key === 'End' && isOpen) {
      e.preventDefault();
      setHighlightedIndex(flatOptions.length - 1);
    } else if ((e.key === 'Enter' || e.key === ' ') && isOpen) {
      e.preventDefault();
      if (highlightedIndex >= 0) selectIndex(highlightedIndex);
    } else if (e.key === 'Tab' && isOpen) {
      setIsOpen(false);
    }
  };

  const variantClasses = TRIGGER_VARIANTS[variant] || TRIGGER_VARIANTS.rail;

  return (
    <>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
        className={`focus-ring flex items-center justify-between gap-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${variantClasses} ${
          isOpen
            ? 'border-blue-500/80 ring-2 ring-blue-500/15 dark:border-sky-400/80 dark:ring-sky-400/20'
            : ''
        } ${className}`}
      >
        <span
          className={`min-w-0 truncate ${
            selectedOption
              ? 'text-tube-ink dark:text-slate-100'
              : 'font-medium text-slate-400 dark:text-slate-500'
          }`}
        >
          {selectedOption ? selectedOption.selectedLabel || selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-150 dark:text-slate-500 ${
            isOpen ? 'rotate-180 text-blue-700 dark:text-sky-400' : ''
          }`}
        />
      </button>

      {isOpen &&
        menuStyle &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-labelledby={triggerId}
            style={menuStyle}
            className="tube-scroll z-50 overflow-y-auto rounded-xl border border-slate-200/95 bg-white/98 p-1.5 shadow-chrome backdrop-blur-md dark:border-slate-700/90 dark:bg-tube-panel/98 dark:shadow-chromeDark"
          >
            {sections.map((section, secIdx) => (
              <div
                key={section.label || `section-${secIdx}`}
                role={section.label ? 'group' : undefined}
                aria-label={section.label || undefined}
                className={
                  secIdx > 0
                    ? 'mt-1.5 border-t border-slate-100 pt-1.5 dark:border-slate-800/90'
                    : undefined
                }
              >
                {section.label && (
                  <div className="px-2.5 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {section.label}
                  </div>
                )}

                <div className="space-y-0.5">
                  {section.options.map((opt, optOffset) => {
                    const flatIdx = section.startIndex + optOffset;
                    const isSelected = opt.value === value;
                    const isHighlighted = flatIdx === highlightedIndex;

                    return (
                      <button
                        key={String(opt.value)}
                        ref={(el) => {
                          optionRefs.current[flatIdx] = el;
                        }}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setHighlightedIndex(flatIdx)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => selectIndex(flatIdx)}
                        className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left transition ${
                          isSelected
                            ? 'bg-blue-50/90 text-blue-900 dark:bg-sky-950/70 dark:text-sky-200'
                            : isHighlighted
                              ? 'bg-slate-100/90 text-tube-ink dark:bg-slate-800/90 dark:text-white'
                              : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-semibold leading-snug">
                            {opt.label}
                          </span>
                          {opt.description && (
                            <span
                              className={`mt-0.5 block truncate text-[10.5px] leading-tight ${
                                isSelected
                                  ? 'text-blue-700/80 dark:text-sky-300/80'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {opt.description}
                            </span>
                          )}
                        </span>
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-blue-700 dark:text-sky-400" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}
