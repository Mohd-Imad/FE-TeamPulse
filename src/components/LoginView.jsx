import React, { useEffect, useState } from 'react';
import { Lock, User, LogIn, ShieldCheck, Sun, Moon, ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import { ROLE_META, getInitials } from '../utils/constants';
import PasswordInput from './PasswordInput';

const SHOW_DEV_QUICK_LOGIN = import.meta.env.DEV;

export default function LoginView({ onLoginSuccess, darkMode, onToggleDarkMode }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [demoAccounts, setDemoAccounts] = useState([]);

  useEffect(() => {
    if (!SHOW_DEV_QUICK_LOGIN) return;
    api
      .getDemoAccounts()
      .then((list) => setDemoAccounts(Array.isArray(list) ? list : []))
      .catch(() => setDemoAccounts([]));
  }, []);

  async function submitLogin(idValue, pwValue) {
    setError('');
    setLoading(true);
    try {
      const data = await api.login(idValue, pwValue);
      onLoginSuccess(data);
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    submitLogin(identifier, password);
  }

  function handleQuickDemoLogin(acc) {
    setIdentifier(acc.username);
    setPassword('Team@123');
    submitLogin(acc.username, 'Team@123');
  }

  const userById = Object.fromEntries(demoAccounts.map((u) => [u.id, u]));

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/40 to-slate-100 dark:from-[#090d16] dark:via-indigo-950/20 dark:to-[#090d16] text-slate-900 dark:text-slate-100 flex flex-col justify-center p-4 sm:p-8 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-indigo-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-violet-500/10 blur-3xl" />

      <button
        onClick={onToggleDarkMode}
        className="fixed top-4 right-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-2.5 text-slate-600 dark:text-slate-300 shadow-xs hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer z-10"
        title="Toggle theme"
      >
        {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-500" />}
      </button>

      <div
        className={
          SHOW_DEV_QUICK_LOGIN
            ? 'relative z-10 max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch'
            : 'relative z-10 max-w-md w-full mx-auto'
        }
      >
        {/* Left: Brand & Sign In Card */}
        <div
          className={`${
            SHOW_DEV_QUICK_LOGIN ? 'lg:col-span-5 ' : ''
          }rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 p-6 sm:p-9 shadow-xl shadow-slate-900/[0.06] dark:shadow-black/40 flex flex-col justify-between`}
        >
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <span className="h-11 w-11 rounded-2xl bg-gradient-to-br from-indigo-500/15 to-violet-500/15 ring-1 ring-indigo-500/20 flex items-center justify-center shrink-0">
                <img
                  src="/favicon.svg"
                  alt="FE TeamPulse logo"
                  className="h-7 w-7 object-contain"
                />
              </span>
              <div>
                <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                  FE TeamPulse
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Company, POC &amp; Project Task Tracker
                </p>
              </div>
            </div>

            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                Sign in to your workspace
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Role-based hierarchy access for Admin, Manager, Team Leader &amp; Video Editor.
              </p>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/30 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {error}
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div>
                <label className="ui-label">
                  Username or Email
                </label>
                <div className="relative">
                  <User className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={SHOW_DEV_QUICK_LOGIN ? 'e.g., admin, sarah, alex, rohan' : 'Enter username or email'}
                    className="ui-input pl-10"
                  />
                </div>
              </div>

              <div>
                <label className="ui-label">
                  Password
                </label>
                <PasswordInput
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="ui-input pl-10"
                  leftIcon={<Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="ui-btn-primary w-full h-11 text-sm"
              >
                <LogIn className="h-4 w-4" />
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
            <span>Secure role-based workspace access</span>
          </div>
        </div>

        {/* Right: Hierarchy Quick-Switch Demo Panel (local dev only) */}
        {SHOW_DEV_QUICK_LOGIN && (
        <div className="lg:col-span-7 rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xl shadow-slate-900/[0.06] dark:shadow-black/40 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Team Hierarchy Quick Sign-In
              </h3>
              <span className="rounded-full bg-indigo-50 dark:bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                Default password: Team@123
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any team member below to sign in and preview their hierarchy permissions.
            </p>
          </div>

          <div className="space-y-2.5">
            {demoAccounts.map((acc) => {
              const roleMeta = ROLE_META[acc.role] || ROLE_META.video_editor;
              const manager = acc.managerId ? userById[acc.managerId] : null;
              return (
                <button
                  key={acc.id}
                  type="button"
                  disabled={loading}
                  onClick={() => handleQuickDemoLogin(acc)}
                  className="w-full text-left rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-indigo-400 dark:hover:border-indigo-600 hover:bg-indigo-50/40 dark:hover:bg-indigo-500/10 hover:-translate-y-0.5 hover:shadow-sm p-3.5 transition-all cursor-pointer group flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-9 w-9 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: acc.avatarColor || '#6366f1' }}
                    >
                      {getInitials(acc.name)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {acc.name}
                        </span>
                        <span className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${roleMeta.badge}`}>
                          {roleMeta.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        @{acc.username} • {acc.title}
                        {acc.teamName ? ` • ${acc.teamName}` : ''}
                        {manager ? ` • Reports to ${manager.name}` : ' • Top Level'}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 opacity-75 group-hover:opacity-100 shrink-0">
                    Enter <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            {['admin', 'manager', 'team_leader', 'video_editor'].map((rKey) => {
              const meta = ROLE_META[rKey];
              return (
                <div key={rKey} className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                    <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                    {meta.label}
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                    {meta.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
