import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Home,
  LayoutList,
  Lock,
  Pencil,
  Plus,
  Search,
  Table2,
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

export default function AttendanceView({
  currentUser,
  users = [],
  initialAttendance = [],
  onToast,
}) {
  const todayStr = getTodayStr();
  const currentMonthStr = todayStr.slice(0, 7);
  const canManageAttendance = currentUser?.role === 'admin' || currentUser?.role === 'team_leader';

  const [tab, setTab] = useState('daily'); // 'daily' | 'monthly'
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [search, setSearch] = useState('');
  const [records, setRecords] = useState(initialAttendance);
  const [loading, setLoading] = useState(false);
  const [savingKey, setSavingKey] = useState('');

  const [modalState, setModalState] = useState({
    isOpen: false,
    userId: currentUser?.id || '',
    date: todayStr,
    code: 'P',
    otHours: '0',
    notes: '',
    existingId: '',
  });
  const [modalError, setModalError] = useState('');
  const [modalSaving, setModalSaving] = useState(false);

  const activeMonth = tab === 'daily' ? selectedDate.slice(0, 7) : selectedMonth;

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

  const scopedMembers = useMemo(() => {
    const active = users.filter((u) => u.isActive !== false);
    const base =
      currentUser?.role === 'admin'
        ? active
        : currentUser?.role === 'team_leader'
        ? active.filter((u) => u.role !== 'admin')
        : active.filter((u) => u.id === currentUser?.id);
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        (u.teamName || '').toLowerCase().includes(q)
    );
  }, [users, currentUser, search]);

  const recordMap = useMemo(() => {
    const map = new Map();
    records.forEach((rec) => {
      map.set(`${rec.userId}__${rec.date}`, rec);
    });
    return map;
  }, [records]);

  const monthDays = useMemo(() => getDaysInMonth(selectedMonth), [selectedMonth]);

  const monthSummary = useMemo(() => {
    const counts = { P: 0, WFH: 0, HD: 0, CL: 0, SL: 0, OT: 0, otHours: 0 };
    records.forEach((rec) => {
      if (!rec.date?.startsWith(activeMonth)) return;
      if (counts[rec.code] !== undefined) counts[rec.code] += 1;
      counts.otHours += Number(rec.otHours || 0);
    });
    counts.otHours = Math.round(counts.otHours * 100) / 100;
    return counts;
  }, [records, activeMonth]);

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
      setRecords((prev) => {
        const filtered = prev.filter((r) => !(r.userId === saved.userId && r.date === saved.date));
        return [saved, ...filtered];
      });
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
      setRecords((prev) => prev.filter((r) => r.id !== rec.id));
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
        notes: modalState.notes,
      });
      setRecords((prev) => {
        const filtered = prev.filter((r) => !(r.userId === saved.userId && r.date === saved.date));
        return [saved, ...filtered];
      });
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
      setRecords((prev) => prev.filter((r) => r.id !== modalState.existingId));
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
    const headers = ['Member', 'Role', ...days.map((d) => d.dateStr), 'P', 'WFH', 'HD', 'CL', 'SL', 'OT Days', 'OT Hours'];
    const rows = scopedMembers.map((u) => {
      const counts = { P: 0, WFH: 0, HD: 0, CL: 0, SL: 0, OT: 0, otHours: 0 };
      const dayCells = days.map((d) => {
        const rec = recordMap.get(`${u.id}__${d.dateStr}`);
        if (!rec) return '';
        counts[rec.code] = (counts[rec.code] || 0) + 1;
        counts.otHours += Number(rec.otHours || 0);
        return rec.otHours > 0 ? `${rec.code} (+${rec.otHours}h OT)` : rec.code;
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
        counts.OT,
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

  return (
    <>
      <div className="space-y-5 animate-fade-up">
        <PageHeader
          crumbs={['Attendance']}
          title="Attendance"
          description={
            canManageAttendance
              ? 'Track team daily presence, WFH, leaves (CL / SL / HD), and overtime hours.'
              : 'View your daily attendance log, leave status, and overtime hours.'
          }
          actions={
            <>
              {!canManageAttendance && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <Lock className="h-3.5 w-3.5" />
                  Read-only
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
            </p>
          </div>

          <div className="ui-card p-4 col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Overtime (OT)</span>
              <span className="rounded-lg bg-indigo-500/10 p-1.5 text-indigo-600 dark:text-indigo-400">
                <Clock className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {monthSummary.otHours}h
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {monthSummary.OT} OT-only days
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

                  return (
                    <div
                      key={member.id}
                      className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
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
                          {rec?.notes ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{rec.notes}</p>
                          ) : (
                            <p className="text-[11px] text-slate-400 truncate mt-0.5">
                              @{member.username}
                              {member.teamName ? ` · ${member.teamName}` : ''}
                            </p>
                          )}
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
                            title="Set OT hours or notes"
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
                  <th className="py-2 px-2.5 text-center text-indigo-600">OT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {scopedMembers.map((member) => {
                  const totals = { P: 0, WFH: 0, HD: 0, CL: 0, SL: 0, otHours: 0 };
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
                        }
                        const isToday = d.dateStr === todayStr;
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
                                title={
                                  rec
                                    ? `${meta.label}${rec.otHours > 0 ? ` (+${rec.otHours}h OT)` : ''}${rec.notes ? ` — ${rec.notes}` : ''}`
                                    : `Mark attendance for ${d.dateStr}`
                                }
                                className={`relative w-full h-7 rounded-lg text-[10px] font-bold transition-all cursor-pointer flex items-center justify-center ${
                                  meta
                                    ? `${meta.badge} border`
                                    : 'text-slate-300 dark:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-500'
                                }`}
                              >
                                {rec ? rec.code : '·'}
                                {rec && rec.otHours > 0 && (
                                  <span
                                    className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-indigo-600 ring-1 ring-white dark:ring-slate-900"
                                    title={`+${rec.otHours}h OT`}
                                  />
                                )}
                              </button>
                            ) : (
                              <span
                                title={
                                  rec
                                    ? `${meta.label}${rec.otHours > 0 ? ` (+${rec.otHours}h OT)` : ''}${rec.notes ? ` — ${rec.notes}` : ''}`
                                    : d.dateStr
                                }
                                className={`relative w-full h-7 rounded-lg text-[10px] font-bold flex items-center justify-center ${
                                  meta ? `${meta.badge} border` : 'text-slate-300 dark:text-slate-700'
                                }`}
                              >
                                {rec ? rec.code : '·'}
                                {rec && rec.otHours > 0 && (
                                  <span
                                    className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-indigo-600 ring-1 ring-white dark:ring-slate-900"
                                    title={`+${rec.otHours}h OT`}
                                  />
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

      {/* Mark / Edit Attendance Modal */}
      {canManageAttendance && modalState.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setModalState((p) => ({ ...p, isOpen: false }))}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden animate-fade-up">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30">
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

            <form onSubmit={handleModalSubmit} className="p-5 space-y-4">
              {modalError && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                  {modalError}
                </div>
              )}

              {canManageAttendance && (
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
              )}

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
    </>
  );
}
