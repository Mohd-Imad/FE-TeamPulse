import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarX2,
  LogOut,
  CheckCircle2,
  Clock3,
  HeartPulse,
  Briefcase,
  ArrowRight,
} from 'lucide-react';
import { api } from '../api/client';
import { ATTENDANCE_META } from '../utils/constants';
import { getTodayStr } from '../utils/date';

const LEAVE_CHOICES = [
  {
    code: 'CL',
    title: 'Casual Leave (CL)',
    description: 'Planned or personal time off.',
    icon: Briefcase,
  },
  {
    code: 'SL',
    title: 'Sick Leave (SL)',
    description: 'Medical or health-related leave.',
    icon: HeartPulse,
  },
  {
    code: 'MISSED',
    title: 'Missed Punch (MISSED)',
    description: 'Worked that day, but forgot to punch in or out.',
    icon: Clock3,
    spanFull: true,
  },
];

function formatDateHeading(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatTime(iso) {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

export default function MissedAttendanceModal({ pending, onResolved, onLogout }) {
  const [selectedCode, setSelectedCode] = useState('CL');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setSelectedCode('CL');
    setNotes('');
    setError('');
  }, [pending?.date]);

  if (!pending) return null;

  const isMissingOut = pending.reason === 'missing_punch_out';
  const punchInLabel = formatTime(pending.punchIn);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const result = await api.resolveMissedAttendance({
        date: pending.date,
        code: selectedCode,
        notes,
        today: getTodayStr(),
      });
      onResolved?.(result);
    } catch (err) {
      setError(err.message || 'Unable to save attendance selection.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-[#0b0f2b]/75 backdrop-blur-md" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="missed-attendance-title"
        className="relative z-10 w-full max-w-lg rounded-3xl bg-[var(--surface)] border border-[#d9ddf5] dark:border-[#3a4174] shadow-2xl shadow-[#121944]/40 overflow-hidden animate-fade-up"
      >
        {/* Bold Navy Hero Header */}
        <div className="relative bg-[#18215e] text-white px-6 py-5 tread overflow-hidden">
          <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-[#3a47ad]/40 blur-2xl" />
          <div className="relative z-10 flex items-start gap-3.5">
            <div className="rounded-2xl bg-[#ffdb2e]/15 border border-[#ffdb2e]/35 p-2.5 text-[#ffdb2e] shrink-0 mt-0.5 shadow-sm">
              {isMissingOut ? <AlertTriangle className="h-5 w-5" /> : <CalendarX2 className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#f7a8ab]">
                Attendance Action Required
              </p>
              <h2
                id="missed-attendance-title"
                className="font-display text-lg font-extrabold tracking-tight text-white mt-0.5"
              >
                {isMissingOut ? 'Missing Punch Out' : 'Missing Attendance'}
              </h2>
              <p className="text-xs text-white/80 mt-1 leading-relaxed">
                {isMissingOut
                  ? `You punched in at ${punchInLabel || 'earlier'} on ${formatDateHeading(pending.date)} without punching out.`
                  : `No punch in or attendance was recorded for ${formatDateHeading(pending.date)}.`}
              </p>
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-[#2a3693] via-[#d7191f] to-[#2a3693]" />
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-5">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
              <span>Choose</span>
              <strong className="text-[var(--ink)]">CL</strong>
              <span>,</span>
              <strong className="text-[var(--ink)]">SL</strong>
              <span>, or</span>
              <strong className="text-[var(--ink)]">MISSED</strong>
              <span>for</span>
              <span className="inline-flex items-center rounded-md bg-[#18215e]/10 dark:bg-[#5865c4]/25 border border-[#2a3693]/20 dark:border-[#5865c4]/40 px-2 py-0.5 text-[11px] font-extrabold text-[#1e2a78] dark:text-[#f1f2fb] tabular-nums">
                {pending.date}
              </span>
              <span>to continue:</span>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 px-3.5 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {LEAVE_CHOICES.map((choice) => {
                const meta = ATTENDANCE_META[choice.code];
                const Icon = choice.icon;
                const active = selectedCode === choice.code;
                return (
                  <button
                    key={choice.code}
                    type="button"
                    onClick={() => setSelectedCode(choice.code)}
                    className={`relative rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                      choice.spanFull ? 'sm:col-span-2' : ''
                    } ${
                      active
                        ? 'bg-[#18215e] text-white border-[#18215e] shadow-lg shadow-[#18215e]/25 ring-2 ring-[#3a47ad]/35 -translate-y-0.5'
                        : 'bg-[var(--surface-2)] text-[var(--ink)] border-[#d7dcf0] dark:border-[#3a4174] hover:border-[#2a3693]/60 hover:bg-[var(--surface)] hover:shadow-sm'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-7 w-7 rounded-lg flex items-center justify-center ${
                            active
                              ? 'bg-white/15 text-[#ffdb2e]'
                              : 'bg-[#18215e]/8 dark:bg-[#5865c4]/20 text-[#2a3693] dark:text-[#b3b9dc]'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide ${
                            active
                              ? 'bg-white text-[#18215e] border-white'
                              : meta.badge
                          }`}
                        >
                          {choice.code}
                        </span>
                      </div>
                      {active ? (
                        <CheckCircle2 className="h-4 w-4 text-[#ffdb2e] shrink-0" />
                      ) : (
                        <span className="h-4 w-4 rounded-full border-2 border-[#cbd2eb] dark:border-[#4b548f] shrink-0" />
                      )}
                    </div>
                    <p className={`text-xs font-bold ${active ? 'text-white' : 'text-[var(--ink)]'}`}>
                      {choice.title}
                    </p>
                    <p
                      className={`text-[11px] mt-0.5 leading-snug ${
                        active ? 'text-white/80' : 'text-[var(--muted)]'
                      }`}
                    >
                      {choice.description}
                    </p>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="ui-label">Reason / Note (Optional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Personal leave, fever, forgot to punch out..."
                className="ui-input"
              />
            </div>
          </div>

          <div className="px-6 py-4 bg-[var(--surface-2)] border-t border-[var(--line)] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[var(--muted)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
            <button type="submit" disabled={saving} className="ui-btn-primary h-10 px-5 text-xs font-bold">
              <span>{saving ? 'Saving...' : `Mark ${selectedCode} & Continue`}</span>
              {!saving && <ArrowRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
