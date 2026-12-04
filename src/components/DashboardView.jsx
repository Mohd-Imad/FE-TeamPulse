import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Flame,
  ArrowRight,
  CalendarCheck,
  Building2,
  Tags,
  Plus,
  Circle,
  PlayCircle,
  FolderKanban,
  Users,
} from 'lucide-react';
import {
  getTodayStr,
  getUpcomingDays,
  isOverdue,
  isDueToday,
  isAssignedToday,
  getRelativeDateLabel,
} from '../utils/date';
import { PRIORITY_META, ROLE_META, getInitials } from '../utils/constants';

export default function DashboardView({
  currentUser,
  users = [],
  visibleUserIds = [],
  tasks,
  categories,
  companies,
  projects = [],
  onToggleTaskDone,
  onEditTask,
  onOpenNewTask,
  onNavigateTasks,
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

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Welcome, {currentUser?.name?.split(' ')[0] || 'Team'}
            </h1>
            <span className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${roleMeta.badge}`}>
              {roleMeta.label}
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {currentUser?.role === 'admin'
              ? 'Organization-wide Company, POC & Project execution across all team members.'
              : currentUser?.role === 'video_editor'
              ? 'Your assigned Company & POC video deliverables, priorities, and deadlines.'
              : `Hierarchy scope: tracking ${teamStats.length} team member${teamStats.length === 1 ? '' : 's'} across Companies & POCs.`}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => onNavigateTasks({ tab: 'today' })}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            View Today ({dueTodayTasks.filter((t) => t.status !== 'done').length})
          </button>
          <button
            onClick={() => onOpenNewTask({ assignedDate: todayStr, dueDate: todayStr })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-600/20 transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Quick Add Today
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="ui-card-interactive p-5 flex items-center justify-between relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Completion Rate
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-slate-900 dark:text-white">{completionRate}%</span>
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
          <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-amber-400 to-orange-500 opacity-80" />
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Due Today
            </p>
            <span className="rounded-xl bg-amber-500/12 p-2 text-amber-600 dark:text-amber-400">
              <CalendarCheck className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 dark:text-white">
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
          <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-indigo-500 to-cyan-500 opacity-80" />
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              In Progress
            </p>
            <span className="rounded-xl bg-indigo-500/12 p-2 text-indigo-600 dark:text-indigo-400">
              <Flame className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 dark:text-white">{inProgressCount}</span>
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
          <div
            className={`absolute inset-x-0 top-0 h-0.5 ${
              overdueTasks.length > 0
                ? 'bg-gradient-to-r from-rose-500 to-pink-500'
                : 'bg-gradient-to-r from-emerald-400 to-teal-500'
            } opacity-80`}
          />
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
              className={`text-3xl font-bold ${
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
                const prio = PRIORITY_META[task.priority] || PRIORITY_META.medium;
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
                      <span
                        className={`hidden sm:inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${prio.badge}`}
                      >
                        {prio.label}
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
                      className="w-2.5 rounded-t-md bg-indigo-600 dark:bg-indigo-500 transition-all duration-300"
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
              <span className="h-2.5 w-2.5 rounded-xs bg-indigo-600" /> Due Date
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
                        className="h-5 w-5 rounded-md text-white text-[9px] font-bold flex items-center justify-center shrink-0"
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
