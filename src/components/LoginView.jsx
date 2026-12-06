import React, { useEffect, useState } from 'react';
import {
  Lock,
  User,
  LogIn,
  ShieldCheck,
  Sun,
  Moon,
  ArrowRight,
  Layers,
  Clock,
  Building2,
} from 'lucide-react';
import { api } from '../api/client';
import { ROLE_META, getInitials } from '../utils/constants';
import PasswordInput from './PasswordInput';

const SHOW_DEV_QUICK_LOGIN = import.meta.env.DEV;

const HERO_FEATURES = [
  {
    icon: Layers,
    title: 'Role-Based Hierarchy',
    desc: 'Scoped workspace access across Admin, Manager, Team Leader, and Video Editor roles.',
  },
  {
    icon: Building2,
    title: 'Company & POC Tracking',
    desc: 'Organize deliverables by company, point of contact, priority, and due date.',
  },
  {
    icon: Clock,
    title: 'Live Shift & Attendance',
    desc: 'Real-time Punch In/Out clock paired with P, WFH, HD, CL, SL, and OT logs.',
  },
];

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
    <div className="min-h-screen grid lg:grid-cols-2 bg-[var(--bg)] text-[var(--ink)]">
      {/* Left Hero Panel (Landing Showcase) */}
      <aside className="hidden lg:flex flex-col justify-between relative overflow-hidden theme-hero-gradient text-white p-12 xl:p-14">
        <div className="pointer-events-none absolute top-0 left-0 w-72 h-72 theme-stripe-pattern opacity-70 [mask-image:radial-gradient(circle_at_top_left,black_20%,transparent_72%)]" />
        <div className="pointer-events-none absolute -top-28 -right-28 h-80 w-80 rounded-full bg-[#3a47ad]/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -right-16 h-80 w-80 rounded-full bg-[#8f1c2e]/35 blur-3xl" />

        {/* Brand Header */}
        <div className="relative z-10 flex items-center gap-3.5">
          <img
            src="/favicon.svg"
            alt="FE TeamPulse logo"
            className="h-11 w-11 rounded-xl shrink-0 shadow-md object-contain"
          />
          <div>
            <span className="font-display text-lg font-extrabold tracking-tight text-white block leading-tight">
              FE TeamPulse
            </span>
            <span className="text-[11px] font-medium text-white/70">
              Team Operations &amp; Shift Hub
            </span>
          </div>
        </div>

        {/* Core Hero Copy & Feature Highlights */}
        <div className="relative z-10 max-w-lg space-y-8 my-auto py-8">
          <div className="space-y-4">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#f7a8ab]">
              Team Operations Portal
            </p>
            <h1 className="font-display text-4xl xl:text-[2.75rem] font-extrabold tracking-tight leading-[1.08] text-white">
              Every task, team and shift{' '}
              <span className="text-[#ffdb2e]">in one place.</span>
            </h1>
            <p className="text-sm text-white/75 leading-relaxed">
              Coordinate production schedules across teams, manage company &amp; POC tasks, and track daily shift attendance with precision.
            </p>
          </div>

          <div className="space-y-3">
            {HERO_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="flex items-start gap-3.5 rounded-2xl bg-white/[0.06] border border-white/10 px-4 py-3.5 backdrop-blur-xs"
                >
                  <span className="h-9 w-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-[#ffdb2e] shrink-0 mt-0.5">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-bold text-white leading-snug">
                      {feat.title}
                    </h3>
                    <p className="text-xs text-white/70 mt-0.5 leading-relaxed">
                      {feat.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="relative z-10 flex items-center justify-between text-xs text-white/60">
          <span>FE TeamPulse Workspace</span>
          <span>Role-Based Access &amp; Live Sync</span>
        </div>

        {/* Bottom Accent Strip */}
        <div className="absolute inset-x-0 bottom-0 h-1.5 bg-gradient-to-r from-[#1a266e] via-[#8b1b2d] to-[#1a266e]" />
      </aside>

      {/* Right Sign-In Panel */}
      <main className="flex flex-col justify-center bg-[var(--surface)] text-[var(--ink)] px-4 py-12 sm:px-8 lg:px-12 relative">
        <button
          type="button"
          onClick={onToggleDarkMode}
          className="fixed top-4 right-4 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-2.5 text-[var(--muted)] hover:text-[var(--ink)] shadow-xs transition-colors cursor-pointer z-20"
          title="Toggle theme"
          aria-label="Toggle theme"
        >
          {darkMode ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-[#2a3693]" />
          )}
        </button>

        <div className="w-full max-w-md mx-auto animate-fade-up space-y-6">
          {/* Mobile Brand Mark */}
          <div className="flex lg:hidden items-center gap-3 pb-2 border-b border-[var(--line)]">
            <img
              src="/favicon.svg"
              alt="FE TeamPulse logo"
              className="h-10 w-10 rounded-xl shrink-0 shadow-xs object-contain"
            />
            <div>
              <span className="font-display text-base font-extrabold tracking-tight text-[var(--ink)] block leading-tight">
                FE TeamPulse
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#d7191f] dark:text-[#f7a8ab]">
                Team Operations Portal
              </span>
            </div>
          </div>

          {/* Sign-In Header */}
          <div className="space-y-1.5">
            <p className="hidden lg:block text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#8b1b2d] dark:text-[#f7a8ab]">
              Workspace Sign In
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ink)]">
              Welcome back
            </h2>
            <p className="text-xs sm:text-sm text-[var(--muted)]">
              Sign in with your FE TeamPulse credentials to access your team&apos;s tasks and attendance.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div>
              <label className="ui-label">Username or Email</label>
              <div className="relative">
                <User className="h-4 w-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
              <label className="ui-label">Password</label>
              <PasswordInput
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="ui-input pl-10"
                leftIcon={
                  <Lock className="h-4 w-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                }
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="ui-btn-primary w-full h-11 text-sm font-bold"
            >
              <LogIn className="h-4 w-4" />
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="pt-4 border-t border-[var(--line)] flex items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
              Secure role-based workspace access
            </span>
            <span className="hidden sm:inline font-semibold text-[var(--ink)]/70">FE TeamPulse</span>
          </div>

          {/* Local Dev Only: Quick Demo Sign-In */}
          {SHOW_DEV_QUICK_LOGIN && demoAccounts.length > 0 && (
            <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-2)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-xs font-extrabold uppercase tracking-[0.14em] text-[var(--ink)]">
                  Dev Quick Sign-In
                </h3>
                <span className="rounded-full bg-[#2a3693]/10 dark:bg-[#5865c4]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#2a3693] dark:text-[#b3b9dc]">
                  Password: Team@123
                </span>
              </div>

              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
                {demoAccounts.map((acc) => {
                  const roleMeta = ROLE_META[acc.role] || ROLE_META.video_editor;
                  const manager = acc.managerId ? userById[acc.managerId] : null;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickDemoLogin(acc)}
                      className="w-full text-left rounded-xl border border-[var(--line)] bg-[var(--surface)] hover:border-[#3a47ad] p-2.5 transition-all cursor-pointer group flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="h-8 w-8 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0"
                          style={{ backgroundColor: acc.avatarColor || '#2a3693' }}
                        >
                          {getInitials(acc.name)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-[var(--ink)] truncate">
                              {acc.name}
                            </span>
                            <span className={`rounded-md border px-1.5 py-0.2 text-[9px] font-semibold ${roleMeta.badge}`}>
                              {roleMeta.label}
                            </span>
                          </div>
                          <p className="text-[10px] text-[var(--muted)] truncate">
                            @{acc.username}
                            {acc.teamName ? ` • ${acc.teamName}` : ''}
                            {manager ? ` • ${manager.name}` : ' • Top Level'}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-[#3a47ad] dark:text-[#b3b9dc] opacity-60 group-hover:opacity-100 shrink-0 transition-opacity" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
