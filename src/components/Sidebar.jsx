import React from 'react';
import {
  LayoutDashboard,
  CheckSquare,
  CalendarDays,
  Building2,
  History,
  Users,
  Database,
  Sun,
  Moon,
  Plus,
  X,
  LogOut,
  KeyRound,
} from 'lucide-react';
import { isDueToday, isOverdue } from '../utils/date';
import { ROLE_META, getInitials } from '../utils/constants';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'calendar', label: 'Schedule', icon: CalendarDays },
  { id: 'history', label: 'Task History', icon: History },
  { id: 'team', label: 'Team & Hierarchy', icon: Users },
  { id: 'entities', label: 'Companies & Projects', icon: Building2 },
];

export default function Sidebar({
  currentUser,
  users = [],
  activeView,
  onSelectView,
  tasks,
  companies,
  categories,
  selectedCompanyFilter,
  onQuickCompanyFilter,
  darkMode,
  onToggleDarkMode,
  onOpenNewTask,
  onOpenDbModal,
  onOpenPasswordModal,
  onLogout,
  mobileOpen,
  onCloseMobile,
}) {
  const openTasks = tasks.filter((t) => t.status !== 'done').length;
  const dueTodayCount = tasks.filter((t) => t.status !== 'done' && isDueToday(t)).length;
  const overdueCount = tasks.filter((t) => isOverdue(t)).length;

  const roleMeta = ROLE_META[currentUser?.role] || ROLE_META.video_editor;
  const manager = currentUser?.managerId ? users.find((u) => u.id === currentUser.managerId) : null;

  const content = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 w-64 select-none">
      <div className="p-4 space-y-5 overflow-y-auto">
        {/* Brand */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/favicon.svg"
              alt="FE TeamPulse logo"
              className="h-9 w-9 rounded-xl object-contain shrink-0"
            />
            <div className="min-w-0">
              <span className="font-display text-[15px] font-bold text-slate-900 dark:text-white block leading-tight">
                FE TeamPulse
              </span>
              <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 block mt-0.5">
                Team Task Tracker
              </span>
            </div>
          </div>
          {mobileOpen && (
            <button
              onClick={onCloseMobile}
              className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close sidebar"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Pulse summary */}
        <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 p-3 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Today&apos;s Pulse
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-slate-200/70 dark:border-slate-800">
              <div className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
                {dueTodayCount}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Due Today</div>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-slate-200/70 dark:border-slate-800">
              <div
                className={`text-lg font-bold leading-tight ${overdueCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                  }`}
              >
                {overdueCount}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Overdue</div>
            </div>
          </div>
        </div>

        {/* Primary CTA */}
        <button
          onClick={() => {
            onOpenNewTask();
            onCloseMobile?.();
          }}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] text-white font-medium text-sm py-2.5 px-4 shadow-sm shadow-indigo-600/25 transition-all cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Task
        </button>

        {/* Navigation */}
        <nav className="space-y-1">
          <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Workspace
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectView(item.id);
                  onCloseMobile?.();
                }}
                className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-all cursor-pointer ${isActive
                  ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'tasks' && openTasks > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${isActive
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                  >
                    {openTasks}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Companies Quick Filter */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Companies ({companies.length})
            </p>
            {selectedCompanyFilter && (
              <button
                onClick={() => onQuickCompanyFilter('')}
                className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
          <div className="space-y-0.5">
            {companies.map((comp) => {
              const count = tasks.filter((t) => t.companyId === comp.id && t.status !== 'done').length;
              const active = selectedCompanyFilter === comp.id && activeView === 'tasks';
              return (
                <button
                  key={comp.id}
                  onClick={() => {
                    onQuickCompanyFilter(comp.id);
                    onCloseMobile?.();
                  }}
                  className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${active
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60'
                    }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: comp.color }}
                    />
                    <span className="truncate">{comp.name}</span>
                  </span>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Categories overview (Company & POC) */}
        <div className="space-y-1.5">
          <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Categories ({categories.length})
          </p>
          <div className="flex flex-wrap gap-1.5 px-2">
            {categories.map((cat) => (
              <span
                key={cat.id}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300"
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: cat.color }} />
                {cat.name}
              </span>
            ))}
          </div>
        </div>
        {/* Logged-in User Card */}
        {currentUser && (
          <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 p-3 space-y-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="h-9 w-9 rounded-xl text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-xs"
                style={{ backgroundColor: currentUser.avatarColor || '#6366f1' }}
              >
                {getInitials(currentUser.name)}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-[13px] font-semibold text-slate-900 dark:text-white truncate leading-tight">
                  {currentUser.name}
                </p>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold leading-none ${roleMeta.badge}`}>
                    {roleMeta.label}
                  </span>
                  {currentUser.teamName && (
                    <span className="inline-flex items-center rounded-md bg-slate-200/70 dark:bg-slate-700/70 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 dark:text-slate-200 leading-none truncate max-w-28">
                      {currentUser.teamName}
                    </span>
                  )}
                </div>
              </div>
            </div>
            {manager && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Reports to <span className="font-medium text-slate-700 dark:text-slate-300">{manager.name}</span>
              </p>
            )}
            <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/60">
              <button
                onClick={() => {
                  onOpenPasswordModal();
                  onCloseMobile?.();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 py-1.5 px-2.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <KeyRound className="h-3 w-3 shrink-0" /> Password
              </button>
              <button
                onClick={onLogout}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 py-1.5 px-2.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
              >
                <LogOut className="h-3 w-3 shrink-0" /> Sign Out
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Footer: Workspace Status & Theme */}
      <div className="p-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
        {currentUser?.role === 'admin' ? (
          <button
            onClick={() => {
              onOpenDbModal();
              onCloseMobile?.();
            }}
            className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/15 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <Database className="h-3.5 w-3.5" />
              <span>Workspace Connected</span>
            </span>
            <span className="text-[10px] uppercase tracking-wider font-semibold">Manage</span>
          </button>
        ) : (
          <div className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
            <span className="flex items-center gap-2">
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              <Database className="h-3.5 w-3.5" />
              <span>Workspace Synced</span>
            </span>
            <span className="text-[10px] uppercase tracking-wider font-semibold">Live</span>
          </div>
        )}

        <button
          onClick={onToggleDarkMode}
          className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-500" />}
            <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
          </span>
          <span className="text-[11px] text-slate-400">{darkMode ? 'Dark' : 'Light'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
