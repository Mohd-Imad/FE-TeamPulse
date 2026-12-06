import React from 'react';
import {
  LayoutDashboard,
  CheckSquare,
  CalendarDays,
  CalendarCheck2,
  Building2,
  History,
  Users,
  Database,
  X,
} from 'lucide-react';
import { isDueToday, isOverdue } from '../utils/date';
import BrandLogo from './BrandLogo';

const NAV_SECTIONS = [
  {
    title: 'Planning',
    items: [
      { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
      { id: 'tasks', label: 'Tasks', icon: CheckSquare },
      { id: 'calendar', label: 'Calendar', icon: CalendarDays },
      { id: 'attendance', label: 'Attendance', icon: CalendarCheck2 },
      { id: 'history', label: 'Activity', icon: History },
    ],
  },
  {
    title: 'Workspace',
    items: [
      { id: 'team', label: 'Team & Hierarchy', icon: Users },
      { id: 'entities', label: 'Companies & Projects', icon: Building2 },
    ],
  },
];

function NavItem({ active, onClick, children, trailing }) {
  return (
    <button
      onClick={onClick}
      className={`group relative w-full flex items-center justify-between gap-2 h-9 rounded-xl px-2.5 text-[13px] transition-all cursor-pointer ${
        active
          ? 'theme-hero-gradient text-white font-semibold shadow-sm'
          : 'text-[var(--muted)] font-medium hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
      }`}
    >
      <span className="flex items-center gap-2.5 min-w-0">{children}</span>
      {trailing}
    </button>
  );
}

export default function Sidebar({
  currentUser,
  activeView,
  onSelectView,
  tasks,
  companies,
  categories,
  selectedCompanyFilter,
  onQuickCompanyFilter,
  onNavigateTasks,
  onOpenDbModal,
  mobileOpen,
  onCloseMobile,
}) {
  const dueTodayCount = tasks.filter((t) => t.status !== 'done' && isDueToday(t)).length;
  const overdueCount = tasks.filter((t) => isOverdue(t)).length;

  const content = (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#edf1fd]/95 via-white/95 to-[#f9eaf0]/95 dark:bg-none dark:bg-[#232a3f]/95 border-r border-[var(--line)] w-64 select-none">
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {/* Mobile header */}
        <div className="flex items-center justify-between gap-2 px-1.5 lg:hidden">
          <BrandLogo size="sm" />
          {mobileOpen && (
            <button onClick={onCloseMobile} className="ui-icon-btn" aria-label="Close sidebar">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {NAV_SECTIONS.map((section, idx) => (
          <React.Fragment key={section.title}>
            {idx === 0 && (
              <div className="ui-panel p-3 space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                  Today&apos;s Pulse
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateTasks?.({ tab: 'today' });
                      onCloseMobile?.();
                    }}
                    className="text-left ui-raised p-2.5 cursor-pointer"
                  >
                    <div className="font-display text-lg font-extrabold text-[var(--ink)] leading-tight tabular-nums">
                      {dueTodayCount}
                    </div>
                    <div className="text-[11px] text-[var(--muted)] mt-0.5">Due Today</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateTasks?.({ tab: 'overdue' });
                      onCloseMobile?.();
                    }}
                    className="text-left ui-raised p-2.5 cursor-pointer"
                  >
                    <div
                      className={`font-display text-lg font-extrabold leading-tight tabular-nums ${
                        overdueCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {overdueCount}
                    </div>
                    <div className="text-[11px] text-[var(--muted)] mt-0.5">Overdue</div>
                  </button>
                </div>
              </div>
            )}
          <nav className="space-y-1">
            <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {section.title}
            </p>
            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <NavItem
                  key={item.id}
                  active={isActive}
                  onClick={() => {
                    onSelectView(item.id);
                    onCloseMobile?.();
                  }}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </NavItem>
              );
            })}
          </nav>
          </React.Fragment>
        ))}

        {/* Companies */}
        <div className="space-y-1">
          <div className="flex items-center justify-between px-2.5 pb-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              Companies
            </p>
            {selectedCompanyFilter && (
              <button
                onClick={() => onQuickCompanyFilter('')}
                className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          {companies.length === 0 ? (
            <p className="px-2.5 py-1 text-xs text-[var(--muted)]">No companies yet</p>
          ) : (
            companies.map((comp) => {
              const count = tasks.filter((t) => t.companyId === comp.id && t.status !== 'done').length;
              const isCompActive = selectedCompanyFilter === comp.id && activeView === 'tasks';
              return (
                <NavItem
                  key={comp.id}
                  active={isCompActive}
                  onClick={() => {
                    onQuickCompanyFilter(comp.id);
                    onCloseMobile?.();
                  }}
                  trailing={
                    <span
                      className={`text-[11px] font-semibold tabular-nums ${
                        isCompActive ? 'text-white/90' : 'text-[var(--muted)]'
                      }`}
                    >
                      {count}
                    </span>
                  }
                >
                  <span
                    className="h-5 w-5 rounded-md shrink-0 flex items-center justify-center text-[10px] font-bold text-white shadow-2xs"
                    style={{ backgroundColor: comp.color }}
                  >
                    {comp.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="truncate">{comp.name}</span>
                </NavItem>
              );
            })
          )}
        </div>

        {/* Categories */}
        <div className="space-y-1.5">
          <p className="px-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
            Categories
          </p>
          <div className="flex flex-wrap gap-1.5 px-2">
            {categories.map((cat) => (
              <span
                key={cat.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink)]"
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: cat.color }} />
                {cat.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-[var(--line)]">
        {currentUser?.role === 'admin' ? (
          <button
            onClick={() => {
              onOpenDbModal();
              onCloseMobile?.();
            }}
            className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/15 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <Database className="h-3.5 w-3.5" />
              <span>Workspace Live</span>
            </span>
            <span className="text-[10px] uppercase tracking-wider">Manage</span>
          </button>
        ) : (
          <div className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <Database className="h-3.5 w-3.5" />
            <span>Workspace Synced</span>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 sticky top-14 h-[calc(100vh-3.5rem)]">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={onCloseMobile} />
          <div className="relative z-10 h-full animate-fade-up">{content}</div>
        </div>
      )}
    </>
  );
}
