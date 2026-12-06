import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  LayoutList,
  Kanban,
  Filter,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronRight,
  ListChecks,
  FolderKanban,
  Building2,
  Tags,
  User,
  Flag,
  ArrowUpDown,
  AlertCircle,
  CalendarDays,
  Check,
} from 'lucide-react';
import { getTodayStr, getRelativeDateLabel, isOverdue, isDueToday, isAssignedToday } from '../utils/date';
import { PRIORITY_META, STATUS_META, ROLE_META } from '../utils/constants';
import SelectDropdown from './SelectDropdown';
import DatePicker from './DatePicker';
import PageHeader from './PageHeader';
import { PriorityIcon, TaskTypeIcon, Avatar } from './JiraIcons';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'today', label: 'Due Today' },
  { id: 'assigned_today', label: 'Assigned Today' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'completed', label: 'Completed' },
];

const SCOPES = [
  { id: 'all', label: 'All visible tasks' },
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
  const [dragOverCol, setDragOverCol] = useState(null);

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

  const isSupervisor = ['admin', 'team_leader'].includes(currentUser?.role);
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

  function canDelete(task) {
    if (currentUser?.role === 'admin' || currentUser?.role === 'team_leader') {
      return true;
    }
    return task.createdBy === currentUser?.id && task.assigneeId === currentUser?.id;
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

  const scopeOptions = SCOPES.map((sc) => ({ value: sc.id, label: sc.label }));

  function handleDrop(e, statusKey) {
    e.preventDefault();
    setDragOverCol(null);
    const taskId = e.dataTransfer.getData('text/plain');
    const task = tasks.find((t) => t.id === taskId);
    if (task && task.status !== statusKey) onUpdateTask(task.id, { status: statusKey });
  }

  function renderDue(task) {
    if (!task.dueDate) return <span className="text-slate-500">None</span>;
    if (isOverdue(task)) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-500/15 px-2 py-0.5 text-xs text-rose-700 dark:text-rose-300 font-medium">
          <AlertCircle className="h-3.5 w-3.5" />
          {getRelativeDateLabel(task.dueDate)}
        </span>
      );
    }
    return <span>{getRelativeDateLabel(task.dueDate)}</span>;
  }

  const visibleAvatars = filterableUsers.slice(0, 6);

  return (
    <div className="space-y-4 animate-fade-up">
      <PageHeader
        crumbs={['Tasks']}
        title="Tasks"
        actions={
          <button onClick={() => onOpenNewTask()} className="ui-btn-primary">
            <Plus className="h-4 w-4" />
            Create task
          </button>
        }
        tabs={
          <>
            {[
              { id: 'list', label: 'List', icon: LayoutList },
              { id: 'board', label: 'Board', icon: Kanban },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setViewMode(t.id)}
                  className={`ui-tab ${viewMode === t.id ? 'ui-tab-active' : ''}`}
                >
                  <Icon className="h-4 w-4" />
                  {t.label}
                </button>
              );
            })}
          </>
        }
      />

      {/* Toolbar */}
      <div className="ui-card p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative w-full sm:w-56">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onChangeFilters({ search: e.target.value })}
            placeholder="Search list..."
            aria-label="Search tasks"
            className="ui-input-sm pl-8 h-9"
          />
        </div>

        {visibleAvatars.length > 1 && (
          <div className="flex items-center -space-x-1.5 pl-1">
            {visibleAvatars.map((u) => {
              const active = filters.assigneeId === u.id;
              return (
                <button
                  key={u.id}
                  onClick={() => onChangeFilters({ assigneeId: active ? '' : u.id })}
                  className={`relative rounded-full border-2 cursor-pointer transition-transform hover:-translate-y-0.5 hover:z-10 ${
                    active ? 'border-indigo-500 ring-2 ring-indigo-500/20 z-10' : 'border-white dark:border-slate-900'
                  }`}
                  title={u.name}
                  aria-pressed={active}
                >
                  <Avatar name={u.name} color={u.avatarColor || '#6366f1'} size="h-7 w-7 text-[10px]" title="" />
                </button>
              );
            })}
          </div>
        )}

        {isSupervisor && (
          <SelectDropdown
            size="sm"
            activeHighlight={filters.scope !== 'all'}
            value={filters.scope || 'all'}
            onChange={(val) => onChangeFilters({ scope: val })}
            options={scopeOptions}
            ariaLabel="Task scope"
          />
        )}

        <div className="flex flex-wrap items-center gap-1">
          {TABS.map((tab) => {
            const active = filters.tab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onChangeFilters({ tab: tab.id })}
                className={`inline-flex items-center gap-1.5 h-8 rounded-xl px-2.5 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-500/20'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
                <span
                  className={`rounded-full px-1.5 py-px text-[10px] font-bold tabular-nums ${
                    active ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tabCounts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          <button
            onClick={() => setShowFilters((s) => !s)}
            className={`ui-btn ${
              showFilters || hasActiveFilters
                ? 'bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/80 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300'
                : 'ui-btn-secondary'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            Filter
          </button>
          {hasActiveFilters && (
            <button onClick={onResetFilters} className="ui-btn-subtle">
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Filter Bar */}
      {showFilters && (
        <div className="ui-panel grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 animate-pop-in">
          <SelectDropdown size="sm" clearable activeHighlight icon={Building2} value={filters.companyId}
            onChange={(val) => onChangeFilters({ companyId: val, projectId: '' })}
            options={companyFilterOptions} ariaLabel="Filter by Company" triggerClassName="w-full" />
          <SelectDropdown size="sm" clearable activeHighlight icon={Tags} value={filters.categoryId}
            onChange={(val) => onChangeFilters({ categoryId: val })}
            options={categoryFilterOptions} ariaLabel="Filter by Category" triggerClassName="w-full" />
          <SelectDropdown size="sm" clearable activeHighlight icon={FolderKanban} value={filters.projectId || ''}
            onChange={(val) => onChangeFilters({ projectId: val })}
            options={projectFilterOptions} ariaLabel="Filter by Project" triggerClassName="w-full" />
          <SelectDropdown size="sm" clearable activeHighlight icon={User} value={filters.assigneeId || ''}
            onChange={(val) => onChangeFilters({ assigneeId: val })}
            options={assigneeFilterOptions} ariaLabel="Filter by Team Member" triggerClassName="w-full" />
          <SelectDropdown size="sm" clearable activeHighlight icon={Flag} value={filters.priority}
            onChange={(val) => onChangeFilters({ priority: val })}
            options={priorityFilterOptions} ariaLabel="Filter by Priority" triggerClassName="w-full" />
          <DatePicker size="sm" clearable activeHighlight prefix="Assigned" placeholder="Any date"
            value={filters.assignedDate} onChange={(val) => onChangeFilters({ assignedDate: val })}
            ariaLabel="Filter by assigned date" triggerClassName="w-full" />
          <DatePicker size="sm" clearable activeHighlight prefix="Due" placeholder="Any date"
            value={filters.dueDate} onChange={(val) => onChangeFilters({ dueDate: val })}
            ariaLabel="Filter by due date" triggerClassName="w-full" />
          <SelectDropdown size="sm" icon={ArrowUpDown} value={filters.sortBy}
            onChange={(val) => onChangeFilters({ sortBy: val })}
            options={sortOptions} ariaLabel="Sort Tasks" triggerClassName="w-full" />
        </div>
      )}

      {viewMode === 'list' ? (
        filteredTasks.length === 0 ? (
          <div className="ui-card py-16 text-center">
            <p className="font-display text-base font-bold text-slate-900 dark:text-white">No tasks were found</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Try changing or clearing your filters.</p>
          </div>
        ) : (
          <div className="ui-card overflow-x-auto">
            <table className="w-full min-w-[1200px] table-fixed text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 pl-4 pr-2 font-semibold">Summary</th>
                  <th className="py-3 px-2 font-semibold w-36">Status</th>
                  <th className="py-3 px-2 font-semibold w-40">Assignee</th>
                  <th className="py-3 px-2 font-semibold w-28">Priority</th>
                  <th className="py-3 px-2 font-semibold w-24">Assigned</th>
                  <th className="py-3 px-2 font-semibold w-28">Due date</th>
                  <th className="py-3 px-2 font-semibold w-48">Company</th>
                  <th className="py-3 px-2 font-semibold w-24">Category</th>
                  <th className="py-3 pl-2 pr-4 w-20"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {filteredTasks.map((task) => {
                  const cat = catLookup[task.categoryId];
                  const comp = compLookup[task.companyId];
                  const proj = projLookup[task.projectId];
                  const assignee = userLookup[task.assigneeId];
                  const status = STATUS_META[task.status] || STATUS_META.todo;
                  const done = task.status === 'done';
                  const subtasks = task.subtasks || [];
                  const subDone = subtasks.filter((s) => s.done).length;
                  const isExpanded = Boolean(expandedSubtasks[task.id]);

                  return (
                    <React.Fragment key={task.id}>
                      <tr className="group border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 pl-4 pr-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {subtasks.length > 0 ? (
                              <button
                                onClick={() => toggleSubtaskDrawer(task.id)}
                                className="ui-icon-btn p-0.5"
                                aria-label={isExpanded ? 'Collapse subtasks' : 'Expand subtasks'}
                              >
                                {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                              </button>
                            ) : (
                              <span className="w-5 shrink-0" />
                            )}
                            <TaskTypeIcon done={done} />
                            <button
                              onClick={() => onEditTask(task)}
                              className={`truncate text-left text-[13px] font-medium hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer transition-colors ${
                                done ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-slate-100'
                              }`}
                              title={task.title}
                            >
                              {task.title}
                            </button>
                            {subtasks.length > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-400 shrink-0 tabular-nums">
                                <ListChecks className="h-3 w-3" />
                                {subDone}/{subtasks.length}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <SelectDropdown
                            size="pill"
                            value={task.status}
                            onChange={(val) => onUpdateTask(task.id, { status: val })}
                            options={statusPillOptions}
                            ariaLabel="Task status"
                            triggerClassName={`border ${status.badge}`}
                          />
                        </td>
                        <td className="py-3 px-2">
                          {assignee ? (
                            <span className="flex items-center gap-2 min-w-0">
                              <Avatar name={assignee.name} color={assignee.avatarColor || '#6366f1'} />
                              <span className="truncate font-medium text-slate-800 dark:text-slate-200">{assignee.name}</span>
                            </span>
                          ) : (
                            <span className="text-slate-400">Unassigned</span>
                          )}
                        </td>
                        <td className="py-3 px-2">
                          <PriorityIcon priority={task.priority} withLabel />
                        </td>
                        <td className="py-3 px-2 text-slate-600 dark:text-slate-400 tabular-nums">
                          {task.assignedDate ? getRelativeDateLabel(task.assignedDate) : '—'}
                        </td>
                        <td className="py-3 px-2 text-slate-600 dark:text-slate-400 tabular-nums">{renderDue(task)}</td>
                        <td className="py-3 px-2">
                          {comp ? (
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                className="h-5 w-5 rounded-md shrink-0 flex items-center justify-center text-[10px] font-bold text-white"
                                style={{ backgroundColor: comp.color }}
                              >
                                {comp.name.charAt(0).toUpperCase()}
                              </span>
                              <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                                {comp.name}
                                {proj && <span className="text-slate-400 font-normal"> / {proj.name}</span>}
                              </span>
                            </span>
                          ) : (
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">Standalone POC</span>
                          )}
                        </td>
                        <td className="py-3 px-2">
                          {cat && (
                            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cat.color }} />
                              {cat.name}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pl-2 pr-4">
                          <div className="flex items-center justify-end gap-0.5 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button onClick={() => onEditTask(task)} className="ui-icon-btn" title="Edit task" aria-label="Edit task">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {canDelete(task) && (
                              <button
                                onClick={() => onDeleteTask(task.id)}
                                className="ui-icon-btn hover:text-rose-600"
                                title="Delete task"
                                aria-label="Delete task"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isExpanded &&
                        subtasks.map((sub) => (
                          <tr key={sub.id} className="border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-800/30">
                            <td colSpan={9} className="py-2 pl-[4.5rem] pr-4">
                              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(sub.done)}
                                  onChange={() => handleToggleSubtask(task, sub.id)}
                                  className="ui-checkbox"
                                />
                                <span className={sub.done ? 'line-through text-slate-400' : ''}>{sub.title}</span>
                              </label>
                            </td>
                          </tr>
                        ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : (
        /* Board View */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
          {['todo', 'in_progress', 'done'].map((statusKey) => {
            const meta = STATUS_META[statusKey];
            const colTasks = filteredTasks.filter((t) => t.status === statusKey);
            const isTarget = dragOverCol === statusKey;

            return (
              <div
                key={statusKey}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverCol !== statusKey) setDragOverCol(statusKey);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) setDragOverCol(null);
                }}
                onDrop={(e) => handleDrop(e, statusKey)}
                className={`rounded-2xl p-3 min-h-[28rem] flex flex-col gap-2.5 border transition-all ${
                  isTarget
                    ? 'bg-indigo-50/90 dark:bg-indigo-500/15 border-dashed border-indigo-400 dark:border-indigo-500 shadow-md'
                    : 'bg-[#f8fafc] dark:bg-[#232a3f] border-[var(--line)] shadow-[0_6px_20px_-4px_rgba(15,23,42,0.11)]'
                }`}
              >
                <div className="flex items-center gap-2 px-1 pt-0.5 pb-1">
                  <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">{meta.label}</h3>
                  <span className="rounded-full bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 px-2 py-px text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                    {colTasks.length}
                  </span>
                  {statusKey === 'done' && <Check className="h-4 w-4 text-emerald-500 ml-auto" />}
                </div>

                {colTasks.map((task) => {
                  const comp = compLookup[task.companyId];
                  const proj = projLookup[task.projectId];
                  const assignee = userLookup[task.assigneeId];
                  const subtasks = task.subtasks || [];
                  const subDone = subtasks.filter((s) => s.done).length;

                  return (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', task.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => setDragOverCol(null)}
                      onClick={() => onEditTask(task)}
                      className="group relative ui-raised p-3.5 space-y-3 cursor-pointer active:cursor-grabbing"
                    >
                      <p
                        className={`text-[13px] font-medium pr-12 break-words leading-snug ${
                          task.status === 'done' ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>

                      <div className="absolute top-2.5 right-2.5 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditTask(task);
                          }}
                          className="ui-icon-btn p-1 bg-white/90 dark:bg-slate-800"
                          title="Edit"
                          aria-label="Edit task"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {canDelete(task) && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteTask(task.id);
                            }}
                            className="ui-icon-btn p-1 bg-white/90 dark:bg-slate-800 hover:text-rose-600"
                            title="Delete"
                            aria-label="Delete task"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      {(comp || proj) && (
                        <div className="flex flex-wrap gap-1.5">
                          {comp && (
                            <span
                              className="ui-lozenge"
                              style={{ backgroundColor: `${comp.color}18`, color: comp.color }}
                            >
                              {comp.name}
                            </span>
                          )}
                          {proj && (
                            <span className="ui-lozenge bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
                              {proj.name}
                            </span>
                          )}
                        </div>
                      )}
                      {!comp && (
                        <span className="ui-lozenge bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                          Standalone POC
                        </span>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <TaskTypeIcon done={task.status === 'done'} />
                          <PriorityIcon priority={task.priority} />
                          {task.dueDate && (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                                isOverdue(task)
                                  ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 font-semibold'
                                  : ''
                              }`}
                            >
                              <CalendarDays className="h-3 w-3" />
                              {getRelativeDateLabel(task.dueDate)}
                            </span>
                          )}
                          {subtasks.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-[11px] tabular-nums">
                              <ListChecks className="h-3.5 w-3.5" />
                              {subDone}/{subtasks.length}
                            </span>
                          )}
                        </div>
                        {assignee && (
                          <Avatar name={assignee.name} color={assignee.avatarColor || '#6366f1'} />
                        )}
                      </div>
                    </div>
                  );
                })}

                {statusKey === 'todo' && (
                  <button
                    onClick={() => onOpenNewTask()}
                    className="flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    Add task
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
