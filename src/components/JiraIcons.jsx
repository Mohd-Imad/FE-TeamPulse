import React from 'react';
import { ChevronsUp, ChevronUp, ChevronDown, Equal, Check } from 'lucide-react';
import { PRIORITY_META } from '../utils/constants';

const PRIORITY_ICONS = {
  urgent: ChevronsUp,
  high: ChevronUp,
  medium: Equal,
  low: ChevronDown,
};

/** Priority glyph coloured by priority tier. */
export function PriorityIcon({ priority = 'medium', className = 'h-3.5 w-3.5', withLabel = false }) {
  const meta = PRIORITY_META[priority] || PRIORITY_META.medium;
  const Icon = PRIORITY_ICONS[priority] || Equal;
  const icon = <Icon className={`${className} ${meta.iconClass} shrink-0`} strokeWidth={2.5} aria-hidden="true" />;
  if (!withLabel) {
    return (
      <span title={`${meta.label} priority`} className="inline-flex">
        {icon}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
      {icon}
      {meta.label}
    </span>
  );
}

/** Task status glyph next to work items. */
export function TaskTypeIcon({ className = 'h-4 w-4', done = false }) {
  return (
    <span
      className={`${className} inline-flex items-center justify-center rounded-md shrink-0 transition-colors ${
        done ? 'bg-emerald-500 shadow-xs shadow-emerald-500/25' : 'bg-indigo-600 shadow-xs shadow-indigo-600/25'
      }`}
      title="Task"
      aria-hidden="true"
    >
      <Check className="h-[68%] w-[68%] text-white" strokeWidth={3.25} />
    </span>
  );
}

/** Round avatar with initials. */
export function Avatar({ name = '', color = '#6366f1', size = 'h-6 w-6 text-[10px]', title }) {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length === 0
      ? '?'
      : parts.length === 1
      ? parts[0].slice(0, 2).toUpperCase()
      : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return (
    <span
      className={`${size} rounded-full text-white font-semibold inline-flex items-center justify-center shrink-0 ring-1 ring-black/5 dark:ring-white/10`}
      style={{ backgroundColor: color }}
      title={title ?? name}
    >
      {initials}
    </span>
  );
}
