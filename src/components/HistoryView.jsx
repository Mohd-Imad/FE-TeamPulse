import React, { useMemo, useState } from 'react';
import { History, Search, Clock, Calendar, RotateCcw, FolderKanban, User, Tags, Building2 } from 'lucide-react';
import { HISTORY_ACTION_META, ROLE_META, buildGlobalHistoryList } from '../utils/constants';
import { formatDateTime, formatTimeOnly, formatHistoryDateHeading, getIsoDateKey } from '../utils/date';
import SelectDropdown from './SelectDropdown';

const ACTION_FILTERS = [
  { id: 'all', label: 'All Activity' },
  { id: 'created', label: 'Created' },
  { id: 'completed', label: 'Completed' },
  { id: 'reassigned', label: 'Reassigned' },
  { id: 'status_changed', label: 'Status' },
  { id: 'updated', label: 'Updated' },
  { id: 'deleted', label: 'Deleted' },
];

export default function HistoryView({
  users = [],
  tasks,
  history,
  categories,
  companies,
  projects = [],
  onEditTask,
}) {
  const [actionFilter, setActionFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [actorId, setActorId] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const catLookup = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);
  const compLookup = useMemo(() => Object.fromEntries(companies.map((c) => [c.id, c])), [companies]);
  const projLookup = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p])), [projects]);
  const taskLookup = useMemo(() => Object.fromEntries(tasks.map((t) => [t.id, t])), [tasks]);

  const allEntries = useMemo(() => buildGlobalHistoryList(tasks, history), [tasks, history]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allEntries.filter((entry) => {
      if (actionFilter === 'status_changed') {
        if (!['status_changed', 'completed', 'reopened'].includes(entry.action)) return false;
      } else if (actionFilter !== 'all' && entry.action !== actionFilter) {
        return false;
      }
      if (categoryId && entry.categoryId !== categoryId) return false;
      if (companyId === '__standalone_poc__' && entry.companyId) return false;
      if (companyId && companyId !== '__standalone_poc__' && entry.companyId !== companyId) return false;
      if (actorId && entry.actorId !== actorId) return false;
      if (dateFilter && getIsoDateKey(entry.timestamp) !== dateFilter) return false;
      if (q) {
        const hay = [
          entry.taskTitle,
          entry.summary,
          entry.actorName || '',
          ...(entry.changes || []),
          catLookup[entry.categoryId]?.name || '',
          compLookup[entry.companyId]?.name || '',
          projLookup[entry.projectId]?.name || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allEntries, actionFilter, categoryId, companyId, actorId, dateFilter, search, catLookup, compLookup, projLookup]);

  const groupedByDate = useMemo(() => {
    const groups = [];
    const map = new Map();
    filteredEntries.forEach((entry) => {
      const dateKey = getIsoDateKey(entry.timestamp) || 'unknown';
      if (!map.has(dateKey)) {
        const group = { dateKey, heading: formatHistoryDateHeading(dateKey), items: [] };
        map.set(dateKey, group);
        groups.push(group);
      }
      map.get(dateKey).items.push(entry);
    });
    return groups;
  }, [filteredEntries]);

  const hasFilters = Boolean(actionFilter !== 'all' || search || categoryId || companyId || actorId || dateFilter);

  const actorOptions = [
    { value: '', label: 'All Actors (Team)' },
    ...users.map((u) => ({
      value: u.id,
      label: u.name,
      badge: ROLE_META[u.role]?.label || u.role,
      badgeClass: ROLE_META[u.role]?.badge,
      avatar: { name: u.name, color: u.avatarColor || '#6366f1' },
    })),
  ];

  const categoryOptions = [
    { value: '', label: 'All Categories' },
    ...categories.map((c) => ({ value: c.id, label: c.name, dotColor: c.color || '#6366f1' })),
  ];

  const companyOptions = [
    { value: '', label: 'All Companies & POCs' },
    { value: '__standalone_poc__', label: 'Standalone POC', dotColor: '#10b981' },
    ...companies.map((c) => ({ value: c.id, label: c.name, dotColor: c.color || '#6366f1' })),
  ];

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Team Audit History
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Timestamped log of who created, assigned, updated, completed, or deleted tasks.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <History className="h-4 w-4 text-indigo-500" />
          <span>{allEntries.length} events recorded</span>
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {ACTION_FILTERS.map((item) => {
            const active = actionFilter === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActionFilter(item.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="ui-card p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search task, actor, change..."
              className="w-full rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/60 pl-8 pr-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <SelectDropdown
            size="sm"
            clearable
            activeHighlight
            icon={User}
            value={actorId}
            onChange={setActorId}
            options={actorOptions}
            ariaLabel="Filter by actor"
            triggerClassName="w-full"
          />

          <SelectDropdown
            size="sm"
            clearable
            activeHighlight
            icon={Tags}
            value={categoryId}
            onChange={setCategoryId}
            options={categoryOptions}
            ariaLabel="Filter by category"
            triggerClassName="w-full"
          />

          <SelectDropdown
            size="sm"
            clearable
            activeHighlight
            icon={Building2}
            value={companyId}
            onChange={setCompanyId}
            options={companyOptions}
            ariaLabel="Filter by company"
            triggerClassName="w-full"
          />

          <div className="flex items-center gap-2">
            <label className="flex-1 flex items-center justify-between gap-1 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-600 dark:text-slate-300 shadow-2xs">
              <span className="text-slate-400 font-medium">Date:</span>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="bg-transparent focus:outline-none text-xs text-slate-800 dark:text-slate-100"
              />
            </label>
            {hasFilters && (
              <button
                onClick={() => {
                  setActionFilter('all');
                  setSearch('');
                  setCategoryId('');
                  setCompanyId('');
                  setActorId('');
                  setDateFilter('');
                }}
                className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                title="Reset history filters"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Grouped Timeline */}
      {groupedByDate.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 py-14 text-center">
          <History className="h-9 w-9 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">No history events found</p>
          <p className="text-xs text-slate-400 mt-1">
            Create, assign, edit, or complete tasks to build your team audit log.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedByDate.map((group) => (
            <div key={group.dateKey} className="space-y-2.5">
              <div className="flex items-center gap-2 px-1">
                <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {group.heading}
                </h2>
                <span className="text-[11px] text-slate-400">({group.items.length})</span>
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 shadow-xs overflow-hidden">
                {group.items.map((entry) => {
                  const meta = HISTORY_ACTION_META[entry.action] || HISTORY_ACTION_META.updated;
                  const roleMeta = ROLE_META[entry.actorRole];
                  const cat = catLookup[entry.categoryId];
                  const comp = compLookup[entry.companyId];
                  const proj = projLookup[entry.projectId];
                  const liveTask = taskLookup[entry.taskId];

                  return (
                    <div key={entry.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <span className={`mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 ${meta.dot}`} />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold ${meta.badge}`}>
                              {meta.label}
                            </span>

                            {liveTask ? (
                              <button
                                onClick={() => onEditTask(liveTask)}
                                className="text-left text-sm font-semibold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 break-words cursor-pointer"
                              >
                                {entry.taskTitle}
                              </button>
                            ) : (
                              <span className="text-sm font-semibold text-slate-500 dark:text-slate-400 break-words">
                                {entry.taskTitle}{' '}
                                <span className="text-[11px] font-normal text-slate-400">(Deleted)</span>
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-medium text-slate-600 dark:text-slate-300">{entry.summary}</span>

                            {entry.actorName && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-200">
                                {entry.actorName}
                                {roleMeta && <span className="text-slate-400 font-normal">({roleMeta.label})</span>}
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

                          {entry.changes && entry.changes.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {entry.changes.map((chg, i) => (
                                <span
                                  key={i}
                                  className="rounded-md bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 px-2 py-0.5 text-[11px] text-slate-600 dark:text-slate-300"
                                >
                                  {chg}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 shrink-0 self-end sm:self-start">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        <span title={formatDateTime(entry.timestamp)}>
                          {formatDateTime(entry.timestamp) || formatTimeOnly(entry.timestamp)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
