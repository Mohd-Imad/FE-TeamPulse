import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  LayoutList,
  Kanban,
  Filter,
  Calendar,
  Clock,
  CheckCircle2,
  Circle,
  PlayCircle,
  Pencil,
  Trash2,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  ListChecks,
  FolderKanban,
  Building2,
  Tags,
  User,
  Flag,
  ArrowUpDown,
} from 'lucide-react';
import { getTodayStr, getRelativeDateLabel, isOverdue, isDueToday, isAssignedToday } from '../utils/date';
import { PRIORITY_META, STATUS_META, ROLE_META, getInitials } from '../utils/constants';
import SelectDropdown from './SelectDropdown';

const TABS = [
  { id: 'all', label: 'All Tasks' },
  { id: 'today', label: 'Due Today' },
  { id: 'assigned_today', label: 'Assigned Today' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'completed', label: 'Completed' },
];

const SCOPES = [
  { id: 'all', label: 'All Visible' },
  { id: 'mine', label: 'Assigned to Me' },
  { id: 'created', label: 'Delegated by Me' },
  { id: 'team', label: 'Team Subordinate' },
];

export default function TasksView({
  currentUser,
  users = [],
  visibleUserIds = [],
  tasks,
  categories,
  companies,
  projects = [],
  filters,
  onChangeFilters,
  onResetFilters,
  onToggleTaskDone,
  onUpdateTask,
  onEditTask,
  onDeleteTask,
  onOpenNewTask,
}) {
  const [viewMode, setViewMode] = useState('list');
  const [expandedSubtasks, setExpandedSubtasks] = useState({});
  const [showFilters, setShowFilters] = useState(false);

  const catLookup = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);
  const compLookup = useMemo(() => Object.fromEntries(companies.map((c) => [c.id, c])), [companies]);
  const projLookup = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p])), [projects]);
  const userLookup = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);

  const visibleSet = useMemo(() => new Set(visibleUserIds), [visibleUserIds]);
  const filterableUsers = useMemo(
    () => users.filter((u) => visibleSet.has(u.id)),
    [users, visibleSet]
  );

  const filterableProjects = useMemo(() => {
    if (!filters.companyId || filters.companyId === '__standalone_poc__') return projects;
    return projects.filter((p) => p.companyId === filters.companyId);
  }, [projects, filters.companyId]);

  const isSupervisor = ['admin', 'manager', 'team_leader'].includes(currentUser?.role);
  const today = getTodayStr();

  const filteredTasks = useMemo(() => {
    const q = filters.search.trim().toLowerCase();

    return tasks
      .filter((task) => {
        if (filters.scope === 'mine' && task.assigneeId !== currentUser?.id) return false;
        if (filters.scope === 'created' && task.createdBy !== currentUser?.id) return false;
        if (filters.scope === 'team' && task.assigneeId === currentUser?.id) return false;

        if (filters.tab === 'today' && !(isDueToday(task) && task.status !== 'done')) return false;
        if (filters.tab === 'assigned_today' && !(isAssignedToday(task) && task.status !== 'done')) return false;
        if (filters.tab === 'upcoming' && !(task.dueDate > today && task.status !== 'done')) return false;
        if (filters.tab === 'overdue' && !isOverdue(task)) return false;
        if (filters.tab === 'completed' && task.status !== 'done') return false;

        if (filters.categoryId && task.categoryId !== filters.categoryId) return false;
        if (filters.companyId === '__standalone_poc__' && task.companyId) return false;
        if (filters.companyId && filters.companyId !== '__standalone_poc__' && task.companyId !== filters.companyId)
          return false;
        if (filters.projectId && task.projectId !== filters.projectId) return false;
        if (filters.assigneeId && task.assigneeId !== filters.assigneeId) return false;
        if (filters.priority && task.priority !== filters.priority) return false;
        if (filters.status && task.status !== filters.status) return false;
        if (filters.assignedDate && task.assignedDate !== filters.assignedDate) return false;
        if (filters.dueDate && task.dueDate !== filters.dueDate) return false;

        if (q) {
          const catName = catLookup[task.categoryId]?.name?.toLowerCase() || '';
          const compName = compLookup[task.companyId]?.name?.toLowerCase() || '';
          const projName = projLookup[task.projectId]?.name?.toLowerCase() || '';
          const assigneeName = userLookup[task.assigneeId]?.name?.toLowerCase() || '';
          const match =
            task.title.toLowerCase().includes(q) ||
            (task.description || '').toLowerCase().includes(q) ||
            catName.includes(q) ||
            compName.includes(q) ||
            projName.includes(q) ||
            assigneeName.includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (filters.sortBy === 'priority') {
          return (PRIORITY_META[b.priority]?.weight || 0) - (PRIORITY_META[a.priority]?.weight || 0);
        }
        if (filters.sortBy === 'assignedDate') {
          return (a.assignedDate || '9999-12-31').localeCompare(b.assignedDate || '9999-12-31');
        }
        if (filters.sortBy === 'createdAt') {
          return (b.createdAt || '').localeCompare(a.createdAt || '');
        }
        if (a.status === 'done' && b.status !== 'done') return 1;
        if (a.status !== 'done' && b.status === 'done') return -1;
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
      });
  }, [tasks, filters, today, currentUser, catLookup, compLookup, projLookup, userLookup]);

  const tabCounts = useMemo(
    () => ({
      all: tasks.length,
      today: tasks.filter((t) => isDueToday(t) && t.status !== 'done').length,
      assigned_today: tasks.filter((t) => isAssignedToday(t) && t.status !== 'done').length,
      upcoming: tasks.filter((t) => t.dueDate > today && t.status !== 'done').length,
      overdue: tasks.filter((t) => isOverdue(t)).length,
      completed: tasks.filter((t) => t.status === 'done').length,
    }),
    [tasks, today]
  );

  const hasActiveFilters = Boolean(
    filters.scope !== 'all' ||
      filters.search ||
      filters.categoryId ||
      filters.companyId ||
      filters.projectId ||
      filters.assigneeId ||
      filters.priority ||
      filters.status ||
      filters.assignedDate ||
      filters.dueDate
  );

  function toggleSubtaskDrawer(taskId) {
    setExpandedSubtasks((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  }

  async function handleToggleSubtask(task, subId) {
    const updated = (task.subtasks || []).map((s) => (s.id === subId ? { ...s, done: !s.done } : s));
    await onUpdateTask(task.id, { subtasks: updated });
  }

  function renderStatusIcon(task) {
    if (task.status === 'done') return <CheckCircle2 className="h-5 w-5 text-emerald-500" />;
    if (task.status === 'in_progress') return <PlayCircle className="h-5 w-5 text-indigo-500" />;
    return <Circle className="h-5 w-5" />;
  }

  function canDelete(task) {
    if (currentUser?.role === 'admin' || currentUser?.role === 'manager' || currentUser?.role === 'team_leader') {
      return true;
    }
    return task.createdBy === currentUser?.id;
  }

  const companyFilterOptions = [
    { value: '', label: 'All Companies & POCs' },
    { value: '__standalone_poc__', label: 'Standalone POC (No Company)', dotColor: '#10b981' },
    ...companies.map((c) => ({ value: c.id, label: c.name, dotColor: c.color || '#6366f1' })),
  ];

  const categoryFilterOptions = [
    { value: '', label: 'All Categories' },
    ...categories.map((c) => ({ value: c.id, label: c.name, dotColor: c.color || '#6366f1' })),
  ];

  const projectFilterOptions = [
    { value: '', label: 'All Projects' },
    ...filterableProjects.map((p) => {
      const parentName = compLookup[p.companyId]?.name;
      return {
        value: p.id,
        label: parentName && !filters.companyId ? `${p.name} (${parentName})` : p.name,
        dotColor: p.color || '#6366f1',
      };
    }),
  ];

  const assigneeFilterOptions = [
    { value: '', label: 'All Team Members' },
    ...filterableUsers.map((u) => ({
      value: u.id,
      label: u.name,
      badge: ROLE_META[u.role]?.label || u.role,
      badgeClass: ROLE_META[u.role]?.badge,
      avatar: { name: u.name, color: u.avatarColor || '#6366f1' },
    })),
  ];

  const priorityFilterOptions = [
    { value: '', label: 'All Priorities' },
    ...Object.entries(PRIORITY_META).map(([key, meta]) => ({
      value: key,
      label: meta.label,
      dotClass: meta.dot,
    })),
  ];

  const sortOptions = [
    { value: 'dueDate', label: 'Sort: Due Date' },
    { value: 'assignedDate', label: 'Sort: Assigned Date' },
    { value: 'priority', label: 'Sort: Priority' },
    { value: 'createdAt', label: 'Sort: Newest' },
  ];

  const statusPillOptions = Object.entries(STATUS_META).map(([key, meta]) => ({
    value: key,
    label: meta.label,
    dotClass: meta.dot,
  }));

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Team Tasks
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Organize execution by Company, POC, Project, Assignee &amp; Dates.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200/70 dark:border-slate-700">
            <button
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              List
            </button>
            <button
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                viewMode === 'board'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              Board
            </button>
          </div>
          <button
            onClick={() => onOpenNewTask()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-600/20 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Task
          </button>
        </div>
      </div>

      {/* Hierarchy Scope Bar (Supervisors) */}
      {isSupervisor && (
        <div className="flex flex-wrap items-center gap-1.5">
          {SCOPES.map((sc) => {
            const active = (filters.scope || 'all') === sc.id;
            return (
              <button
                key={sc.id}
                onClick={() => onChangeFilters({ scope: sc.id })}
                className={`rounded-lg px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {sc.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Tabs + Search + Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {TABS.map((tab) => {
              const active = filters.tab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => onChangeFilters({ tab: tab.id })}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {tabCounts[tab.id]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => onChangeFilters({ search: e.target.value })}
                placeholder="Search tasks, member, project..."
                className="w-full sm:w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>

            <button
              onClick={() => setShowFilters((s) => !s)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                showFilters || hasActiveFilters
                  ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              Filters
            </button>

            {hasActiveFilters && (
              <button
                onClick={onResetFilters}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                title="Clear all filters"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Filter Bar */}
        {showFilters && (
          <div className="ui-card p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs animate-pop-in">
            <SelectDropdown
              size="sm"
              clearable
              activeHighlight
              icon={Building2}
              value={filters.companyId}
              onChange={(val) => onChangeFilters({ companyId: val, projectId: '' })}
              options={companyFilterOptions}
              ariaLabel="Filter by Company"
              triggerClassName="w-full"
            />

            <SelectDropdown
              size="sm"
              clearable
              activeHighlight
              icon={Tags}
              value={filters.categoryId}
              onChange={(val) => onChangeFilters({ categoryId: val })}
              options={categoryFilterOptions}
              ariaLabel="Filter by Category"
              triggerClassName="w-full"
            />

            <SelectDropdown
              size="sm"
              clearable
              activeHighlight
              icon={FolderKanban}
              value={filters.projectId || ''}
              onChange={(val) => onChangeFilters({ projectId: val })}
              options={projectFilterOptions}
              ariaLabel="Filter by Project"
              triggerClassName="w-full"
            />

            <SelectDropdown
              size="sm"
              clearable
              activeHighlight
              icon={User}
              value={filters.assigneeId || ''}
              onChange={(val) => onChangeFilters({ assigneeId: val })}
              options={assigneeFilterOptions}
              ariaLabel="Filter by Team Member"
              triggerClassName="w-full"
            />

            <SelectDropdown
              size="sm"
              clearable
              activeHighlight
              icon={Flag}
              value={filters.priority}
              onChange={(val) => onChangeFilters({ priority: val })}
              options={priorityFilterOptions}
              ariaLabel="Filter by Priority"
              triggerClassName="w-full"
            />

            <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-600 dark:text-slate-300 shadow-2xs">
              <span className="text-slate-400 font-medium">Assigned:</span>
              <input
                type="date"
                value={filters.assignedDate}
                onChange={(e) => onChangeFilters({ assignedDate: e.target.value })}
                className="bg-transparent focus:outline-none text-xs text-slate-800 dark:text-slate-100"
              />
            </label>

            <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-600 dark:text-slate-300 shadow-2xs">
              <span className="text-slate-400 font-medium">Due:</span>
              <input
                type="date"
                value={filters.dueDate}
                onChange={(e) => onChangeFilters({ dueDate: e.target.value })}
                className="bg-transparent focus:outline-none text-xs text-slate-800 dark:text-slate-100"
              />
            </label>

            <SelectDropdown
              size="sm"
              icon={ArrowUpDown}
              value={filters.sortBy}
              onChange={(val) => onChangeFilters({ sortBy: val })}
              options={sortOptions}
              ariaLabel="Sort Tasks"
              triggerClassName="w-full"
            />
          </div>
        )}
      </div>

      {/* Content Area */}
      {viewMode === 'list' ? (
        <div className="space-y-2.5">
          {filteredTasks.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 py-14 text-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                No tasks match your current filters
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Try clearing filters or create a new task above.
              </p>
            </div>
          ) : (
            filteredTasks.map((task) => {
              const cat = catLookup[task.categoryId];
              const comp = compLookup[task.companyId];
              const proj = projLookup[task.projectId];
              const assignee = userLookup[task.assigneeId];
              const creator = userLookup[task.createdBy];
              const prio = PRIORITY_META[task.priority] || PRIORITY_META.medium;
              const status = STATUS_META[task.status] || STATUS_META.todo;
              const overdue = isOverdue(task);
              const done = task.status === 'done';
              const subtasks = task.subtasks || [];
              const subDone = subtasks.filter((s) => s.done).length;
              const isExpanded = Boolean(expandedSubtasks[task.id]);

              return (
                <div
                  key={task.id}
                  className={`rounded-2xl bg-white dark:bg-slate-900/95 border transition-all duration-200 p-4 shadow-xs hover:shadow-md hover:shadow-slate-900/[0.04] dark:hover:shadow-black/30 overflow-hidden border-l-4 ${
                    overdue
                      ? 'border-rose-300/80 dark:border-rose-900/70 border-l-rose-500'
                      : task.priority === 'urgent'
                      ? 'border-slate-200/80 dark:border-slate-800 hover:border-indigo-300/80 dark:hover:border-indigo-700 border-l-rose-500'
                      : task.priority === 'high'
                      ? 'border-slate-200/80 dark:border-slate-800 hover:border-indigo-300/80 dark:hover:border-indigo-700 border-l-amber-500'
                      : done
                      ? 'border-slate-200/70 dark:border-slate-800/70 border-l-emerald-500/70 opacity-85'
                      : 'border-slate-200/80 dark:border-slate-800 hover:border-indigo-300/80 dark:hover:border-indigo-700 border-l-indigo-500/70'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 min-w-0">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <button
                        onClick={() => onToggleTaskDone(task)}
                        className="mt-0.5 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer shrink-0"
                        title={done ? 'Mark To Do' : 'Mark Complete'}
                      >
                        {renderStatusIcon(task)}
                      </button>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <button
                            onClick={() => onEditTask(task)}
                            className={`text-left text-sm font-semibold break-words max-w-full cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-400 ${
                              done ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {task.title}
                          </button>
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${prio.badge}`}
                          >
                            {prio.label}
                          </span>
                        </div>

                        {task.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 break-words">
                            {task.description}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          {assignee && (
                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                              <span
                                className="h-4 w-4 rounded-full text-white text-[9px] flex items-center justify-center"
                                style={{ backgroundColor: assignee.avatarColor || '#6366f1' }}
                              >
                                {getInitials(assignee.name)}
                              </span>
                              {assignee.name}
                            </span>
                          )}

                          {creator && creator.id !== assignee?.id && (
                            <span className="text-[10px] text-slate-400">
                              by {creator.name}
                            </span>
                          )}

                          {cat && (
                            <span
                              className="inline-flex items-center rounded-lg px-2 py-0.5 text-[11px] font-semibold"
                              style={{ backgroundColor: `${cat.color}18`, color: cat.color }}
                            >
                              {cat.name}
                            </span>
                          )}

                          {comp ? (
                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: comp.color }} />
                              {comp.name}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-lg bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              Standalone POC
                            </span>
                          )}

                          {proj && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-2 py-0.5 text-[11px] font-medium">
                              <FolderKanban className="h-3 w-3" />
                              {proj.name}
                            </span>
                          )}

                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                            <Clock className="h-3 w-3 text-sky-500" />
                            Assigned:{' '}
                            <strong className="font-medium text-slate-700 dark:text-slate-300">
                              {getRelativeDateLabel(task.assignedDate)}
                            </strong>
                          </span>

                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                              overdue ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            <Calendar className="h-3 w-3" />
                            Due: <strong>{getRelativeDateLabel(task.dueDate)}</strong>
                            {overdue && ' (Overdue)'}
                          </span>

                          {subtasks.length > 0 && (
                            <button
                              onClick={() => toggleSubtaskDrawer(task.id)}
                              className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                            >
                              {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                              <ListChecks className="h-3 w-3" />
                              {subDone}/{subtasks.length}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right actions */}
                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-start pt-1 sm:pt-0">
                      <SelectDropdown
                        size="pill"
                        align="right"
                        value={task.status}
                        onChange={(val) => onUpdateTask(task.id, { status: val })}
                        options={statusPillOptions}
                        ariaLabel="Task status"
                        triggerClassName={`border ${status.badge}`}
                      />

                      <button
                        onClick={() => onEditTask(task)}
                        className="rounded-lg p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        title="Edit task"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>

                      {canDelete(task) && (
                        <button
                          onClick={() => onDeleteTask(task.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                          title="Delete task"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Subtasks Drawer */}
                  {isExpanded && subtasks.length > 0 && (
                    <div className="mt-3 ml-8 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                      {subtasks.map((sub) => (
                        <label
                          key={sub.id}
                          className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer hover:text-slate-900 dark:hover:text-white"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(sub.done)}
                            onChange={() => handleToggleSubtask(task, sub.id)}
                            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className={sub.done ? 'line-through text-slate-400' : ''}>{sub.title}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* Kanban Board View */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {['todo', 'in_progress', 'done'].map((statusKey) => {
            const meta = STATUS_META[statusKey];
            const colTasks = filteredTasks.filter((t) => t.status === statusKey);

            return (
              <div
                key={statusKey}
                className="rounded-2xl bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col gap-3 min-h-80"
              >
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      {meta.label}
                    </h3>
                  </div>
                  <span className="rounded-full bg-white dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colTasks.map((task) => {
                    const cat = catLookup[task.categoryId];
                    const comp = compLookup[task.companyId];
                    const proj = projLookup[task.projectId];
                    const assignee = userLookup[task.assigneeId];
                    const prio = PRIORITY_META[task.priority] || PRIORITY_META.medium;
                    const overdue = isOverdue(task);

                    return (
                      <div
                        key={task.id}
                        className="ui-card-interactive p-3.5 space-y-2.5 hover:border-indigo-300 dark:hover:border-indigo-700"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${prio.badge}`}
                          >
                            {prio.label}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => onEditTask(task)}
                              className="p-1 text-slate-400 hover:text-indigo-600 cursor-pointer"
                              title="Edit"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {canDelete(task) && (
                              <button
                                onClick={() => onDeleteTask(task.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                title="Delete"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <button
                          onClick={() => onEditTask(task)}
                          className={`text-left text-sm font-semibold block w-full cursor-pointer ${
                            task.status === 'done'
                              ? 'line-through text-slate-400'
                              : 'text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </button>

                        <div className="flex flex-wrap gap-1.5">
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
                              className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                              style={{ backgroundColor: `${cat.color}18`, color: cat.color }}
                            >
                              {cat.name}
                            </span>
                          )}
                          {comp ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: comp.color }} />
                              {comp.name}
                            </span>
                          ) : (
                            <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                              Standalone POC
                            </span>
                          )}
                          {proj && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 text-[10px] font-medium">
                              <FolderKanban className="h-2.5 w-2.5" />
                              {proj.name}
                            </span>
                          )}
                        </div>

                        <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                          <span className={overdue ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-slate-400'}>
                            Due {getRelativeDateLabel(task.dueDate)}
                          </span>
                          <SelectDropdown
                            size="pill"
                            align="right"
                            value={task.status}
                            onChange={(val) => onUpdateTask(task.id, { status: val })}
                            options={statusPillOptions}
                            ariaLabel="Task status"
                            triggerClassName={`border ${STATUS_META[task.status]?.badge || ''}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                  {colTasks.length === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-8 text-center text-xs text-slate-400">
                      No tasks
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
