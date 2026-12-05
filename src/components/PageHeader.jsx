import React from 'react';
import { ChevronRight } from 'lucide-react';

/**
 * Modern page header: subtle breadcrumb trail, display title, actions, and segmented tabs.
 */
export function Breadcrumb({ crumbs = [] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
      {['FE TeamPulse', ...crumbs].map((c, i, arr) => (
        <React.Fragment key={`${c}-${i}`}>
          {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400/80" />}
          <span className={i === arr.length - 1 ? 'text-slate-700 dark:text-slate-200' : ''}>{c}</span>
        </React.Fragment>
      ))}
    </nav>
  );
}

export default function PageHeader({ crumbs = [], title, description, actions, tabs }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <Breadcrumb crumbs={crumbs} />
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
            {title}
          </h1>
          {description && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>
      {tabs && (
        <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/70 p-1 border border-slate-200/60 dark:border-slate-700/60">
          {tabs}
        </div>
      )}
    </div>
  );
}
