import React, { useEffect, useState } from 'react';
import { AlertTriangle, CalendarX2, LogOut, CheckCircle2 } from 'lucide-react';
import { api } from '../api/client';
import { ATTENDANCE_META } from '../utils/constants';
import { getTodayStr } from '../utils/date';

const LEAVE_CHOICES = [
  {
    code: 'CL',
    title: 'Casual Leave (CL)',
    description: 'Planned or personal time off.',
  },
  {
    code: 'SL',
    title: 'Sick Leave (SL)',
    description: 'Medical or health-related leave.',
  },
  {
    code: 'MISSED',
    title: 'Missed Punch (MISSED)',
    description: 'Worked that day but missed punching in or out.',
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
      <div className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="missed-attendance-title"
        className="relative z-10 w-full max-w-md rounded-2xl bg-[var(--surface)] border border-[var(--line)] shadow-2xl overflow-hidden animate-fade-up"
      >
        <div className="px-6 py-4 border-b border-[var(--line)] bg-amber-50/70 dark:bg-amber-500/10 flex items-start gap-3">
          <div className="rounded-xl bg-amber-500/15 p-2 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
            {isMissingOut ? <AlertTriangle className="h-5 w-5" /> : <CalendarX2 className="h-5 w-5" />}
          </div>
          <div>
            <h2
              id="missed-attendance-title"
              className="font-display text-base font-bold text-[var(--ink)]"
            >
              {isMissingOut ? 'Missing Punch Out' : 'Missing Attendance'}
            </h2>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              {isMissingOut
                ? `You punched in at ${punchInLabel || 'earlier'} on ${formatDateHeading(pending.date)} without punching out.`
                : `No punch in or attendance was recorded for ${formatDateHeading(pending.date)}.`}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs font-medium text-[var(--muted)]">
            Select <strong className="text-[var(--ink)]">CL</strong>,{' '}
            <strong className="text-[var(--ink)]">SL</strong>, or{' '}
            <strong className="text-[var(--ink)]">MISSED</strong> for{' '}
            <span className="font-semibold text-[var(--ink)]">{pending.date}</span> to continue into
            your workspace:
          </p>

          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {LEAVE_CHOICES.map((choice) => {
              const meta = ATTENDANCE_META[choice.code];
              const active = selectedCode === choice.code;
              return (
                <button
                  key={choice.code}
                  type="button"
                  onClick={() => setSelectedCode(choice.code)}
                  className={`relative rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                    choice.spanFull ? 'sm:col-span-2' : ''
                  } ${
                    active
                      ? 'border-[#2a3693] dark:border-[#5865c4] bg-[#2a3693]/10 dark:bg-[#5865c4]/20 ring-3 ring-[#2a3693]/15'
                      : 'border-[var(--line)] bg-[var(--surface-2)] hover:border-[#3a47ad]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${meta.badge}`}>
                      {choice.code}
                    </span>
                    {active && <CheckCircle2 className="h-4 w-4 text-[#2a3693] dark:text-[#b3b9dc]" />}
                  </div>
                  <p className="text-xs font-semibold text-[var(--ink)]">{choice.title}</p>
                  <p className="text-[11px] text-[var(--muted)] mt-0.5">{choice.description}</p>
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

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
            <button type="submit" disabled={saving} className="ui-btn-primary px-5">
              {saving ? 'Saving...' : `Mark ${selectedCode} & Continue`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
