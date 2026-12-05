import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Home,
  LayoutList,
  Lock,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Search,
  Table2,
  Timer,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { ATTENDANCE_CODES, ATTENDANCE_META, ROLE_META } from '../utils/constants';
import { getTodayStr, toDateInputStr } from '../utils/date';
import PageHeader from './PageHeader';
import DatePicker from './DatePicker';
import SelectDropdown from './SelectDropdown';
import { Avatar } from './JiraIcons';

const REQUIRED_SHIFT_MINUTES = 510; // 8 hours 30 minutes (8h 30m)

function getDaysInMonth(monthStr) {
  const [y, m] = monthStr.split('-').map(Number);
  const count = new Date(y, m, 0).getDate();
  return Array.from({ length: count }, (_, idx) => {
    const day = idx + 1;
    const dateObj = new Date(y, m - 1, day);
    const dateStr = `${monthStr}-${String(day).padStart(2, '0')}`;
    const weekday = dateObj.toLocaleDateString('en-US', { weekday: 'short' });
    const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;
    return { day, dateStr, weekday, isWeekend };
  });
}

function shiftMonthStr(monthStr, delta) {
  const [y, m] = monthStr.split('-').map(Number);
  const next = new Date(y, m - 1 + delta, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
}

function shiftDateStr(dateStr, delta) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return toDateInputStr(dt);
}

