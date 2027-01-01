import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';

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
 * optional built-in search filtering, secondary descriptions, and full keyboard navigation.
 */
export function SelectDropdown({
  id,
  ariaLabel,
  value,
  onChange,
  options = [],
  groups = [],
  placeholder = 'Select…',
  searchable = false,
  searchPlaceholder = 'Filter options…',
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
  const searchRef = useRef(null);
  const optionRefs = useRef([]);

  const [isOpen, setIsOpen] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [menuStyle, setMenuStyle] = useState(null);

  const allFlatOptions = useMemo(() => {
    const flat = [...options];
    groups.forEach((g) => {
      if (g.options) flat.push(...g.options);
    });
    return flat;
  }, [options, groups]);

  const selectedOption = allFlatOptions.find((opt) => opt.value === value) || null;

  const { sections, flatOptions } = useMemo(() => {
    const q = searchable ? filterText.trim().toLowerCase() : '';
    const matches = (opt) =>
      !q ||
      opt.label.toLowerCase().includes(q) ||
      (opt.description && opt.description.toLowerCase().includes(q));

    const secs = [];
    const flat = [];

    const filteredRoot = options.filter(matches);
    if (filteredRoot.length > 0) {
      const startIndex = flat.length;
      filteredRoot.forEach((opt) => flat.push(opt));
      secs.push({ label: null, startIndex, options: filteredRoot });
    }

    groups.forEach((group) => {
      const filteredGroup = (group.options || []).filter(matches);
      if (filteredGroup.length === 0) return;
      const startIndex = flat.length;
      filteredGroup.forEach((opt) => flat.push(opt));
      secs.push({ label: group.label, startIndex, options: filteredGroup });
    });

    return { sections: secs, flatOptions: flat };
  }, [options, groups, searchable, filterText]);

  const selectedIndex = flatOptions.findIndex((opt) => opt.value === value);

  const updatePosition = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const gap = 6;
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const spaceBelow = viewportH - rect.bottom - gap - 12;
    const spaceAbove = rect.top - gap - 12;
    const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(160, Math.min(320, openUpward ? spaceAbove : spaceBelow));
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
    if (!isOpen) {
      setFilterText('');
      return undefined;
    }
    updatePosition();
    setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);

    if (searchable) {
      requestAnimationFrame(() => searchRef.current?.focus());
    }

    const handleReposition = (e) => {
      if (e?.target && menuRef.current?.contains(e.target)) return;
      updatePosition();
    };
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && searchable) {
      setHighlightedIndex(flatOptions.length > 0 ? 0 : -1);
    }
  }, [filterText, isOpen, searchable, flatOptions.length]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (e) => {
      if (triggerRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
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

  const handleNavigationKey = (e, allowSpaceSelect = true) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) setIsOpen(true);
      else setHighlightedIndex((i) => Math.min(flatOptions.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) setIsOpen(true);
      else setHighlightedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Home' && isOpen && !searchable) {
      e.preventDefault();
      setHighlightedIndex(0);
    } else if (e.key === 'End' && isOpen && !searchable) {
      e.preventDefault();
      setHighlightedIndex(flatOptions.length - 1);
    } else if (isOpen && (e.key === 'Enter' || (allowSpaceSelect && e.key === ' '))) {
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
        onKeyDown={(e) => !disabled && handleNavigationKey(e, true)}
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
            style={menuStyle}
            className="z-50 flex flex-col overflow-hidden rounded-xl border border-slate-200/95 bg-white/98 shadow-chrome backdrop-blur-md dark:border-slate-700/90 dark:bg-tube-panel/98 dark:shadow-chromeDark"
          >
            {searchable && (
              <div className="border-b border-slate-100 p-2 dark:border-slate-800">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    ref={searchRef}
                    type="text"
                    value={filterText}
                    onChange={(e) => setFilterText(e.target.value)}
                    onKeyDown={(e) => handleNavigationKey(e, false)}
                    placeholder={searchPlaceholder}
                    aria-label={searchPlaceholder}
                    className="focus-ring w-full rounded-lg border border-slate-200 bg-slate-50/90 py-1.5 pl-8 pr-7 text-xs text-tube-ink placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  {filterText && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilterText('');
                        searchRef.current?.focus();
                      }}
                      aria-label="Clear filter"
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            )}

            <div
              id={listboxId}
              role="listbox"
              aria-labelledby={triggerId}
              className="tube-scroll flex-1 overflow-y-auto p-1.5"
            >
              {flatOptions.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-slate-400 dark:text-slate-500">
                  No matching options
                </p>
              ) : (
                sections.map((section, secIdx) => (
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
                ))
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
