import React, { useEffect, useRef, useState } from 'react';
import { Menu, Search, Plus, Moon, Sun, Settings, KeyRound, LogOut, X } from 'lucide-react';
import { ROLE_META, getInitials } from '../utils/constants';

/**
 * Modern frosted-glass top bar: brand mark, centered search + Create action, and account menu.
 */
export default function TopNav({
  currentUser,
  searchValue,
  onSearch,
  onCreate,
  darkMode,
  onToggleDarkMode,
  onOpenDbModal,
  onOpenPasswordModal,
  onLogout,
  onOpenMobileMenu,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const roleMeta = ROLE_META[currentUser?.role] || ROLE_META.video_editor;
  const isAdmin = currentUser?.role === 'admin';

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutside(e) {
      if (!menuRef.current?.contains(e.target)) setMenuOpen(false);
    }
    function handleKey(e) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-40 h-14 shrink-0 flex items-center gap-3 px-4 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80">
      <div className="flex items-center gap-2 shrink-0">
        <button onClick={onOpenMobileMenu} className="ui-icon-btn lg:hidden" aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2.5 px-1">
          <span className="h-8 w-8 rounded-xl bg-gradient-to-br from-indigo-500/15 to-violet-500/15 ring-1 ring-indigo-500/20 flex items-center justify-center shrink-0">
            <img src="/favicon.svg" alt="FE TeamPulse logo" className="h-5 w-5 object-contain" />
          </span>
          <div className="hidden sm:flex items-center gap-2">
            <span className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white">
              FE TeamPulse
            </span>
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center gap-2.5 min-w-0">
        <div className="relative w-full max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search tasks, companies, assignees..."
            aria-label="Search tasks"
            className="w-full h-9 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/90 pl-9 pr-8 text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-all focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/15"
          />
          {searchValue && (
            <button
              onClick={() => onSearch('')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 ui-icon-btn p-1"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <button onClick={onCreate} className="ui-btn-primary h-9 px-3.5 shrink-0">
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">New Task</span>
        </button>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          onClick={onToggleDarkMode}
          className="ui-icon-btn p-2"
          aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
          title={darkMode ? 'Light theme' : 'Dark theme'}
        >
          {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
        </button>
        {isAdmin && (
          <button onClick={onOpenDbModal} className="ui-icon-btn p-2" aria-label="Workspace data" title="Workspace data">
            <Settings className="h-4 w-4" />
          </button>
        )}

        <div className="relative ml-1" ref={menuRef}>
          <button
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Your profile and settings"
            aria-expanded={menuOpen}
            className={`flex items-center gap-2 rounded-full p-0.5 pr-1 sm:pr-2.5 border transition-all cursor-pointer ${
              menuOpen
                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15 ring-3 ring-indigo-500/15'
                : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <span
              className="h-7 w-7 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0"
              style={{ backgroundColor: currentUser?.avatarColor || '#6366f1' }}
            >
              {getInitials(currentUser?.name)}
            </span>
            <span className="hidden md:block text-xs font-semibold text-slate-700 dark:text-slate-200 max-w-28 truncate">
              {currentUser?.name?.split(' ')[0] || 'Account'}
            </span>
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-2 w-64 ui-popover py-2 animate-pop-in z-50">
              <div className="px-4 pb-3 pt-1.5 border-b border-slate-100 dark:border-slate-800">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  Signed in as
                </p>
                <div className="flex items-center gap-3">
                  <span
                    className="h-9 w-9 rounded-xl text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-xs"
                    style={{ backgroundColor: currentUser?.avatarColor || '#6366f1' }}
                  >
                    {getInitials(currentUser?.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{currentUser?.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {roleMeta.label}
                      {currentUser?.teamName ? ` · ${currentUser.teamName}` : ''}
                    </p>
                  </div>
                </div>
              </div>
              <div className="p-1.5 space-y-0.5">
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenPasswordModal();
                  }}
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <KeyRound className="h-4 w-4 text-slate-400" /> Change password
                </button>
                {isAdmin && (
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenDbModal();
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Settings className="h-4 w-4 text-slate-400" /> Workspace data
                  </button>
                )}
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onLogout();
                  }}
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                >
                  <LogOut className="h-4 w-4" /> Log out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