function formatMonthLabel(monthStr) {
  const [y, m] = monthStr.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function formatClockTime(iso) {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function formatDurationMinutes(mins) {
  const total = Math.max(0, Math.round(Number(mins || 0)));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function formatElapsedSeconds(startIso, nowMs) {
  if (!startIso) return '00h 00m 00s';
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(startIso).getTime()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

function toTimeInputValue(iso) {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
}

function combineDateAndTime(dateStr, timeStr) {
  if (!dateStr || !timeStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return null;
  return new Date(y, m - 1, d, hh, mm, 0, 0).toISOString();
}

export default function AttendanceView({
  currentUser,
  users = [],
  initialAttendance = [],
  onToast,
}) {
  const todayStr = getTodayStr();
  const currentMonthStr = todayStr.slice(0, 7);
  const canManageAttendance = currentUser?.role === 'admin' || currentUser?.role === 'team_leader';

  const [tab, setTab] = useState('daily');
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [search, setSearch] = useState('');
  const [records, setRecords] = useState(initialAttendance);
  const [todaySelfRecord, setTodaySelfRecord] = useState(() =>
    initialAttendance.find((r) => r.userId === currentUser?.id && r.date === todayStr) || null
  );
  const [punchMode, setPunchMode] = useState('P');
  const [punchBusy, setPunchBusy] = useState(false);
  const [earlyPunchWarning, setEarlyPunchWarning] = useState(null);
  const [earlyPunchNote, setEarlyPunchNote] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loading, setLoading] = useState(false);
  const [savingKey, setSavingKey] = useState('');

  const [modalState, setModalState] = useState({
    isOpen: false,
    userId: currentUser?.id || '',
    date: todayStr,
    code: 'P',
    otHours: '0',
    punchInTime: '',
    punchOutTime: '',
    notes: '',
    existingId: '',
  });
  const [modalError, setModalError] = useState('');
  const [modalSaving, setModalSaving] = useState(false);

  const activeMonth = tab === 'daily' ? selectedDate.slice(0, 7) : selectedMonth;

  // Tick every second for the live clock & active shift elapsed timer
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Keep today's self punch record loaded regardless of which month is being viewed
  useEffect(() => {
    if (!currentUser?.id) return;
    let cancelled = false;
    api
      .getAttendance({ date: todayStr, userId: currentUser.id })
      .then((list) => {
        if (!cancelled && Array.isArray(list)) {
          setTodaySelfRecord(list.find((r) => r.userId === currentUser.id && r.date === todayStr) || null);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, todayStr]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getAttendance({ month: activeMonth })
      .then((list) => {
        if (!cancelled) setRecords(Array.isArray(list) ? list : []);
      })
      .catch((err) => {
        if (!cancelled) onToast?.(err.message || 'Failed to load attendance', 'error');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeMonth, onToast]);

  const myTeam = String(currentUser?.teamName || '').trim().toLowerCase();
  const scopedMembers = useMemo(() => {
    const active = users.filter((u) => u.isActive !== false);
    const base =
      currentUser?.role === 'admin'
        ? active
        : currentUser?.role === 'team_leader'
        ? active.filter(
            (u) =>
              u.id === currentUser?.id ||
              (myTeam && u.role !== 'admin' && String(u.teamName || '').trim().toLowerCase() === myTeam)
          )
        : active.filter((u) => u.id === currentUser?.id);
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        (u.teamName || '').toLowerCase().includes(q)
    );
  }, [users, currentUser, myTeam, search]);

  const recordMap = useMemo(() => {
    const map = new Map();
    records.forEach((rec) => {
      map.set(`${rec.userId}__${rec.date}`, rec);
    });
    return map;
  }, [records]);

  const monthDays = useMemo(() => getDaysInMonth(selectedMonth), [selectedMonth]);

  const monthSummary = useMemo(() => {
    const counts = { P: 0, WFH: 0, HD: 0, CL: 0, SL: 0, OT: 0, MISSED: 0, otHours: 0, workedMinutes: 0 };
    records.forEach((rec) => {
      if (!rec.date?.startsWith(activeMonth)) return;
      if (counts[rec.code] !== undefined) counts[rec.code] += 1;
      counts.otHours += Number(rec.otHours || 0);
      if (rec.punchIn && !rec.punchOut && rec.date === todayStr) {
        counts.workedMinutes += Math.max(0, Math.round((nowMs - new Date(rec.punchIn).getTime()) / 60000));
      } else {
        counts.workedMinutes += Number(rec.workedMinutes || 0);
      }
    });
    counts.otHours = Math.round(counts.otHours * 100) / 100;
    return counts;
  }, [records, activeMonth, nowMs, todayStr]);

  function syncSavedRecord(saved) {
    if (!saved) return;
    if (saved.userId === currentUser?.id && saved.date === todayStr) {
      setTodaySelfRecord(saved);
    }
    if (saved.date?.startsWith(activeMonth)) {
      setRecords((prev) => {
        const filtered = prev.filter((r) => !(r.userId === saved.userId && r.date === saved.date));
        return [saved, ...filtered];
      });
    }
  }

  function syncDeletedRecord(recId, userId, date) {
    if (userId === currentUser?.id && date === todayStr) {
      setTodaySelfRecord(null);
    }
    setRecords((prev) => prev.filter((r) => r.id !== recId));
  }

  async function handlePunchIn() {
    setPunchBusy(true);
    try {
      const saved = await api.punchIn({ date: todayStr, mode: punchMode });
      syncSavedRecord(saved);
      onToast?.(`Punched in (${saved.code}) at ${formatClockTime(saved.punchIn)}`);
    } catch (err) {
      onToast?.(err.message || 'Unable to punch in', 'error');
    } finally {
      setPunchBusy(false);
    }
  }

  async function executePunchOut(notesOverride) {
    setPunchBusy(true);
    try {
      const payload = { date: todayStr };
      if (notesOverride !== undefined && String(notesOverride).trim()) {
        payload.notes = String(notesOverride).trim();
      }
      const saved = await api.punchOut(payload);
      syncSavedRecord(saved);
      setEarlyPunchWarning(null);
      setEarlyPunchNote('');
      onToast?.(`Punched out at ${formatClockTime(saved.punchOut)} · ${formatDurationMinutes(saved.workedMinutes)}`);
    } catch (err) {
      onToast?.(err.message || 'Unable to punch out', 'error');
    } finally {
      setPunchBusy(false);
    }
  }

  function handlePunchOut() {
    const elapsedMinutes = todaySelfRecord?.punchIn
      ? Math.max(0, Math.floor((Date.now() - new Date(todaySelfRecord.punchIn).getTime()) / 60000))
      : 0;
    if (elapsedMinutes < REQUIRED_SHIFT_MINUTES) {
      setEarlyPunchNote('');
      setEarlyPunchWarning({ elapsedMinutes });
      return;
    }
    executePunchOut();
  }

  async function quickMark(userId, date, code) {
    if (!canManageAttendance) return;
    const key = `${userId}__${date}`;
    const existing = recordMap.get(key);
    setSavingKey(key);
    try {
      const saved = await api.saveAttendance({
        userId,
        date,
        code,
        otHours: existing?.otHours || 0,
        notes: existing?.notes || '',
      });
      syncSavedRecord(saved);
      onToast?.(`Marked ${code} (${ATTENDANCE_META[code]?.label})`);
    } catch (err) {
      onToast?.(err.message || 'Unable to save attendance', 'error');
    } finally {
      setSavingKey('');
    }
  }

  async function clearEntry(rec) {
    if (!canManageAttendance || !rec?.id) return;
    const key = `${rec.userId}__${rec.date}`;
    setSavingKey(key);
    try {
      await api.deleteAttendance(rec.id);
      syncDeletedRecord(rec.id, rec.userId, rec.date);
      onToast?.('Attendance entry cleared');
    } catch (err) {
      onToast?.(err.message || 'Unable to clear attendance', 'error');
    } finally {
      setSavingKey('');
    }
  }

  function updateModalTarget(nextUserId, nextDate) {
    const existing = recordMap.get(`${nextUserId}__${nextDate}`);
    setModalState((p) => ({
      ...p,
      userId: nextUserId,
      date: nextDate,
      code: existing?.code || p.code || 'P',
      otHours: existing ? String(existing.otHours ?? 0) : '0',
      punchInTime: toTimeInputValue(existing?.punchIn),
      punchOutTime: toTimeInputValue(existing?.punchOut),
      notes: existing ? existing.notes || '' : '',
      existingId: existing?.id || '',
    }));
  }

  function openMarkModal(userId, date) {
    if (!canManageAttendance) return;
    const existing = recordMap.get(`${userId}__${date}`);
    setModalError('');
    setModalState({
      isOpen: true,
      userId: userId || currentUser?.id || '',
      date: date || selectedDate || todayStr,
      code: existing?.code || 'P',
      otHours: String(existing?.otHours ?? 0),
      punchInTime: toTimeInputValue(existing?.punchIn),
      punchOutTime: toTimeInputValue(existing?.punchOut),
      notes: existing?.notes || '',
      existingId: existing?.id || '',
    });
  }

  async function handleModalSubmit(e) {
    e.preventDefault();
    setModalError('');
    setModalSaving(true);
    try {
      const saved = await api.saveAttendance({
        userId: modalState.userId,
        date: modalState.date,
        code: modalState.code,
        otHours: Number(modalState.otHours || 0),
        punchIn: combineDateAndTime(modalState.date, modalState.punchInTime),
        punchOut: combineDateAndTime(modalState.date, modalState.punchOutTime),
        notes: modalState.notes,
      });
      syncSavedRecord(saved);
      setModalState((prev) => ({ ...prev, isOpen: false }));
      onToast?.('Attendance saved');
    } catch (err) {
      setModalError(err.message || 'Failed to save attendance.');
    } finally {
      setModalSaving(false);
    }
  }

  async function handleModalDelete() {
    if (!modalState.existingId) return;
    setModalError('');
    setModalSaving(true);
    try {
      await api.deleteAttendance(modalState.existingId);
      syncDeletedRecord(modalState.existingId, modalState.userId, modalState.date);
      setModalState((prev) => ({ ...prev, isOpen: false }));
      onToast?.('Attendance cleared');
    } catch (err) {
      setModalError(err.message || 'Failed to clear attendance.');
    } finally {
      setModalSaving(false);
    }
  }

  function exportCsv() {
    const days = getDaysInMonth(activeMonth);
    const headers = [
      'Member',
      'Role',
      ...days.map((d) => d.dateStr),
      'P',
      'WFH',
      'HD',
      'CL',
      'SL',
      'MISSED',
      'OT Days',
      'Worked Hours',
      'OT Hours',
    ];
    const rows = scopedMembers.map((u) => {
      const counts = { P: 0, WFH: 0, HD: 0, CL: 0, SL: 0, MISSED: 0, OT: 0, otHours: 0, workedMinutes: 0 };
      const dayCells = days.map((d) => {
        const rec = recordMap.get(`${u.id}__${d.dateStr}`);
        if (!rec) return '';
        counts[rec.code] = (counts[rec.code] || 0) + 1;
        counts.otHours += Number(rec.otHours || 0);
        counts.workedMinutes += Number(rec.workedMinutes || 0);
        const parts = [rec.code];
        if (rec.punchIn) {
          parts.push(`${formatClockTime(rec.punchIn)}-${rec.punchOut ? formatClockTime(rec.punchOut) : 'Active'}`);
        }
        if (rec.workedMinutes > 0) parts.push(formatDurationMinutes(rec.workedMinutes));
        if (rec.otHours > 0) parts.push(`+${rec.otHours}h OT`);
        return parts.join(' | ');
      });
      return [
        u.name,
        ROLE_META[u.role]?.label || u.role,
        ...dayCells,
        counts.P,
        counts.WFH,
        counts.HD,
        counts.CL,
        counts.SL,
        counts.MISSED,
        counts.OT,
        Math.round((counts.workedMinutes / 60) * 100) / 100,
        Math.round(counts.otHours * 100) / 100,
      ];
    });
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const csv = [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fe-teampulse-attendance-${activeMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const memberOptions = scopedMembers.map((u) => ({
    value: u.id,
    label: u.name,
    badge: ROLE_META[u.role]?.label || u.role,
    badgeClass: ROLE_META[u.role]?.badge,
    avatar: { name: u.name, color: u.avatarColor || '#6366f1' },
  }));

  const isPunchedIn = Boolean(todaySelfRecord?.punchIn && !todaySelfRecord?.punchOut);
  const isShiftDone = Boolean(todaySelfRecord?.punchIn && todaySelfRecord?.punchOut);
  const liveClockLabel = new Date(nowMs).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const todayDisplayLabel = new Date(nowMs).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <>
      <div className="space-y-5 animate-fade-up">
        <PageHeader
          crumbs={['Attendance']}
          title="Attendance"
          description={
            currentUser?.role === 'admin'
              ? 'Live punch clock, daily presence, leaves (CL / SL / HD / WFH), and overtime hours across all teams.'
              : currentUser?.role === 'team_leader'
              ? `Live punch clock & attendance for ${currentUser?.teamName ? `${currentUser.teamName} team` : 'your team'}.`
              : 'Punch in/out for your daily shift and view your attendance log & overtime hours.'
          }
          actions={
            <>
              {!canManageAttendance && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <Lock className="h-3.5 w-3.5" />
                  Manual override: Admin / TL only
                </span>
              )}
              <button onClick={exportCsv} className="ui-btn-secondary">
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
              {canManageAttendance && (
                <button
                  onClick={() => openMarkModal(currentUser?.id, tab === 'daily' ? selectedDate : todayStr)}
                  className="ui-btn-primary"
                >
                  <Plus className="h-4 w-4" />
                  Mark Attendance
                </button>
              )}
            </>
          }
          tabs={
            <>
              {[
                { id: 'daily', label: 'Daily Log', icon: LayoutList },
                { id: 'monthly', label: 'Monthly Register', icon: Table2 },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`ui-tab ${tab === t.id ? 'ui-tab-active' : ''}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </>
          }
        />

        {/* Live Self Punch In / Punch Out Clock */}
        <div className="ui-card p-5 bg-gradient-to-r from-white via-white to-indigo-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/25">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div
                className={`h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 ${
                  isPunchedIn
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/30'
                    : isShiftDone
                    ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 ring-1 ring-indigo-500/30'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Timer className={`h-5 w-5 ${isPunchedIn ? 'animate-pulse' : ''}`} />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    My Shift Clock
                  </h2>
                  <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                    {liveClockLabel}
                  </span>
                  <span className="rounded-full bg-[#18215e]/8 dark:bg-[#5865c4]/20 border border-[#2a3693]/15 dark:border-[#5865c4]/30 px-2.5 py-0.5 text-[11px] font-semibold text-[#1e2a78] dark:text-[#b3b9dc] tabular-nums">
                    Target: 8h 30m
                  </span>
                  {isPunchedIn && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 border border-emerald-500/25 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
                      Active Shift
                    </span>
                  )}
                  {isShiftDone && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/80 dark:border-indigo-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                      Shift Completed
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{todayDisplayLabel}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 sm:gap-5">
              {/* Live Login / Logout / Timing Metrics */}
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Login Time
                  </span>
                  <span className="font-display text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatClockTime(todaySelfRecord?.punchIn)}
                  </span>
                </div>
                <div className="h-7 w-px bg-slate-200 dark:bg-slate-800" />
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Logout Time
                  </span>
                  <span className="font-display text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatClockTime(todaySelfRecord?.punchOut)}
                  </span>
                </div>
                <div className="h-7 w-px bg-slate-200 dark:bg-slate-800" />
                <div>
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {isPunchedIn ? 'Elapsed Time' : 'Worked Hours'}
                  </span>
                  <span className="font-display text-sm font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                    {isPunchedIn
                      ? formatElapsedSeconds(todaySelfRecord.punchIn, nowMs)
                      : todaySelfRecord?.workedMinutes > 0
                      ? formatDurationMinutes(todaySelfRecord.workedMinutes)
                      : '—'}
                  </span>
                </div>
              </div>

              {/* Action Controls */}
              {!todaySelfRecord?.punchIn ? (
                <div className="flex items-center gap-2">
                  <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200/70 dark:border-slate-700/70 text-xs">
                    {[
                      { id: 'P', label: 'Office (P)' },
                      { id: 'WFH', label: 'WFH' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPunchMode(opt.id)}
                        className={`rounded-lg px-2.5 py-1.5 font-semibold transition-all cursor-pointer ${
                          punchMode === opt.id
                            ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={punchBusy}
                    onClick={handlePunchIn}
                    className="inline-flex items-center gap-1.5 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 px-4 text-xs font-semibold text-white shadow-xs shadow-emerald-600/25 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    {punchBusy ? 'Punching In...' : 'Punch In'}
                  </button>
                </div>
              ) : isPunchedIn ? (
                <button
                  type="button"
                  disabled={punchBusy}
                  onClick={handlePunchOut}
                  className="inline-flex items-center gap-1.5 h-9 rounded-xl bg-rose-600 hover:bg-rose-500 active:bg-rose-700 px-4 text-xs font-semibold text-white shadow-xs shadow-rose-600/25 transition-all cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {punchBusy ? 'Punching Out...' : 'Punch Out'}
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  {todaySelfRecord?.code && (
                    <span className={`rounded-full border px-3 py-1 text-xs font-bold ${ATTENDANCE_META[todaySelfRecord.code]?.badge || ''}`}>
                      {todaySelfRecord.code} · {ATTENDANCE_META[todaySelfRecord.code]?.label}
                    </span>
                  )}
                  {todaySelfRecord?.otHours > 0 && (
                    <span className="rounded-full bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/80 dark:border-indigo-500/30 px-2.5 py-1 text-xs font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
                      +{todaySelfRecord.otHours}h OT
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Month KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          <div className="ui-card p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Present (P)</span>
              <span className="rounded-lg bg-emerald-500/10 p-1.5 text-emerald-600 dark:text-emerald-400">
                <UserCheck className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {monthSummary.P}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{formatMonthLabel(activeMonth)}</p>
          </div>

          <div className="ui-card p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">WFH</span>
              <span className="rounded-lg bg-sky-500/10 p-1.5 text-sky-600 dark:text-sky-400">
                <Home className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {monthSummary.WFH}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Work From Home</p>
          </div>

          <div className="ui-card p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Half Day (HD)</span>
              <span className="rounded-lg bg-amber-500/10 p-1.5 text-amber-600 dark:text-amber-400">
                <CalendarCheck2 className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {monthSummary.HD}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Half-day logs</p>
          </div>

          <div className="ui-card p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Leaves (CL / SL)</span>
              <span className="rounded-lg bg-rose-500/10 p-1.5 text-rose-600 dark:text-rose-400">
                <CalendarCheck2 className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {monthSummary.CL + monthSummary.SL}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {monthSummary.CL} CL · {monthSummary.SL} SL
              {monthSummary.MISSED > 0 ? ` · ${monthSummary.MISSED} Missed` : ''}
            </p>
          </div>

          <div className="ui-card p-4 col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Hours &amp; OT</span>
              <span className="rounded-lg bg-indigo-500/10 p-1.5 text-indigo-600 dark:text-indigo-400">
                <Clock className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {formatDurationMinutes(monthSummary.workedMinutes)}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {monthSummary.otHours}h OT · {monthSummary.OT} OT days
            </p>
          </div>
        </div>

        {/* Code Legend */}
        <div className="flex flex-wrap items-center gap-2 px-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">Codes:</span>
          {ATTENDANCE_CODES.map((code) => {
            const meta = ATTENDANCE_META[code];
            return (
              <span
                key={code}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                <span>{code}</span>
                <span className="font-normal opacity-80">· {meta.label}</span>
              </span>
            );
          })}
        </div>

        {/* Toolbar */}
        <div className="ui-card p-3 flex flex-wrap items-center justify-between gap-3">
          {tab === 'daily' ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setSelectedDate((d) => shiftDateStr(d, -1))}
                className="ui-icon-btn border border-slate-200/80 dark:border-slate-700/80"
                aria-label="Previous day"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <DatePicker
                size="sm"
                value={selectedDate}
                onChange={(val) => val && setSelectedDate(val)}
                ariaLabel="Select attendance date"
                triggerClassName="min-w-48"
              />
              <button
                onClick={() => setSelectedDate((d) => shiftDateStr(d, 1))}
                className="ui-icon-btn border border-slate-200/80 dark:border-slate-700/80"
                aria-label="Next day"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              {selectedDate !== todayStr && (
                <button onClick={() => setSelectedDate(todayStr)} className="ui-btn-secondary h-8 px-2.5 text-xs">
                  Today
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSelectedMonth((m) => shiftMonthStr(m, -1))}
                className="ui-icon-btn border border-slate-200/80 dark:border-slate-700/80"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="font-display text-sm font-bold text-slate-900 dark:text-white min-w-36 text-center">
                {formatMonthLabel(selectedMonth)}
              </span>
              <button
                onClick={() => setSelectedMonth((m) => shiftMonthStr(m, 1))}
                className="ui-icon-btn border border-slate-200/80 dark:border-slate-700/80"
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              {selectedMonth !== currentMonthStr && (
                <button onClick={() => setSelectedMonth(currentMonthStr)} className="ui-btn-secondary h-8 px-2.5 text-xs">
                  This Month
                </button>
              )}
            </div>
          )}

          {canManageAttendance && (
            <div className="relative w-full sm:w-60">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter team member..."
                className="ui-input-sm pl-8 h-9"
              />
            </div>
          )}
        </div>

        {/* Main Content */}
        {tab === 'daily' ? (
          <div className="ui-card overflow-hidden">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {scopedMembers.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">No matching members found.</div>
              ) : (
                scopedMembers.map((member) => {
                  const key = `${member.id}__${selectedDate}`;
                  const rec = recordMap.get(key);
                  const meta = rec ? ATTENDANCE_META[rec.code] : null;
                  const roleMeta = ROLE_META[member.role] || ROLE_META.video_editor;
                  const isBusy = savingKey === key;
                  const isLiveActive = Boolean(rec?.punchIn && !rec?.punchOut && selectedDate === todayStr);
                  const liveMinutes = isLiveActive
                    ? Math.max(0, Math.round((nowMs - new Date(rec.punchIn).getTime()) / 60000))
                    : Number(rec?.workedMinutes || 0);

                  return (
                    <div
                      key={member.id}
                      className="p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          name={member.name}
                          color={member.avatarColor || '#6366f1'}
                          size="h-9 w-9 text-xs"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {member.name}
                            </span>
                            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${roleMeta.badge}`}>
                              {roleMeta.label}
                            </span>
                            {meta && (
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.badge}`}>
                                {meta.code} · {meta.label}
                              </span>
                            )}
                            {rec && rec.otHours > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/80 dark:border-indigo-500/30 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
                                <Clock className="h-2.5 w-2.5" />
                                +{rec.otHours}h OT
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                            {rec?.punchIn ? (
                              <>
                                <span className="inline-flex items-center gap-1">
                                  <LogIn className="h-3 w-3 text-emerald-500" />
                                  In: <strong className="text-slate-700 dark:text-slate-200">{formatClockTime(rec.punchIn)}</strong>
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <LogOut className="h-3 w-3 text-rose-500" />
                                  Out:{' '}
                                  <strong className={isLiveActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-200'}>
                                    {rec.punchOut ? formatClockTime(rec.punchOut) : isLiveActive ? 'Active now' : '—'}
                                  </strong>
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Timer className="h-3 w-3 text-indigo-500" />
                                  Worked:{' '}
                                  <strong className="text-indigo-600 dark:text-indigo-400">
                                    {isLiveActive
                                      ? formatElapsedSeconds(rec.punchIn, nowMs)
                                      : formatDurationMinutes(liveMinutes)}
                                  </strong>
                                </span>
                              </>
                            ) : (
                              <span className="text-slate-400">
                                @{member.username}
                                {member.teamName ? ` · ${member.teamName}` : ''}
                              </span>
                            )}
                            {rec?.notes && <span className="truncate max-w-64">· {rec.notes}</span>}
                          </div>
                        </div>
                      </div>

                      {canManageAttendance ? (
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {ATTENDANCE_CODES.map((code) => {
                            const cMeta = ATTENDANCE_META[code];
                            const active = rec?.code === code;
                            return (
                              <button
                                key={code}
                                type="button"
                                disabled={isBusy || loading}
                                onClick={() => quickMark(member.id, selectedDate, code)}
                                title={cMeta.label}
                                className={`h-8 min-w-10 rounded-xl border px-2.5 text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                                  active
                                    ? cMeta.activeBtn
                                    : 'border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800'
                                }`}
                              >
                                {code}
                              </button>
                            );
                          })}

                          <button
                            type="button"
                            onClick={() => openMarkModal(member.id, selectedDate)}
                            className="ui-icon-btn border border-slate-200/80 dark:border-slate-700/80 ml-1"
                            title="Edit punch times, OT hours, or notes"
                            aria-label="Edit attendance details"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>

                          {rec && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => clearEntry(rec)}
                              className="ui-icon-btn border border-slate-200/80 dark:border-slate-700/80 hover:text-rose-600"
                              title="Clear entry"
                              aria-label="Clear attendance"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 shrink-0">
                          {meta ? (
                            <span className={`rounded-full border px-3 py-1 text-xs font-bold ${meta.badge}`}>
                              {meta.code} · {meta.label}
                            </span>
                          ) : (
                            <span className="rounded-full border border-slate-200/80 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/60 px-3 py-1 text-xs font-medium text-slate-400">
                              Not marked
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          /* Monthly Register Matrix */
          <div className="ui-card overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="sticky left-0 z-10 bg-slate-50 dark:bg-slate-900 py-2.5 pl-4 pr-3 min-w-44 border-r border-slate-200/70 dark:border-slate-800">
                    Member
                  </th>
                  {monthDays.map((d) => {
                    const isToday = d.dateStr === todayStr;
                    return (
                      <th
                        key={d.dateStr}
                        className={`py-2 px-1 text-center min-w-10 tabular-nums ${
                          isToday
                            ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                            : d.isWeekend
                            ? 'bg-slate-100/70 dark:bg-slate-800/40 text-slate-400'
                            : ''
                        }`}
                      >
                        <div className="text-[10px] font-medium">{d.weekday.slice(0, 2)}</div>
                        <div className="font-bold">{d.day}</div>
                      </th>
                    );
                  })}
                  <th className="py-2 px-2 text-center border-l border-slate-200/70 dark:border-slate-800 text-emerald-600">P</th>
                  <th className="py-2 px-2 text-center text-sky-600">WFH</th>
                  <th className="py-2 px-2 text-center text-amber-600">HD</th>
                  <th className="py-2 px-2 text-center text-violet-600">CL</th>
                  <th className="py-2 px-2 text-center text-rose-600">SL</th>
                  <th className="py-2 px-2 text-center text-orange-600">Missed</th>
                  <th className="py-2 px-2 text-center text-slate-700 dark:text-slate-300">Hrs</th>
                  <th className="py-2 px-2.5 text-center text-indigo-600">OT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {scopedMembers.map((member) => {
                  const totals = { P: 0, WFH: 0, HD: 0, CL: 0, SL: 0, MISSED: 0, otHours: 0, workedMinutes: 0 };
                  return (
                    <tr key={member.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/25">
                      <td className="sticky left-0 z-10 bg-white dark:bg-slate-900 py-2.5 pl-4 pr-3 border-r border-slate-200/70 dark:border-slate-800">
                        <div className="flex items-center gap-2 min-w-0">
                          <Avatar name={member.name} color={member.avatarColor || '#6366f1'} />
                          <span className="font-semibold text-slate-900 dark:text-white truncate">{member.name}</span>
                        </div>
                      </td>
                      {monthDays.map((d) => {
                        const rec = recordMap.get(`${member.id}__${d.dateStr}`);
                        const meta = rec ? ATTENDANCE_META[rec.code] : null;
                        if (rec) {
                          if (totals[rec.code] !== undefined) totals[rec.code] += 1;
                          totals.otHours += Number(rec.otHours || 0);
                          if (rec.punchIn && !rec.punchOut && d.dateStr === todayStr) {
                            totals.workedMinutes += Math.max(0, Math.round((nowMs - new Date(rec.punchIn).getTime()) / 60000));
                          } else {
                            totals.workedMinutes += Number(rec.workedMinutes || 0);
                          }
                        }
                        const isToday = d.dateStr === todayStr;
                        const tooltip = rec
                          ? [
                              meta.label,
                              rec.punchIn ? `In: ${formatClockTime(rec.punchIn)}` : '',
                              rec.punchOut ? `Out: ${formatClockTime(rec.punchOut)}` : rec.punchIn && isToday ? 'Active' : '',
                              rec.workedMinutes > 0 ? `Worked: ${formatDurationMinutes(rec.workedMinutes)}` : '',
                              rec.otHours > 0 ? `+${rec.otHours}h OT` : '',
                              rec.notes || '',
                            ]
                              .filter(Boolean)
                              .join(' · ')
                          : canManageAttendance
                          ? `Mark attendance for ${d.dateStr}`
                          : d.dateStr;

                        return (
                          <td
                            key={d.dateStr}
                            className={`p-1 text-center ${
                              isToday
                                ? 'bg-indigo-50/40 dark:bg-indigo-500/5'
                                : d.isWeekend
                                ? 'bg-slate-50/70 dark:bg-slate-800/20'
                                : ''
                            }`}
                          >
                            {canManageAttendance ? (
                              <button
                                type="button"
                                onClick={() => openMarkModal(member.id, d.dateStr)}
                                title={tooltip}
                                className={`relative w-full h-7 rounded-lg font-bold transition-all cursor-pointer flex items-center justify-center ${
                                  rec?.code === 'MISSED' ? 'text-[9px] tracking-tight' : 'text-[10px]'
                                } ${
                                  meta
                                    ? `${meta.badge} border`
                                    : 'text-slate-300 dark:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-500'
                                }`}
                              >
                                {rec ? rec.code : '·'}
                                {rec && rec.otHours > 0 && (
                                  <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-indigo-600 ring-1 ring-white dark:ring-slate-900" />
                                )}
                              </button>
                            ) : (
                              <span
                                title={tooltip}
                                className={`relative w-full h-7 rounded-lg font-bold flex items-center justify-center ${
                                  rec?.code === 'MISSED' ? 'text-[9px] tracking-tight' : 'text-[10px]'
                                } ${
                                  meta ? `${meta.badge} border` : 'text-slate-300 dark:text-slate-700'
                                }`}
                              >
                                {rec ? rec.code : '·'}
                                {rec && rec.otHours > 0 && (
                                  <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-indigo-600 ring-1 ring-white dark:ring-slate-900" />
                                )}
                              </span>
                            )}
                          </td>
                        );
                      })}
                      <td className="py-2 px-2 text-center font-bold text-slate-700 dark:text-slate-200 tabular-nums border-l border-slate-200/70 dark:border-slate-800">
                        {totals.P}
                      </td>
                      <td className="py-2 px-2 text-center font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                        {totals.WFH}
                      </td>
                      <td className="py-2 px-2 text-center font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                        {totals.HD}
                      </td>
                      <td className="py-2 px-2 text-center font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                        {totals.CL}
                      </td>
                      <td className="py-2 px-2 text-center font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                        {totals.SL}
                      </td>
                      <td className="py-2 px-2 text-center font-semibold text-orange-600 dark:text-orange-400 tabular-nums">
                        {totals.MISSED}
                      </td>
                      <td className="py-2 px-2 text-center font-semibold text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap">
                        {formatDurationMinutes(totals.workedMinutes)}
                      </td>
                      <td className="py-2 px-2.5 text-center font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                        {Math.round(totals.otHours * 100) / 100}h
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Mark / Edit Attendance Modal (Admin & Team Leader) */}
      {canManageAttendance && modalState.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setModalState((p) => ({ ...p, isOpen: false }))}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden animate-fade-up max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 shrink-0">
              <div className="flex items-center gap-2">
                <CalendarCheck2 className="h-4 w-4 text-indigo-500" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {modalState.existingId ? 'Edit Attendance' : 'Mark Attendance'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalState((p) => ({ ...p, isOpen: false }))}
                className="ui-icon-btn"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleModalSubmit} className="p-5 space-y-4 overflow-y-auto flex-1 min-h-0">
              {modalError && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                  {modalError}
                </div>
              )}

              <div>
                <label className="ui-label">Team Member</label>
                <SelectDropdown
                  value={modalState.userId}
                  onChange={(val) => updateModalTarget(val, modalState.date)}
                  options={memberOptions}
                  ariaLabel="Select team member"
                  triggerClassName="w-full"
                />
              </div>

              <div>
                <label className="ui-label">Date</label>
                <DatePicker
                  value={modalState.date}
                  onChange={(val) => val && updateModalTarget(modalState.userId, val)}
                  ariaLabel="Attendance date"
                  triggerClassName="w-full"
                />
              </div>

              <div>
                <label className="ui-label">Attendance Status</label>
                <div className="grid grid-cols-3 gap-2">
                  {ATTENDANCE_CODES.map((code) => {
                    const cMeta = ATTENDANCE_META[code];
                    const active = modalState.code === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setModalState((p) => ({ ...p, code }))}
                        className={`rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer ${
                          active
                            ? cMeta.activeBtn
                            : 'border-slate-200/90 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                      >
                        <div className="text-xs font-bold">{code}</div>
                        <div className={`text-[10px] truncate ${active ? 'text-white/90' : 'text-slate-500 dark:text-slate-400'}`}>
                          {cMeta.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="ui-label">Login Time</label>
                  <input
                    type="time"
                    value={modalState.punchInTime}
                    onChange={(e) => setModalState((p) => ({ ...p, punchInTime: e.target.value }))}
                    className="ui-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="ui-label">Logout Time</label>
                  <input
                    type="time"
                    value={modalState.punchOutTime}
                    onChange={(e) => setModalState((p) => ({ ...p, punchOutTime: e.target.value }))}
                    className="ui-input tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="ui-label">Overtime Hours (OT)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="24"
                    step="0.5"
                    value={modalState.otHours}
                    onChange={(e) => setModalState((p) => ({ ...p, otHours: e.target.value }))}
                    className="ui-input w-28 tabular-nums"
                  />
                  <div className="flex flex-wrap items-center gap-1">
                    {['0', '1', '2', '3', '4'].map((hrs) => (
                      <button
                        key={hrs}
                        type="button"
                        onClick={() => setModalState((p) => ({ ...p, otHours: hrs }))}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                          String(modalState.otHours) === hrs
                            ? 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-300 dark:border-indigo-500/40 text-indigo-700 dark:text-indigo-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {hrs}h
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="ui-label">Notes (Optional)</label>
                <input
                  type="text"
                  value={modalState.notes}
                  onChange={(e) => setModalState((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="e.g., Client shoot shift, doctor visit, late login..."
                  className="ui-input"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                {modalState.existingId ? (
                  <button
                    type="button"
                    disabled={modalSaving}
                    onClick={handleModalDelete}
                    className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer disabled:opacity-50"
                  >
                    Clear
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalState((p) => ({ ...p, isOpen: false }))}
                    className="ui-btn-subtle"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={modalSaving} className="ui-btn-primary px-4">
                    {modalSaving ? 'Saving...' : 'Save Attendance'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Early Punch-Out Warning Popup (< 8h 30m worked) */}
      {earlyPunchWarning && (() => {
        const liveElapsedMinutes = todaySelfRecord?.punchIn
          ? Math.max(0, Math.floor((nowMs - new Date(todaySelfRecord.punchIn).getTime()) / 60000))
          : earlyPunchWarning.elapsedMinutes;
        const remainingMinutes = Math.max(0, REQUIRED_SHIFT_MINUTES - liveElapsedMinutes);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-[#0b0f2b]/75 backdrop-blur-md"
              onClick={() => !punchBusy && setEarlyPunchWarning(null)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="early-punchout-title"
              className="relative z-10 w-full max-w-md rounded-3xl bg-[var(--surface)] border border-[#d9ddf5] dark:border-[#3a4174] shadow-2xl shadow-[#121944]/40 overflow-hidden animate-fade-up"
            >
              <div className="relative bg-[#18215e] text-white px-6 py-5 tread overflow-hidden">
                <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#d7191f]/25 blur-2xl" />
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="rounded-2xl bg-[#ffdb2e]/15 border border-[#ffdb2e]/35 p-2.5 text-[#ffdb2e] shrink-0 mt-0.5">
                      <AlertTriangle className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#f7a8ab]">
                        Early Punch Out Warning
                      </p>
                      <h2
                        id="early-punchout-title"
                        className="font-display text-lg font-extrabold tracking-tight text-white mt-0.5"
                      >
                        8h 30m Shift Not Completed
                      </h2>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={punchBusy}
                    onClick={() => setEarlyPunchWarning(null)}
                    className="rounded-lg p-1 text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    aria-label="Close warning"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-[#2a3693] via-[#d7191f] to-[#2a3693]" />
              </div>

              <div className="p-6 space-y-4">
                <p className="text-xs text-[var(--muted)] leading-relaxed">
                  Your required daily working duration is{' '}
                  <strong className="text-[var(--ink)]">8 hours 30 minutes</strong>. Punching out now will log
                  fewer hours than your shift target.
                </p>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-2)] p-3 text-center">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                      Worked
                    </span>
                    <span className="font-display text-sm font-extrabold text-[var(--ink)] tabular-nums mt-0.5 block">
                      {formatDurationMinutes(liveElapsedMinutes)}
                    </span>
                  </div>
                  <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-2)] p-3 text-center">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                      Required
                    </span>
                    <span className="font-display text-sm font-extrabold text-[#2a3693] dark:text-[#b3b9dc] tabular-nums mt-0.5 block">
                      8h 30m
                    </span>
                  </div>
                  <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-center">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                      Short by
                    </span>
                    <span className="font-display text-sm font-extrabold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5 block">
                      {formatDurationMinutes(remainingMinutes)}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="ui-label">Reason for Early Punch Out (Optional)</label>
                  <input
                    type="text"
                    value={earlyPunchNote}
                    onChange={(e) => setEarlyPunchNote(e.target.value)}
                    placeholder="e.g., Half day approved, doctor appointment..."
                    className="ui-input"
                  />
                </div>
              </div>

              <div className="px-6 py-4 bg-[var(--surface-2)] border-t border-[var(--line)] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={punchBusy}
                  onClick={() => setEarlyPunchWarning(null)}
                  className="ui-btn-subtle h-10 px-4 text-xs font-bold"
                >
                  Keep Working
                </button>
                <button
                  type="button"
                  disabled={punchBusy}
                  onClick={() => executePunchOut(earlyPunchNote)}
                  className="inline-flex items-center gap-1.5 h-10 rounded-xl bg-[#d7191f] hover:bg-[#b81419] px-4 text-xs font-bold text-white shadow-sm shadow-[#d7191f]/25 transition-all cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {punchBusy ? 'Punching Out...' : 'Punch Out Anyway'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
