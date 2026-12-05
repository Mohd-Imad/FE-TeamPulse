import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { getMonthGrid, getTodayStr, toDateInputStr } from '../utils/date';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseDateStr(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function formatDisplay(dateStr) {
  const dt = parseDateStr(dateStr);
  if (!dt) return '';
  return dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * Styled date picker that matches SelectDropdown. Value is a 'YYYY-MM-DD' string.
 */
export default function DatePicker({
  value = '',
  onChange,
  placeholder = 'Pick a date',
  prefix = '',
  size = 'md',
  clearable = false,
  activeHighlight = false,
  disabled = false,
  triggerClassName = '',
  ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState(() => parseDateStr(value) || new Date());
  const [focusStr, setFocusStr] = useState(value || getTodayStr());
  const [coords, setCoords] = useState({ top: 0, left: 0, placeTop: false });

  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const gridRef = useRef(null);
  const keyNavRef = useRef(false);

  const hasValue = Boolean(value);
  const todayStr = getTodayStr();
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const cells = useMemo(() => getMonthGrid(year, month), [year, month]);
  const monthLabel = viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  function updatePosition() {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const menuWidth = 288;
    const menuHeight = 360;
    const spaceBelow = window.innerHeight - rect.bottom;
    const placeTop = spaceBelow < menuHeight && rect.top > spaceBelow;
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - menuWidth - 8));
    setCoords({ top: placeTop ? rect.top - 6 : rect.bottom + 6, left, placeTop });
  }

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const start = value || todayStr;
    setFocusStr(start);
    setViewDate(parseDateStr(start) || new Date());

    function handleOutside(e) {
      if (triggerRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
      setOpen(false);
    }
    function handleKey(e) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey, true);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    const t = setTimeout(() => gridRef.current?.focus(), 15);
    return () => {
      clearTimeout(t);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey, true);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open]);

  // Keep the visible month in step with keyboard focus.
  useEffect(() => {
    if (!open || !keyNavRef.current) return;
    keyNavRef.current = false;
    const f = parseDateStr(focusStr);
    if (f && (f.getMonth() !== month || f.getFullYear() !== year)) {
      setViewDate(new Date(f.getFullYear(), f.getMonth(), 1));
    }
  }, [focusStr]);

  function shiftMonth(delta) {
    setViewDate((d) => new Date(d.getFullYear(), d.getMonth() + delta, 1));
  }

  function select(dateStr) {
    onChange?.(dateStr);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleGridKeyDown(e) {
    const deltas = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (deltas[e.key] !== undefined) {
      e.preventDefault();
      keyNavRef.current = true;
      setFocusStr((prev) => {
        const cur = parseDateStr(prev) || new Date();
        cur.setDate(cur.getDate() + deltas[e.key]);
        return toDateInputStr(cur);
      });
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      select(focusStr);
    } else if (e.key === 'PageUp' || e.key === 'PageDown') {
      e.preventDefault();
      shiftMonth(e.key === 'PageUp' ? -1 : 1);
    }
  }

  const sizeStyles =
    size === 'sm' ? 'rounded-xl h-9 px-3 text-xs gap-2' : 'rounded-xl min-h-10 px-3 py-2 text-sm gap-2';
  const highlighted = activeHighlight && hasValue;
  const surface = highlighted
    ? 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200/80 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100/80'
    : size === 'sm'
    ? 'bg-white dark:bg-slate-800/80 border-slate-200/90 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 shadow-2xs'
    : 'bg-slate-50/70 dark:bg-slate-800/60 border-slate-200/90 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 hover:border-slate-300 dark:hover:border-slate-600';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (!open && e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={`inline-flex items-center justify-between border transition-all cursor-pointer select-none focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed ${sizeStyles} ${surface} ${
          size === 'sm' ? 'font-medium' : ''
        } ${open ? 'bg-white dark:bg-slate-900 border-indigo-500 ring-3 ring-indigo-500/15' : ''} ${triggerClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <CalendarDays
            className={`h-4 w-4 shrink-0 ${highlighted ? 'text-indigo-600 dark:text-indigo-300' : 'text-slate-600 dark:text-slate-400'}`}
          />
          {prefix && <span className="shrink-0">{prefix}:</span>}
          <span className={`truncate ${hasValue ? '' : 'text-slate-500'}`}>
            {hasValue ? formatDisplay(value) : placeholder}
          </span>
        </span>
        {clearable && hasValue && !disabled && (
          <span
            role="button"
            tabIndex={-1}
            title="Clear date"
            onClick={(e) => {
              e.stopPropagation();
              onChange?.('');
            }}
            className="rounded-md p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors shrink-0"
          >
            <X className="h-3 w-3" />
          </span>
        )}
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="dialog"
            aria-label="Choose date"
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: 288,
              transform: coords.placeTop ? 'translateY(-100%)' : undefined,
            }}
            className="z-[100] ui-popover p-4 animate-pop-in"
          >
            <div className="flex items-center justify-between mb-2 px-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="ui-icon-btn"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{monthLabel}</span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="ui-icon-btn"
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 mb-1">
              {WEEKDAYS.map((d) => (
                <span
                  key={d}
                  className="text-center text-[11px] font-bold uppercase text-slate-600 dark:text-slate-400 py-1"
                >
                  {d}
                </span>
              ))}
            </div>

            <div
              ref={gridRef}
              tabIndex={0}
              role="grid"
              onKeyDown={handleGridKeyDown}
              className="grid grid-cols-7 gap-0.5 focus:outline-none"
            >
              {cells.map((cell) => {
                const isSelected = cell.dateStr === value;
                const isToday = cell.dateStr === todayStr;
                const isFocused = cell.dateStr === focusStr;
                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    tabIndex={-1}
                    onClick={() => select(cell.dateStr)}
                    onMouseEnter={() => setFocusStr(cell.dateStr)}
                    className={`relative h-8 rounded-lg text-xs tabular-nums transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600 text-white font-semibold shadow-xs'
                        : isFocused
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                        : cell.inCurrentMonth
                        ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        : 'text-slate-400 dark:text-slate-600 hover:bg-slate-100/60'
                    } ${
                      isToday && !isSelected
                        ? 'text-indigo-600 dark:text-indigo-400 font-bold ring-1 ring-indigo-500/30'
                        : ''
                    }`}
                  >
                    {cell.dayNumber}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-200 dark:border-slate-700">
              <button type="button" onClick={() => select(todayStr)} className="ui-btn-subtle h-7 px-2 text-indigo-600 dark:text-indigo-300">
                Today
              </button>
              {clearable && hasValue && (
                <button type="button" onClick={() => select('')} className="ui-btn-subtle h-7 px-2">
                  Clear
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
