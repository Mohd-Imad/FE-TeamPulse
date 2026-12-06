import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Flame,
  ArrowRight,
  CalendarCheck,
  CalendarCheck2,
  Building2,
  Tags,
  Plus,
  Circle,
  PlayCircle,
  FolderKanban,
  Timer,
  Users,
} from 'lucide-react';
import { PriorityIcon } from './JiraIcons';
import {
  getTodayStr,
  getUpcomingDays,
  isOverdue,
  isDueToday,
  isAssignedToday,
  getRelativeDateLabel,
} from '../utils/date';
import {
  ATTENDANCE_CODES,
  ATTENDANCE_META,
  PRIORITY_META,
  ROLE_META,
  getInitials,
} from '../utils/constants';
import {
  REQUIRED_SHIFT_MINUTES,
  formatClockTime,
  formatDurationMinutes,
  formatElapsedSeconds,
  getScopedAttendanceMembers,
  summarizeAttendanceMonth,
} from '../utils/attendance';

export default function DashboardView({
  currentUser,
  users = [],
  visibleUserIds = [],
  tasks,
  attendance = [],
  categories,
  companies,
  projects = [],
  onToggleTaskDone,
  onEditTask,
  onOpenNewTask,
  onNavigateTasks,
  onNavigateAttendance,
}) {
  const todayStr = getTodayStr();
  const total = tasks.length;
  const doneCount = tasks.filter((t) => t.status === 'done').length;
  const inProgressCount = tasks.filter((t) => t.status === 'in_progress').length;
  const dueTodayTasks = tasks.filter((t) => isDueToday(t));
  const assignedTodayTasks = tasks.filter((t) => isAssignedToday(t));
  const overdueTasks = tasks.filter((t) => isOverdue(t));
  const completionRate = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  const focusMap = new Map();
  [...overdueTasks, ...dueTodayTasks, ...assignedTodayTasks].forEach((t) => {
    if (!focusMap.has(t.id)) focusMap.set(t.id, t);
  });
  const focusTasks = Array.from(focusMap.values())
    .sort((a, b) => {
      if (a.status === 'done' && b.status !== 'done') return 1;
      if (a.status !== 'done' && b.status === 'done') return -1;
      return (PRIORITY_META[b.priority]?.weight || 0) - (PRIORITY_META[a.priority]?.weight || 0);
    })
    .slice(0, 7);

  const upcomingDays = getUpcomingDays(7).map((day) => {
    const dueCount = tasks.filter((t) => t.dueDate === day.dateStr && t.status !== 'done').length;
    const assignedCount = tasks.filter((t) => t.assignedDate === day.dateStr && t.status !== 'done').length;
    const completedOnDay = tasks.filter((t) => t.dueDate === day.dateStr && t.status === 'done').length;
    return { ...day, dueCount, assignedCount, completedOnDay };
  });
  const maxDayLoad = Math.max(1, ...upcomingDays.map((d) => Math.max(d.dueCount + d.completedOnDay, d.assignedCount)));

  const companyStats = companies
    .map((item) => {
      const itemTasks = tasks.filter((t) => t.companyId === item.id);
      const itemDone = itemTasks.filter((t) => t.status === 'done').length;
      const pct = itemTasks.length > 0 ? Math.round((itemDone / itemTasks.length) * 100) : 0;
      return { ...item, total: itemTasks.length, done: itemDone, open: itemTasks.length - itemDone, pct };
    })
    .sort((a, b) => b.total - a.total);

  const standalonePocTasks = tasks.filter((t) => !t.companyId);

  const categoryStats = categories
    .map((cat) => {
      const catTasks = tasks.filter((t) => t.categoryId === cat.id);
      const catOpen = catTasks.filter((t) => t.status !== 'done').length;
      return { ...cat, total: catTasks.length, open: catOpen };
    })
    .sort((a, b) => b.total - a.total);

  const visibleSet = new Set(visibleUserIds);
  const teamStats = users
    .filter((u) => visibleSet.has(u.id))
    .map((u) => {
      const uTasks = tasks.filter((t) => t.assigneeId === u.id);
      const uDone = uTasks.filter((t) => t.status === 'done').length;
      const uOverdue = uTasks.filter((t) => isOverdue(t)).length;
      const pct = uTasks.length > 0 ? Math.round((uDone / uTasks.length) * 100) : 0;
      return { ...u, total: uTasks.length, done: uDone, open: uTasks.length - uDone, overdue: uOverdue, pct };
    })
    .sort((a, b) => b.open - a.open);

  const catLookup = Object.fromEntries(categories.map((c) => [c.id, c]));
  const compLookup = Object.fromEntries(companies.map((c) => [c.id, c]));
  const projLookup = Object.fromEntries(projects.map((p) => [p.id, p]));
  const userLookup = Object.fromEntries(users.map((u) => [u.id, u]));

  const circumference = 2 * Math.PI * 26;
  const strokeDashoffset = circumference - (completionRate / 100) * circumference;
  const roleMeta = ROLE_META[currentUser?.role] || ROLE_META.video_editor;

  // Attendance Overview calculations (scoped identically to AttendanceView)
  const canManageAttendance = currentUser?.role === 'admin' || currentUser?.role === 'team_leader';
  const currentMonthPrefix = todayStr.slice(0, 7);
  const attendanceMembers = useMemo(
    () => getScopedAttendanceMembers(users, currentUser),
    [users, currentUser]
  );
  const attendanceAllowedIds = useMemo(
    () => new Set(attendanceMembers.map((m) => m.id)),
    [attendanceMembers]
  );

  const todayAttendanceMap = useMemo(() => {
    const map = new Map();
    attendance.forEach((rec) => {
      if (rec.date === todayStr && attendanceAllowedIds.has(rec.userId)) {
        map.set(rec.userId, rec);
      }
    });
    return map;
  }, [attendance, todayStr, attendanceAllowedIds]);

  const todaySelfAttendance = todayAttendanceMap.get(currentUser?.id) || null;
  const isPunchedIn = Boolean(todaySelfAttendance?.punchIn && !todaySelfAttendance?.punchOut);
  const isShiftDone = Boolean(todaySelfAttendance?.punchIn && todaySelfAttendance?.punchOut);

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!isPunchedIn) return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isPunchedIn]);

  const selfWorkedMinutes = isPunchedIn
    ? Math.max(0, Math.floor((nowMs - new Date(todaySelfAttendance.punchIn).getTime()) / 60000))
    : Number(todaySelfAttendance?.workedMinutes || 0);
  const shiftProgressPct = Math.min(100, Math.round((selfWorkedMinutes / REQUIRED_SHIFT_MINUTES) * 100));

  const selfMonthSummary = useMemo(
    () =>
      summarizeAttendanceMonth(
        attendance,
        currentMonthPrefix,
        currentUser?.id ? new Set([currentUser.id]) : null,
        todayStr,
        nowMs
      ),
    [attendance, currentMonthPrefix, currentUser?.id, todayStr, nowMs]
  );

  const teamMonthSummary = useMemo(
    () =>
      summarizeAttendanceMonth(attendance, currentMonthPrefix, attendanceAllowedIds, todayStr, nowMs),
    [attendance, currentMonthPrefix, attendanceAllowedIds, todayStr, nowMs]
  );

  const todayTeamCounts = useMemo(() => {
    const counts = { P: 0, WFH: 0, HD: 0, CL: 0, SL: 0, OT: 0, MISSED: 0, unmarked: 0 };
    attendanceMembers.forEach((m) => {
      const rec = todayAttendanceMap.get(m.id);
      if (!rec) counts.unmarked += 1;
      else if (counts[rec.code] !== undefined) counts[rec.code] += 1;
    });
    return counts;
  }, [attendanceMembers, todayAttendanceMap]);

  const recentSelfLogs = useMemo(
    () =>
      attendance
        .filter((rec) => rec.userId === currentUser?.id)
        .sort((a, b) => String(b.date).localeCompare(String(a.date)))
        .slice(0, 3),
    [attendance, currentUser?.id]
  );

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Gradient Hero Welcome Banner */}
      <div className="rounded-2xl theme-hero-gradient text-white p-5 sm:p-6 shadow-md relative overflow-hidden">
        <div className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-[#b8233e]/25 blur-3xl" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-white/75 mb-1">
              <span>FE TeamPulse</span>
              <span>/</span>
              <span className="text-[#ffdb2e]">Overview</span>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-display text-2xl font-extrabold text-white tracking-tight leading-tight">
                Welcome, {currentUser?.name?.split(' ')[0] || 'Team'}
              </h1>
              <span className="rounded-full bg-white/15 border border-white/25 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                {roleMeta.label}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-white/80 mt-1">
              {currentUser?.role === 'admin'
                ? 'Organization-wide Company, POC & Project execution across all team members.'
                : currentUser?.role === 'team_leader'
                ? `${currentUser?.teamName ? `${currentUser.teamName} team` : 'Your team'} — tracking ${teamStats.length} member${teamStats.length === 1 ? '' : 's'} across Companies & POCs.`
                : 'Your assigned Company & POC video deliverables, priorities, and deadlines.'}
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => onNavigateTasks({ tab: 'today' })}
              className="inline-flex items-center justify-center h-9 rounded-xl px-4 text-xs font-semibold bg-white/12 hover:bg-white/20 border border-white/25 text-white transition-all cursor-pointer"
            >
              View Today ({dueTodayTasks.filter((t) => t.status !== 'done').length})
            </button>
            <button
              onClick={() => onOpenNewTask({ assignedDate: todayStr, dueDate: todayStr })}
              className="inline-flex items-center justify-center gap-1.5 h-9 rounded-xl px-4 text-xs font-bold bg-white text-[#18215e] hover:bg-white/90 shadow-sm transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Quick Add Today
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="ui-card-interactive p-5 flex items-center justify-between relative overflow-hidden">
          
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Completion Rate
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">{completionRate}%</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {doneCount}/{total} tasks
              </span>
            </div>
            <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              All changes saved
            </p>
          </div>
          <div className="relative h-16 w-16 shrink-0">
            <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                strokeWidth="6"
                className="stroke-slate-100 dark:stroke-slate-800"
              />
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="stroke-indigo-600 dark:stroke-indigo-500 transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <CheckCircle2 className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            </div>
          </div>
        </div>

        <button
          onClick={() => onNavigateTasks({ tab: 'today' })}
          className="text-left ui-card-interactive p-5 hover:border-amber-300 dark:hover:border-amber-700/80 cursor-pointer group relative overflow-hidden"
        >
          
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Due Today
            </p>
            <span className="rounded-xl bg-amber-500/12 p-2 text-amber-600 dark:text-amber-400">
              <CalendarCheck className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
              {dueTodayTasks.filter((t) => t.status !== 'done').length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              ({assignedTodayTasks.filter((t) => t.status !== 'done').length} assigned today)
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
            Open today&apos;s queue <ArrowRight className="h-3 w-3" />
          </p>
        </button>

        <button
          onClick={() => onNavigateTasks({ status: 'in_progress' })}
          className="text-left ui-card-interactive p-5 hover:border-indigo-300 dark:hover:border-indigo-700 cursor-pointer group relative overflow-hidden"
        >
          
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              In Progress
            </p>
            <span className="rounded-xl bg-indigo-500/12 p-2 text-indigo-600 dark:text-indigo-400">
              <Flame className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">{inProgressCount}</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">active tasks</span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
            Filter active items <ArrowRight className="h-3 w-3" />
          </p>
        </button>

        <button
          onClick={() => onNavigateTasks({ tab: 'overdue' })}
          className="text-left ui-card-interactive p-5 hover:border-rose-300 dark:hover:border-rose-700 cursor-pointer group relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Overdue
            </p>
            <span
              className={`rounded-xl p-2 ${
                overdueTasks.length > 0
                  ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                  : 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`font-display text-3xl font-bold tabular-nums ${
                overdueTasks.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'
              }`}
            >
              {overdueTasks.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {overdueTasks.length === 0 ? 'All caught up!' : 'need attention'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 group-hover:text-rose-600 dark:group-hover:text-rose-400">
            Review overdue <ArrowRight className="h-3 w-3" />
          </p>
        </button>
      </div>

      {/* Attendance Overview Sections */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* My Shift Today & Monthly Summary */}
        <div className="ui-card p-4 flex flex-col justify-between space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                  isPunchedIn
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : isShiftDone
                    ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300'
                }`}
              >
                <Timer className={`h-4 w-4 ${isPunchedIn ? 'animate-pulse' : ''}`} />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white leading-tight">
                  My Shift Today
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Target: 8h 30m · {shiftProgressPct}%
                </p>
              </div>
            </div>
            {isPunchedIn ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 border border-emerald-500/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
                Active
              </span>
            ) : todaySelfAttendance?.code ? (
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                  ATTENDANCE_META[todaySelfAttendance.code]?.badge || ''
                }`}
              >
                {todaySelfAttendance.code}
              </span>
            ) : (
              <span className="rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                Not In
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-2.5 py-1.5">
              <span className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400">Login</span>
              <span className="font-display text-xs font-bold text-slate-900 dark:text-white tabular-nums block">
                {formatClockTime(todaySelfAttendance?.punchIn)}
              </span>
            </div>
            <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-2.5 py-1.5">
              <span className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400">Logout</span>
              <span className="font-display text-xs font-bold text-slate-900 dark:text-white tabular-nums block">
                {formatClockTime(todaySelfAttendance?.punchOut)}
              </span>
            </div>
            <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-2.5 py-1.5">
              <span className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                {isPunchedIn ? 'Elapsed' : 'Worked'}
              </span>
              <span className="font-display text-xs font-bold text-indigo-600 dark:text-indigo-400 tabular-nums block">
                {isPunchedIn
                  ? formatElapsedSeconds(todaySelfAttendance.punchIn, nowMs)
                  : selfWorkedMinutes > 0
                  ? formatDurationMinutes(selfWorkedMinutes)
                  : '—'}
              </span>
            </div>
          </div>

          <div className="h-1 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                shiftProgressPct >= 100 ? 'bg-emerald-500' : 'theme-hero-gradient'
              }`}
              style={{ width: `${Math.max(todaySelfAttendance?.punchIn ? 4 : 0, shiftProgressPct)}%` }}
            />
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">
              <strong className="text-slate-800 dark:text-slate-200">{selfMonthSummary.P + selfMonthSummary.WFH}</strong> Work ·{' '}
              <strong className="text-slate-800 dark:text-slate-200">{selfMonthSummary.CL + selfMonthSummary.SL}</strong> Leave ·{' '}
              <strong className="text-orange-600 dark:text-orange-400">{selfMonthSummary.MISSED}</strong> Missed
            </span>
            {onNavigateAttendance && (
              <button
                type="button"
                onClick={onNavigateAttendance}
                className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
              >
                Shift Clock <ArrowRight className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Team Attendance Snapshot (Admin / Team Leader) or Compact Monthly Attendance */}
        <div className="xl:col-span-2 ui-card p-4 flex flex-col justify-between space-y-2.5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <CalendarCheck2 className="h-4 w-4 text-indigo-500 shrink-0" />
              <div className="flex items-baseline gap-2 flex-wrap">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white leading-tight">
                  {canManageAttendance ? 'Team Attendance Today' : 'My Monthly Attendance'}
                </h2>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {canManageAttendance
                    ? `${attendanceMembers.length - todayTeamCounts.unmarked}/${attendanceMembers.length} logged today · ${formatDurationMinutes(teamMonthSummary.workedMinutes)} (${currentMonthPrefix})`
                    : `${currentMonthPrefix} · ${formatDurationMinutes(selfMonthSummary.workedMinutes)} worked · ${selfMonthSummary.otHours}h OT`}
                </span>
              </div>
            </div>
            {onNavigateAttendance && (
              <button
                type="button"
                onClick={onNavigateAttendance}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
              >
                {canManageAttendance ? 'Manage' : 'Open'} <ArrowRight className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {ATTENDANCE_CODES.map((code) => {
              const meta = ATTENDANCE_META[code];
              const count = canManageAttendance ? todayTeamCounts[code] : selfMonthSummary[code];
              return (
                <span
                  key={code}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${meta.badge}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                  {code}: {count}
                </span>
              );
            })}
            {canManageAttendance && (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                Unmarked: {todayTeamCounts.unmarked}
              </span>
            )}
          </div>

          {canManageAttendance ? (
            attendanceMembers.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">No team members in scope.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-36 overflow-y-auto pr-1">
                {attendanceMembers.map((member) => {
                  const rec = todayAttendanceMap.get(member.id);
                  const meta = rec ? ATTENDANCE_META[rec.code] : null;
                  const activeNow = Boolean(rec?.punchIn && !rec?.punchOut);
                  const liveMins = activeNow
                    ? Math.max(0, Math.floor((nowMs - new Date(rec.punchIn).getTime()) / 60000))
                    : Number(rec?.workedMinutes || 0);
                  return (
                    <div key={member.id} className="py-1.5 flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-6 w-6 rounded-full text-white text-[9px] font-bold flex items-center justify-center shrink-0"
                          style={{ backgroundColor: member.avatarColor || '#2a3693' }}
                        >
                          {getInitials(member.name)}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white truncate">{member.name}</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                          {rec?.punchIn
                            ? `· In ${formatClockTime(rec.punchIn)}${activeNow ? ' (Active)' : ` – ${formatClockTime(rec.punchOut)}`}${
                                liveMins > 0 ? ` · ${formatDurationMinutes(liveMins)}` : ''
                              }`
                            : rec
                            ? `· ${rec.notes || meta?.label || 'Logged'}`
                            : '· Not punched in'}
                        </span>
                      </div>
                      {meta ? (
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold shrink-0 ${meta.badge}`}>
                          {rec.code}
                        </span>
                      ) : (
                        <span className="rounded-full border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[10px] font-medium text-slate-400 shrink-0">
                          Unmarked
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          ) : recentSelfLogs.length === 0 ? (
            <p className="text-xs text-slate-400 py-3 text-center">No attendance entries logged this month yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentSelfLogs.map((rec) => {
                const meta = ATTENDANCE_META[rec.code];
                const activeNow = Boolean(rec.punchIn && !rec.punchOut && rec.date === todayStr);
                return (
                  <div key={rec.id} className="py-1.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">{rec.date}</span>
                      {meta && (
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.badge}`}>
                          {rec.code} · {meta.label}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {rec.punchIn
                        ? `${formatClockTime(rec.punchIn)} – ${
                            activeNow ? 'Active' : formatClockTime(rec.punchOut)
                          }${rec.workedMinutes > 0 ? ` (${formatDurationMinutes(rec.workedMinutes)})` : ''}`
                        : rec.notes || 'Manual / Leave log'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Main Analytics + Focus Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 ui-card p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Today&apos;s Focus &amp; Urgent Attention
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tasks overdue, due today, or assigned for today
              </p>
            </div>
            <button
              onClick={() => onNavigateTasks({ tab: 'all' })}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              All Tasks <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {focusTasks.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-500 mb-2" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Clear runway for today!</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Add a task or schedule items for today to see them here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {focusTasks.map((task) => {
                const cat = catLookup[task.categoryId];
                const comp = compLookup[task.companyId];
                const proj = projLookup[task.projectId];
                const assignee = userLookup[task.assigneeId];
                const overdue = isOverdue(task);
                const done = task.status === 'done';

                return (
                  <div
                    key={task.id}
                    className="py-3 flex items-center justify-between gap-3 group hover:bg-slate-50/70 dark:hover:bg-slate-800/40 -mx-2 px-2 rounded-xl transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        onClick={() => onToggleTaskDone(task)}
                        className="mt-0.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer shrink-0"
                        title={done ? 'Mark incomplete' : 'Mark complete'}
                      >
                        {done ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                        ) : task.status === 'in_progress' ? (
                          <PlayCircle className="h-5 w-5 text-indigo-500" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <button
                          onClick={() => onEditTask(task)}
                          className={`text-left text-sm font-medium truncate block max-w-full cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-400 ${
                            done
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </button>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          {assignee && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-200">
                              <span
                                className="h-3.5 w-3.5 rounded-full text-white text-[8px] flex items-center justify-center"
                                style={{ backgroundColor: assignee.avatarColor || '#6366f1' }}
                              >
                                {getInitials(assignee.name)}
                              </span>
                              {assignee.name}
                            </span>
                          )}
                          {cat && (
                            <span
                              className="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                              style={{ backgroundColor: `${cat.color}18`, color: cat.color }}
                            >
                              {cat.name}
                            </span>
                          )}
                          {comp ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: comp.color }} />
                              {comp.name}
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              Standalone POC
                            </span>
                          )}
                          {proj && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 text-[10px] font-medium">
                              <FolderKanban className="h-2.5 w-2.5" />
                              {proj.name}
                            </span>
                          )}
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Assigned: {getRelativeDateLabel(task.assignedDate)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="hidden sm:inline-flex">
                        <PriorityIcon priority={task.priority} withLabel />
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          overdue
                            ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Due {getRelativeDateLabel(task.dueDate)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 7-Day Workload Forecast */}
        <div className="ui-card p-5 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              7-Day Workload Forecast
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Upcoming due &amp; assigned tasks</p>
          </div>

          <div className="my-6 grid grid-cols-7 gap-2 items-end h-40">
            {upcomingDays.map((day) => {
              const openHeight = Math.round((day.dueCount / maxDayLoad) * 100);
              const assignedHeight = Math.round((day.assignedCount / maxDayLoad) * 100);
              return (
                <div key={day.dateStr} className="flex flex-col items-center h-full justify-end gap-1.5">
                  <div className="w-full flex items-end justify-center gap-1 h-28">
                    <div
                      title={`${day.assignedCount} assigned on ${day.shortDate}`}
                      className="w-2.5 rounded-t-md bg-sky-400/75 dark:bg-sky-500/70 transition-all duration-300"
                      style={{ height: `${Math.max(day.assignedCount > 0 ? 12 : 4, assignedHeight)}%` }}
                    />
                    <div
                      title={`${day.dueCount} due on ${day.shortDate}`}
                      className="w-2.5 rounded-t-md bg-gradient-to-t from-[#243391] to-[#b8233e] dark:from-[#5d6de0] dark:to-[#e3405c] transition-all duration-300"
                      style={{ height: `${Math.max(day.dueCount > 0 ? 12 : 4, openHeight)}%` }}
                    />
                  </div>
                  <div className="text-center">
                    <div
                      className={`text-[11px] font-semibold ${
                        day.label === 'Today'
                          ? 'text-indigo-600 dark:text-indigo-400'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {day.label}
                    </div>
                    <div className="text-[10px] text-slate-400">{day.dueCount}d</div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-sky-400/80" /> Assigned
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-gradient-to-tr from-[#243391] to-[#e3405c]" /> Due Date
            </span>
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {tasks.filter((t) => t.status !== 'done').length} open total
            </span>
          </div>
        </div>
      </div>

      {/* Team Workload, Company & Category Breakdowns (No FL, No Personal!) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {/* Team Workload */}
        <div className="ui-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-indigo-500" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Team Workload
              </h2>
            </div>
            <span className="text-xs text-slate-400">{teamStats.length} in scope</span>
          </div>
          <div className="space-y-3">
            {teamStats.map((member) => {
              const mRole = ROLE_META[member.role] || ROLE_META.video_editor;
              return (
                <button
                  key={member.id}
                  onClick={() => onNavigateTasks({ assigneeId: member.id })}
                  className="w-full text-left group cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 min-w-0">
                      <span
                        className="h-5 w-5 rounded-full text-white text-[9px] font-bold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: member.avatarColor || '#6366f1' }}
                      >
                        {getInitials(member.name)}
                      </span>
                      <span className="truncate">{member.name}</span>
                      <span className="text-[10px] font-normal text-slate-400">({mRole.label})</span>
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 shrink-0">
                      {member.done}/{member.total}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(member.total > 0 ? 8 : 0, member.pct)}%`,
                        backgroundColor: member.avatarColor || '#6366f1',
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Companies */}
        <div className="ui-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-blue-500" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Companies
              </h2>
            </div>
            <span className="text-xs text-slate-400">{companies.length} companies</span>
          </div>
          <div className="space-y-3">
            {companyStats.map((comp) => (
              <button
                key={comp.id}
                onClick={() => onNavigateTasks({ companyId: comp.id })}
                className="w-full text-left group cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: comp.color }} />
                    {comp.name}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {comp.done}/{comp.total}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(comp.total > 0 ? 8 : 0, comp.pct)}%`,
                      backgroundColor: comp.color,
                    }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Categories (Company & POC) + Standalone POC */}
        <div className="ui-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Tags className="h-4 w-4 text-emerald-500" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Company &amp; POC
                </h2>
              </div>
              <span className="text-xs text-slate-400">{categories.length} categories</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {categoryStats.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => onNavigateTasks({ categoryId: cat.id })}
                  className="text-left rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 p-3 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: cat.color }}>
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                      {cat.name}
                    </span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white">{cat.total}</span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{cat.open} open</span>
                    <span>{cat.total - cat.open} done</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={() => onNavigateTasks({ companyId: '__standalone_poc__' })}
            className="mt-4 w-full flex items-center justify-between rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5 text-xs hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors cursor-pointer"
          >
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Standalone POC (No Company)
            </span>
            <span className="font-bold text-slate-900 dark:text-white">{standalonePocTasks.length}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
