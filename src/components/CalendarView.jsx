import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar as CalendarIcon,
  Clock,
  CheckCircle2,
  Circle,
  FolderKanban,
  Users,
} from 'lucide-react';
import { Breadcrumb } from './PageHeader';
import { PriorityIcon } from './JiraIcons';
import { getMonthGrid, getTodayStr, formatShortDate, formatWeekdayLong } from '../utils/date';
import { ROLE_META, getInitials } from '../utils/constants';
import SelectDropdown from './SelectDropdown';

export default function CalendarView({
  users = [],
  visibleUserIds = [],
  tasks,
  categories,
  companies,
  projects = [],
  onEditTask,
  onToggleTaskDone,
  onOpenNewTask,
}) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(getTodayStr());
  const [dateMode, setDateMode] = useState('due');
  const [assigneeFilter, setAssigneeFilter] = useState('');

  const catLookup = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);
  const compLookup = useMemo(() => Object.fromEntries(companies.map((c) => [c.id, c])), [companies]);
  const projLookup = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p])), [projects]);
  const userLookup = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);

  const visibleSet = useMemo(() => new Set(visibleUserIds), [visibleUserIds]);
  const filterableUsers = useMemo(() => users.filter((u) => visibleSet.has(u.id)), [users, visibleSet]);

  const cells = useMemo(() => getMonthGrid(year, month), [year, month]);
  const todayStr = getTodayStr();

  const tasksByDate = useMemo(() => {
    const map = {};
    const add = (dateStr, task, kind) => {
      if (!dateStr) return;
      if (!map[dateStr]) map[dateStr] = [];
      const existing = map[dateStr].find((item) => item.task.id === task.id);
      if (existing) {
        existing.kinds.push(kind);
      } else {
        map[dateStr].push({ task, kinds: [kind] });
      }
    };

    tasks.forEach((task) => {
      if (assigneeFilter && task.assigneeId !== assigneeFilter) return;
      if (dateMode === 'due' || dateMode === 'both') add(task.dueDate, task, 'due');
      if (dateMode === 'assigned' || dateMode === 'both') add(task.assignedDate, task, 'assigned');
    });
    return map;
  }, [tasks, dateMode, assigneeFilter]);

  const selectedEntries = tasksByDate[selectedDate] || [];

  function prevMonth() {
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  }

  const monthTitle = new Date(year, month, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const memberFilterOptions = [
    { value: '', label: 'All Visible Members' },
    ...filterableUsers.map((u) => ({
      value: u.id,
      label: u.name,
      badge: ROLE_META[u.role]?.label || u.role,
      badgeClass: ROLE_META[u.role]?.badge,
      avatar: { name: u.name, color: u.avatarColor || '#6366f1' },
    })),
  ];

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Breadcrumb crumbs={['Calendar']} />
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
            Calendar
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Visualize team assigned dates and deadlines across Companies &amp; POCs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filterableUsers.length > 1 && (
            <SelectDropdown
              size="sm"
              clearable
              activeHighlight
              icon={Users}
              value={assigneeFilter}
              onChange={setAssigneeFilter}
              options={memberFilterOptions}
              ariaLabel="Filter schedule by member"
              triggerClassName="min-w-48"
            />
          )}

          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 p-1 text-xs">
            {[
              { id: 'due', label: 'Due Date' },
              { id: 'assigned', label: 'Assigned Date' },
              { id: 'both', label: 'Both Dates' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setDateMode(m.id)}
                className={`rounded-lg h-7 px-3 font-semibold transition-all cursor-pointer ${
                  dateMode === m.id
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 ui-card p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {monthTitle.split(' ')[0]}{' '}
              <span className="font-semibold text-slate-400 dark:text-slate-500">{monthTitle.split(' ')[1]}</span>
            </h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const d = new Date();
                  setYear(d.getFullYear());
                  setMonth(d.getMonth());
                  setSelectedDate(todayStr);
                }}
                className="ui-btn-secondary px-3 py-1.5"
              >
                Today
              </button>
              <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xs">
                <button onClick={prevMonth} aria-label="Previous month" className="ui-icon-btn rounded-r-none">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="h-5 w-px bg-slate-200 dark:bg-slate-700" />
                <button onClick={nextMonth} aria-label="Next month" className="ui-icon-btn rounded-l-none">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 pb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => (
              <div
                key={d}
                className={`px-2 text-[11px] font-semibold uppercase tracking-wider ${
                  i === 0 || i === 6 ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((cell, idx) => {
              const items = tasksByDate[cell.dateStr] || [];
              const isToday = cell.dateStr === todayStr;
              const isSelected = cell.dateStr === selectedDate;
              const isWeekend = idx % 7 === 0 || idx % 7 === 6;

              return (
                <button
                  key={cell.dateStr}
                  onClick={() => setSelectedDate(cell.dateStr)}
                  className={`group min-h-20 sm:min-h-26 rounded-xl border p-1.5 text-left flex flex-col transition-all cursor-pointer ${
                    isSelected
                      ? 'border-indigo-400 dark:border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10 ring-2 ring-indigo-500/15'
                      : !cell.inCurrentMonth
                      ? 'border-transparent bg-slate-50/60 dark:bg-slate-800/20'
                      : isWeekend
                      ? 'border-slate-200/60 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 hover:border-slate-300 dark:hover:border-slate-700'
                      : 'border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-2xs'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`inline-flex h-6 min-w-6 px-1 items-center justify-center rounded-lg text-xs font-semibold tabular-nums ${
                        isToday
                          ? 'bg-indigo-600 text-white'
                          : !cell.inCurrentMonth
                          ? 'text-slate-300 dark:text-slate-600'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>
                    {items.length > 0 && (
                      <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                        {items.length}
                      </span>
                    )}
                  </div>

                  <div className={`space-y-1 w-full mt-1.5 ${!cell.inCurrentMonth ? 'opacity-50' : ''}`}>
                    {items.slice(0, 2).map(({ task, kinds }) => {
                      const comp = compLookup[task.companyId];
                      return (
                        <div
                          key={task.id}
                          className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium leading-4 ${
                            task.status === 'done'
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                              : kinds.includes('due')
                              ? 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                              : 'bg-sky-500/10 text-sky-700 dark:text-sky-300'
                          }`}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: comp?.color || '#10b981' }}
                          />
                          <span className={`truncate ${task.status === 'done' ? 'line-through' : ''}`}>{task.title}</span>
                        </div>
                      );
                    })}
                    {items.length > 2 && (
                      <div className="text-[10px] font-semibold text-slate-400 group-hover:text-indigo-500 px-1.5">
                        +{items.length - 2} more
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Date Agenda Drawer */}
        <div className="ui-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  {selectedDate === todayStr ? 'Today' : formatWeekdayLong(selectedDate)}
                </p>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {formatShortDate(selectedDate)}
                  <span className="ml-1.5 text-sm font-semibold text-slate-400">
                    · {selectedEntries.length} {selectedEntries.length === 1 ? 'task' : 'tasks'}
                  </span>
                </h3>
              </div>
              <button
                onClick={() => onOpenNewTask({ assignedDate: selectedDate, dueDate: selectedDate })}
                className="ui-btn-primary px-3 py-1.5"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>

            {selectedEntries.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 py-12 text-center">
                <CalendarIcon className="h-8 w-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  No tasks scheduled on this date.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {selectedEntries.map(({ task, kinds }) => {
                  const cat = catLookup[task.categoryId];
                  const comp = compLookup[task.companyId];
                  const proj = projLookup[task.projectId];
                  const assignee = userLookup[task.assigneeId];
                  const done = task.status === 'done';

                  const memberFilterOptions = [
    { value: '', label: 'All Visible Members' },
    ...filterableUsers.map((u) => ({
      value: u.id,
      label: u.name,
      badge: ROLE_META[u.role]?.label || u.role,
      badgeClass: ROLE_META[u.role]?.badge,
      avatar: { name: u.name, color: u.avatarColor || '#6366f1' },
    })),
  ];

  return (
                    <div
                      key={task.id}
                      className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3 space-y-2 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                    >
                      <div className="flex items-start gap-2.5">
                        <button
                          onClick={() => onToggleTaskDone(task)}
                          className="mt-0.5 text-slate-400 hover:text-indigo-600 cursor-pointer shrink-0"
                        >
                          {done ? <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500" /> : <Circle className="h-4.5 w-4.5" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <button
                            onClick={() => onEditTask(task)}
                            className={`text-left text-sm font-semibold block w-full cursor-pointer hover:text-indigo-600 ${
                              done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            {task.title}
                          </button>

                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {assignee && (
                              <span className="inline-flex items-center gap-1 rounded bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-200">
                                <span
                                  className="h-3 w-3 rounded-full text-white text-[7px] flex items-center justify-center"
                                  style={{ backgroundColor: assignee.avatarColor || '#6366f1' }}
                                >
                                  {getInitials(assignee.name)}
                                </span>
                                {assignee.name}
                              </span>
                            )}
                            {kinds.map((k) => (
                              <span
                                key={k}
                                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                  k === 'due'
                                    ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                                    : 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                                }`}
                              >
                                {k === 'due' ? <CalendarIcon className="h-2.5 w-2.5" /> : <Clock className="h-2.5 w-2.5" />}
                                {k === 'due' ? 'Due Date' : 'Assigned'}
                              </span>
                            ))}
                            <PriorityIcon priority={task.priority} className="h-3.5 w-3.5" />
                            {comp ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: comp.color }} />
                                {comp.name}
                              </span>
                            ) : (
                              <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                                Standalone POC
                              </span>
                            )}
                            {proj && (
                              <span className="inline-flex items-center gap-1 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 text-[10px] font-medium">
                                <FolderKanban className="h-2.5 w-2.5" />
                                {proj.name}
                              </span>
                            )}
                            {cat && (
                              <span className="text-[10px] font-semibold" style={{ color: cat.color }}>
                                • {cat.name}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-4 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-indigo-500/40" /> Due Date
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-sky-500/40" /> Assigned Date
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
