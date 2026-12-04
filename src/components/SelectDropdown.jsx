import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, Search, X } from 'lucide-react';
import { getInitials } from '../utils/constants';

/**
 * Custom styled dropdown menu rendered via portal so it is never clipped
 * inside modals, tables, or overflow-hidden cards.
 */
export default function SelectDropdown({
  value = '',
  onChange,
  options = [],
  placeholder = 'Select an option',
  disabled = false,
  searchable = false,
  clearable = false,
  activeHighlight = false,
  size = 'md',
  icon: LeadingIcon = null,
  triggerClassName = '',
  align = 'left',
  ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 240, placeTop: false });

  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const searchInputRef = useRef(null);
  const listRef = useRef(null);

  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.value) === String(value ?? '')),
    [options, value]
  );

  const hasValue = value !== '' && value !== null && value !== undefined;
  const enableSearch = searchable || options.length >= 7;

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        (opt.label || '').toLowerCase().includes(q) ||
        (opt.description || '').toLowerCase().includes(q) ||
        (opt.badge || '').toLowerCase().includes(q)
    );
  }, [options, query]);

  function updatePosition() {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const baseMin = size === 'pill' ? 184 : Math.max(rect.width, 236);
    const maxAllowed = Math.max(180, window.innerWidth - 16);
    const minMenuWidth = Math.min(baseMin, maxAllowed);
    const maxMenuHeight = 310;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const placeTop = spaceBelow < maxMenuHeight && spaceAbove > spaceBelow;

    let left = align === 'right' ? rect.right - minMenuWidth : rect.left;
    left = Math.max(8, Math.min(left, window.innerWidth - minMenuWidth - 8));

    setCoords({
      top: placeTop ? rect.top - 6 : rect.bottom + 6,
      left,
      width: minMenuWidth,
      placeTop,
    });
  }

  useEffect(() => {
    if (!open) return;
    updatePosition();
    setQuery('');
    const idx = options.findIndex((o) => String(o.value) === String(value ?? ''));
    setHighlightIdx(idx >= 0 ? idx : 0);

    const focusTimer = setTimeout(() => {
      if (enableSearch) searchInputRef.current?.focus();
    }, 15);

    function handleOutside(e) {
      if (triggerRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) {
        return;
      }
      setOpen(false);
    }

    function handleKey(e) {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    function handleReposition() {
      updatePosition();
    }

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open || highlightIdx < 0 || !listRef.current) return;
    const el = listRef.current.children[highlightIdx];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [open, highlightIdx]);

  function handleSelect(opt) {
    if (opt.disabled) return;
    onChange?.(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleClear(e) {
    e.stopPropagation();
    onChange?.('');
    setOpen(false);
  }

  function handleTriggerKeyDown(e) {
    if (disabled) return;
    if (!open && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')) {
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (open && e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((i) => Math.min(filteredOptions.length - 1, i + 1));
    } else if (open && e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((i) => Math.max(0, i - 1));
    } else if (open && e.key === 'Enter' && highlightIdx >= 0 && filteredOptions[highlightIdx]) {
      e.preventDefault();
      handleSelect(filteredOptions[highlightIdx]);
    }
  }

  const sizeStyles =
    size === 'pill'
      ? 'rounded-lg px-2.5 py-1 text-[11px] font-semibold gap-1.5'
      : size === 'sm'
      ? 'rounded-xl px-3 py-2 text-xs font-medium gap-2'
      : 'rounded-xl px-3.5 py-2.5 text-sm font-medium gap-2';

  const isHighlightedFilter = activeHighlight && hasValue;

  const defaultSurface =
    size === 'pill'
      ? ''
      : isHighlightedFilter
      ? 'bg-indigo-50/70 dark:bg-indigo-500/12 border border-indigo-300/90 dark:border-indigo-700/80 text-indigo-800 dark:text-indigo-200 shadow-2xs hover:border-indigo-400 dark:hover:border-indigo-600'
      : 'bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 text-slate-800 dark:text-slate-100 shadow-2xs hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50/40 dark:hover:bg-slate-800/40';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={handleTriggerKeyDown}
        className={`inline-flex items-center justify-between transition-all cursor-pointer select-none focus:outline-none focus:ring-2 focus:ring-indigo-500/25 disabled:opacity-60 disabled:cursor-not-allowed ${sizeStyles} ${defaultSurface} ${
          open ? 'ring-2 ring-indigo-500/25 border-indigo-400 dark:border-indigo-500' : ''
        } ${triggerClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          {selectedOption?.avatar ? (
            <span
              className="h-5 w-5 rounded-md text-white text-[9px] font-bold flex items-center justify-center shrink-0 ring-1 ring-black/10 dark:ring-white/10 shadow-2xs"
              style={{ backgroundColor: selectedOption.avatar.color || '#6366f1' }}
            >
              {getInitials(selectedOption.avatar.name)}
            </span>
          ) : selectedOption?.dotColor ? (
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0 ring-2 ring-white/70 dark:ring-slate-900/70 shadow-2xs"
              style={{ backgroundColor: selectedOption.dotColor }}
            />
          ) : selectedOption?.dotClass ? (
            <span className={`h-2 w-2 rounded-full shrink-0 ${selectedOption.dotClass}`} />
          ) : LeadingIcon ? (
            <LeadingIcon
              className={`h-3.5 w-3.5 shrink-0 ${
                isHighlightedFilter ? 'text-indigo-500 dark:text-indigo-400' : 'text-slate-400'
              }`}
            />
          ) : null}

          <span className={`truncate ${!selectedOption ? 'text-slate-400 dark:text-slate-500' : ''}`}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>

          {selectedOption?.badge && (
            <span
              className={`hidden sm:inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold leading-none shrink-0 ${
                selectedOption.badgeClass ||
                'border-slate-200/80 dark:border-slate-700/80 bg-slate-100/90 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {selectedOption.badge}
            </span>
          )}
        </span>

        <span className="flex items-center gap-1 shrink-0">
          {clearable && hasValue && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              onClick={handleClear}
              className="rounded-md p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors"
              title="Clear selection"
            >
              <X className="h-3 w-3" />
            </span>
          )}
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
              open ? 'rotate-180 text-indigo-500 dark:text-indigo-400' : 'opacity-60'
            }`}
          />
        </span>
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: coords.width,
              transform: coords.placeTop ? 'translateY(-100%)' : undefined,
            }}
            className="z-[100]"
          >
            <div
              role="listbox"
              className="rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-2xl shadow-slate-900/12 dark:shadow-black/50 ring-1 ring-slate-950/[0.03] dark:ring-white/[0.04] overflow-hidden animate-pop-in"
            >
              {enableSearch && (
                <div className="p-2 border-b border-slate-100 dark:border-slate-800/90 bg-slate-50/70 dark:bg-slate-800/30">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setHighlightIdx(0);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          setHighlightIdx((i) => Math.min(filteredOptions.length - 1, i + 1));
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          setHighlightIdx((i) => Math.max(0, i - 1));
                        } else if (e.key === 'Enter' && highlightIdx >= 0 && filteredOptions[highlightIdx]) {
                          e.preventDefault();
                          handleSelect(filteredOptions[highlightIdx]);
                        }
                      }}
                      placeholder="Filter options..."
                      className="w-full rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 pl-8 pr-7 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20"
                    />
                    {query && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuery('');
                          searchInputRef.current?.focus();
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div ref={listRef} className="max-h-64 overflow-y-auto p-1.5 space-y-0.5">
                {filteredOptions.length === 0 ? (
                  <div className="px-3 py-5 text-center text-xs text-slate-400">No matching options</div>
                ) : (
                  filteredOptions.map((opt, idx) => {
                    const isSelected = String(opt.value) === String(value ?? '');
                    const isHighlighted = idx === highlightIdx;
                    return (
                      <button
                        key={`${opt.value}-${idx}`}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={opt.disabled}
                        onMouseEnter={() => setHighlightIdx(idx)}
                        onClick={() => handleSelect(opt)}
                        className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-50/90 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-200 font-semibold ring-1 ring-inset ring-indigo-500/20'
                            : isHighlighted
                            ? 'bg-slate-100/85 dark:bg-slate-800/85 text-slate-900 dark:text-white'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-slate-800/60'
                        } ${opt.disabled ? 'opacity-45 cursor-not-allowed' : ''}`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          {opt.avatar ? (
                            <span
                              className="h-6 w-6 rounded-lg text-white text-[10px] font-bold flex items-center justify-center shrink-0 ring-1 ring-black/10 dark:ring-white/10 shadow-2xs"
                              style={{ backgroundColor: opt.avatar.color || '#6366f1' }}
                            >
                              {getInitials(opt.avatar.name)}
                            </span>
                          ) : opt.dotColor ? (
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0 ring-2 ring-white dark:ring-slate-900 shadow-2xs"
                              style={{ backgroundColor: opt.dotColor }}
                            />
                          ) : opt.dotClass ? (
                            <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${opt.dotClass}`} />
                          ) : null}

                          <span className="min-w-0">
                            <span className="block truncate leading-snug">{opt.label}</span>
                            {opt.description && (
                              <span className="block text-[10px] font-normal text-slate-400 dark:text-slate-500 truncate mt-0.5">
                                {opt.description}
                              </span>
                            )}
                          </span>
                        </span>

                        <span className="flex items-center gap-1.5 shrink-0">
                          {opt.badge && (
                            <span
                              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold leading-none ${
                                opt.badgeClass ||
                                'border-slate-200/70 dark:border-slate-700/70 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {opt.badge}
                            </span>
                          )}
                          {isSelected && (
                            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 text-white shadow-2xs">
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
