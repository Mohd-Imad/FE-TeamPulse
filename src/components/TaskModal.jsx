import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, Calendar, Clock, History, FolderKanban, UserCheck } from 'lucide-react';
import { getTodayStr, offsetDateStr, formatDateTime } from '../utils/date';
import {
  PRIORITY_META,
  STATUS_META,
  ROLE_META,
  HISTORY_ACTION_META,
  getEntityConfigForCategory,
  getTaskHistoryList,
} from '../utils/constants';
import EntitySelect, { resolveCompanyIdForCategory } from './EntitySelect';
import SelectDropdown from './SelectDropdown';

export default function TaskModal({
  isOpen,
  initialTask,
  prefill,
  currentUser,
  users = [],
  assignableUserIds = [],
  categories,
  companies,
  projects = [],
  onCreateProject,
  onClose,
  onSave,
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [showQuickProject, setShowQuickProject] = useState(false);
  const [quickProjectName, setQuickProjectName] = useState('');
  const [priority, setPriority] = useState('medium');
  const [status, setStatus] = useState('todo');
  const [assignedDate, setAssignedDate] = useState(getTodayStr());
  const [dueDate, setDueDate] = useState(getTodayStr());
  const [subtasks, setSubtasks] = useState([]);
  const [newSubtask, setNewSubtask] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const canAssignAdmin = currentUser?.role === 'admin' || currentUser?.role === 'manager';
  const assignableSet = new Set(assignableUserIds);
  const assignableUsers = users.filter(
    (u) =>
      u.isActive !== false &&
      (canAssignAdmin || u.role !== 'admin') &&
      (assignableSet.size === 0 || assignableSet.has(u.id))
  );
  const canManageProjects = ['admin', 'manager', 'team_leader'].includes(currentUser?.role);

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    if (initialTask) {
      setTitle(initialTask.title || '');
      setDescription(initialTask.description || '');
      setCategoryId(initialTask.categoryId || categories[0]?.id || '');
      setCompanyId(initialTask.companyId || '');
      setProjectId(initialTask.projectId || '');
      setAssigneeId(initialTask.assigneeId || currentUser?.id || '');
      setPriority(initialTask.priority || 'medium');
      setStatus(initialTask.status || 'todo');
      setAssignedDate(initialTask.assignedDate || getTodayStr());
      setDueDate(initialTask.dueDate || getTodayStr());
      setSubtasks(initialTask.subtasks || []);
    } else {
      const defaultCatId = prefill?.categoryId || categories[0]?.id || '';
      const defaultCompId =
        prefill?.companyId !== undefined
          ? prefill.companyId
          : resolveCompanyIdForCategory(defaultCatId, '', categories, companies);
      setTitle('');
      setDescription('');
      setCategoryId(defaultCatId);
      setCompanyId(defaultCompId);
      setProjectId(prefill?.projectId || '');
      setAssigneeId(prefill?.assigneeId || currentUser?.id || '');
      setPriority('medium');
      setStatus('todo');
      setAssignedDate(prefill?.assignedDate || getTodayStr());
      setDueDate(prefill?.dueDate || getTodayStr());
      setSubtasks([]);
    }
    setShowQuickProject(false);
    setQuickProjectName('');
    setNewSubtask('');
  }, [isOpen, initialTask, prefill, categories, companies, currentUser]);

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const entityConfig = getEntityConfigForCategory(selectedCategory, companies);
  const availableProjects = projects.filter((p) => p.companyId === companyId);
  const taskHistory = initialTask ? getTaskHistoryList(initialTask) : [];

  function handleCompanyChange(nextCompId) {
    setCompanyId(nextCompId);
    setProjectId((prevProj) => {
      const stillValid = projects.some((p) => p.id === prevProj && p.companyId === nextCompId);
      return stillValid ? prevProj : '';
    });
    setShowQuickProject(false);
    setQuickProjectName('');
  }

  function handleCategoryChange(nextCatId) {
    setCategoryId(nextCatId);
    const nextCompId = resolveCompanyIdForCategory(nextCatId, companyId, categories, companies);
    handleCompanyChange(nextCompId);
  }

  async function handleQuickCreateProject() {
    if (!quickProjectName.trim() || !companyId || !onCreateProject) return;
    const created = await onCreateProject({
      name: quickProjectName.trim(),
      companyId,
    });
    if (created?.id) {
      setProjectId(created.id);
    }
    setQuickProjectName('');
    setShowQuickProject(false);
  }

  if (!isOpen) return null;

  function addSubtask() {
    if (!newSubtask.trim()) return;
    setSubtasks((prev) => [
      ...prev,
      { id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title: newSubtask.trim(), done: false },
    ]);
    setNewSubtask('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim()) return;
    setFormError('');
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        description: description.trim(),
        categoryId,
        companyId,
        projectId: companyId ? projectId : '',
        assigneeId: assigneeId || currentUser?.id,
        priority,
        status,
        assignedDate,
        dueDate,
        subtasks,
      });
      onClose();
    } catch (err) {
      setFormError(err.message || 'Failed to save task.');
    } finally {
      setSaving(false);
    }
  }

  const datePresets = [
    { label: 'Today', value: getTodayStr() },
    { label: 'Tomorrow', value: offsetDateStr(1) },
    { label: '+3 Days', value: offsetDateStr(3) },
    { label: 'Next Week', value: offsetDateStr(7) },
  ];

  // Ensure current assignee appears in dropdown even if edited by a manager whose tree changed
  const assigneeOptions = [...assignableUsers];
  if (assigneeId && !assigneeOptions.some((u) => u.id === assigneeId)) {
    const existing = users.find((u) => u.id === assigneeId);
    if (existing) assigneeOptions.unshift(existing);
  }

  const projectOptions = [
    {
      value: '',
      label: companyId ? 'No Project (General)' : 'Select a Company first',
    },
    ...availableProjects.map((p) => ({
      value: p.id,
      label: p.name,
      dotColor: p.color || '#6366f1',
    })),
  ];

  const assigneeDropdownOptions = assigneeOptions.map((u) => ({
    value: u.id,
    label: `${u.name}${u.id === currentUser?.id ? ' (You)' : ''}`,
    description: [u.teamName, u.title].filter(Boolean).join(' • ') || ROLE_META[u.role]?.label,
    badge: ROLE_META[u.role]?.label || u.role,
    badgeClass: ROLE_META[u.role]?.badge,
    avatar: { name: u.name, color: u.avatarColor || '#6366f1' },
  }));

  const statusDropdownOptions = Object.entries(STATUS_META).map(([key, meta]) => ({
    value: key,
    label: meta.label,
    dotClass: meta.dot,
  }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xl overflow-hidden animate-fade-up max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 shrink-0">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {initialTask ? 'Edit Team Task' : 'Create Team Task'}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1 min-h-0">
          {formError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-900 px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Task Title *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Cut & color-grade Physics Chapter 14 module"
              className="ui-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Description / Deliverables
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add footage links, specs, or review notes..."
              className="ui-input"
            />
          </div>

          {/* Category & Company / Standalone POC */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Category
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {categories.map((c) => {
                  const active = categoryId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleCategoryChange(c.id)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-500/30'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                      <span className="truncate">{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                {entityConfig.label}
              </label>
              <EntitySelect
                categoryId={categoryId}
                categories={categories}
                companies={companies}
                value={companyId}
                onChange={handleCompanyChange}
              />
              <p className="mt-1.5 text-[11px] text-slate-400">
                {entityConfig.allowsStandalone
                  ? 'POC can be standalone or linked to a Company.'
                  : 'Company tasks require selecting a Company.'}
              </p>
            </div>
          </div>

          {/* Optional Project Layer & Assignee */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <FolderKanban className="h-3.5 w-3.5 text-indigo-500" />
                  Project <span className="font-normal lowercase text-slate-400">(optional)</span>
                </label>
                {companyId && canManageProjects && onCreateProject && (
                  <button
                    type="button"
                    onClick={() => setShowQuickProject((s) => !s)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    {showQuickProject ? 'Cancel' : 'New'}
                  </button>
                )}
              </div>

              <SelectDropdown
                value={companyId ? projectId : ''}
                disabled={!companyId}
                onChange={setProjectId}
                options={projectOptions}
                icon={FolderKanban}
                ariaLabel="Select Project"
                triggerClassName="w-full"
              />

              {showQuickProject && companyId && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={quickProjectName}
                    onChange={(e) => setQuickProjectName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleQuickCreateProject();
                      }
                    }}
                    placeholder="New project name..."
                    className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={handleQuickCreateProject}
                    className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 p-3.5 space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <UserCheck className="h-3.5 w-3.5 text-emerald-500" />
                Assign To
              </label>
              <SelectDropdown
                value={assigneeId}
                onChange={setAssigneeId}
                disabled={assigneeDropdownOptions.length <= 1}
                options={assigneeDropdownOptions}
                ariaLabel="Assign To"
                triggerClassName="w-full"
              />
              <p className="text-[11px] text-slate-400">
                {canAssignAdmin
                  ? 'Assign this task to any active team member.'
                  : 'Assign to Managers, Team Leaders, or Video Editors.'}
              </p>
            </div>
          </div>

          {/* Assigned Date & Due Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 p-4">
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Clock className="h-3.5 w-3.5 text-sky-500" />
                Assigned Date
              </label>
              <input
                type="date"
                value={assignedDate}
                onChange={(e) => setAssignedDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-800 dark:text-slate-100"
              />
              <div className="flex flex-wrap gap-1">
                {datePresets.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setAssignedDate(p.value)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                      assignedDate === p.value
                        ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                        : 'bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-800 dark:text-slate-100"
              />
              <div className="flex flex-wrap gap-1">
                {datePresets.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setDueDate(p.value)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                      dueDate === p.value
                        ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                        : 'bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Priority & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Priority
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {Object.entries(PRIORITY_META).map(([key, meta]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPriority(key)}
                    className={`rounded-xl border py-2 text-xs font-semibold transition-all cursor-pointer ${
                      priority === key
                        ? `${meta.badge} ring-2 ring-indigo-500/30`
                        : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {meta.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Status
              </label>
              <SelectDropdown
                value={status}
                onChange={setStatus}
                options={statusDropdownOptions}
                ariaLabel="Task status"
                triggerClassName="w-full"
              />
            </div>
          </div>

          {/* Subtasks */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Checklist / Subtasks ({subtasks.length})
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSubtask();
                  }
                }}
                placeholder="Add a subtask step..."
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={addSubtask}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>

            {subtasks.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {subtasks.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-slate-800/50 px-3 py-1.5 text-xs"
                  >
                    <label className="flex items-center gap-2 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={Boolean(sub.done)}
                        onChange={() =>
                          setSubtasks((prev) =>
                            prev.map((s) => (s.id === sub.id ? { ...s, done: !s.done } : s))
                          )
                        }
                      />
                      <span className={sub.done ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200'}>
                        {sub.title}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setSubtasks((prev) => prev.filter((s) => s.id !== sub.id))}
                      className="text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Per-Task History */}
          {initialTask && taskHistory.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <History className="h-3.5 w-3.5 text-indigo-500" />
                Task Audit History ({taskHistory.length})
              </label>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 divide-y divide-slate-200/60 dark:divide-slate-800 max-h-48 overflow-y-auto">
                {taskHistory.map((item) => {
                  const meta = HISTORY_ACTION_META[item.action] || HISTORY_ACTION_META.updated;
                  return (
                    <div key={item.id} className="px-3 py-2.5 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${meta.badge}`}>
                            {meta.label}
                          </span>
                          <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                            {item.summary}
                          </span>
                          {item.actorName && (
                            <span className="text-[11px] text-slate-400 truncate">
                              by {item.actorName}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {formatDateTime(item.timestamp)}
                        </span>
                      </div>
                      {item.changes && item.changes.length > 0 && (
                        <div className="flex flex-wrap gap-1 pl-1">
                          {item.changes.map((chg, idx) => (
                            <span
                              key={idx}
                              className="rounded bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 px-1.5 py-0.5 text-[10px] text-slate-500 dark:text-slate-400"
                            >
                              {chg}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-5 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-600/20 cursor-pointer"
            >
              {saving ? 'Saving...' : initialTask ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
