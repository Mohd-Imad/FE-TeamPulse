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
    <header className="sticky top-0 z-40 h-14 shrink-0 flex items-center gap-3 px-4 bg-gradient-to-r from-[#eef1fc]/95 via-white/95 to-[#faebf0]/95 dark:bg-none dark:bg-[#232a3f]/95 backdrop-blur-md border-b border-[var(--line)] relative">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] theme-hero-gradient" />
      <div className="flex items-center gap-2 shrink-0">
        <button onClick={onOpenMobileMenu} className="ui-icon-btn lg:hidden" aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2.5 px-1">
          <img
            src="/favicon.svg"
            alt="FE TeamPulse logo"
            className="h-8 w-8 rounded-xl shrink-0 shadow-xs object-contain"
          />
          <div className="hidden sm:flex items-center gap-2">
            <span className="font-display text-sm font-extrabold tracking-tight text-[var(--ink)]">
              FE TeamPulse
            </span>
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center gap-2.5 min-w-0">
        <div className="relative w-full max-w-md">
          <Search className="h-4 w-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search tasks, companies, assignees..."
            aria-label="Search tasks"
            className="w-full h-9 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] pl-9 pr-8 text-xs font-medium text-[var(--ink)] placeholder:text-[var(--muted)] transition-all focus:outline-none focus:bg-[var(--surface)] focus:border-[#3a47ad] focus:ring-3 focus:ring-[#2a3693]/15"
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
                ? 'border-[#3a47ad] bg-[#2a3693]/10 dark:bg-[#5865c4]/20 ring-3 ring-[#2a3693]/15'
                : 'border-[var(--line)] bg-[var(--surface-2)] hover:border-[#3a47ad]/60'
            }`}
          >
            <span
              className="h-7 w-7 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0"
              style={{ backgroundColor: currentUser?.avatarColor || '#2a3693' }}
            >
              {getInitials(currentUser?.name)}
            </span>
            <span className="hidden md:block text-xs font-semibold text-[var(--ink)] max-w-28 truncate">
              {currentUser?.name?.split(' ')[0] || 'Account'}
            </span>
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-2 w-64 ui-popover py-2 animate-pop-in z-50">
              <div className="px-4 pb-3 pt-1.5 border-b border-[var(--line)]">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)] mb-2">
                  Signed in as
                </p>
                <div className="flex items-center gap-3">
                  <span
                    className="h-9 w-9 rounded-xl text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-xs"
                    style={{ backgroundColor: currentUser?.avatarColor || '#2a3693' }}
                  >
                    {getInitials(currentUser?.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[var(--ink)] truncate">{currentUser?.name}</p>
                    <p className="text-xs text-[var(--muted)] truncate">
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
                  className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                >
                  <KeyRound className="h-4 w-4 text-[var(--muted)]" /> Change password
                </button>
                {isAdmin && (
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenDbModal();
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                  >
                    <Settings className="h-4 w-4 text-[var(--muted)]" /> Workspace data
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
