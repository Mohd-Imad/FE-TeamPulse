import React, { useMemo, useState } from 'react';
import {
  Users,
  Plus,
  Pencil,
  Trash2,
  GitBranch,
  List,
  Network,
  Shield,
  Check,
  X,
  UserCheck,
  UserX,
  Building2,
} from 'lucide-react';
import { Breadcrumb } from './PageHeader';
import { ROLE_META, COLOR_PALETTE, getInitials, getScopedTeamUsers } from '../utils/constants';
import SelectDropdown from './SelectDropdown';
import PasswordInput from './PasswordInput';

const EMPTY_FORM = {
  name: '',
  username: '',
  email: '',
  password: '',
  role: 'video_editor',
  title: 'Video Editor',
  teamName: '',
  avatarColor: COLOR_PALETTE[0],
  managerId: '',
  companyIds: [],
};

function HierarchyNode({ node, depth = 0, tasksByUser, currentUserId, visibleSet }) {
  const roleMeta = ROLE_META[node.role] || ROLE_META.video_editor;
  const stats = tasksByUser[node.id] || { open: 0, done: 0 };
  const canSeeCounts = visibleSet?.has(node.id);

  return (
    <div className={depth > 0 ? 'ml-5 sm:ml-7 pl-4 border-l-2 border-slate-200 dark:border-slate-800 space-y-2.5' : 'space-y-2.5'}>
      <div
        className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-all ${
          node.id === currentUserId
            ? 'border-indigo-400 dark:border-indigo-600 bg-indigo-50/50 dark:bg-indigo-500/10'
            : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40'
        } ${!node.isActive ? 'opacity-55' : ''}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="h-9 w-9 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
            style={{ backgroundColor: node.avatarColor || '#6366f1' }}
          >
            {getInitials(node.name)}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {node.name}
              </span>
              {node.id === currentUserId && (
                <span className="rounded bg-indigo-600 text-white px-1.5 py-0.5 text-[9px] font-bold">
                  YOU
                </span>
              )}
              <span className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${roleMeta.badge}`}>
                {roleMeta.label}
              </span>
              {node.teamName && (
                <span className="rounded-md bg-slate-200/70 dark:bg-slate-700/70 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-200">
                  {node.teamName}
                </span>
              )}
              {!node.isActive && (
                <span className="rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 px-1.5 py-0.5 text-[10px] font-semibold">
                  Inactive
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              @{node.username} • {node.title}
            </p>
          </div>
        </div>

        {canSeeCounts && (
          <div className="flex items-center gap-2 text-[11px] shrink-0">
            <span className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 px-2.5 py-1 font-semibold text-slate-700 dark:text-slate-200">
              {stats.open} open
            </span>
            <span className="rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2.5 py-1 font-semibold">
              {stats.done} done
            </span>
          </div>
        )}
      </div>

      {node.children.length > 0 && (
        <div className="space-y-2.5">
          {node.children.map((child) => (
            <HierarchyNode
              key={child.id}
              node={child}
              depth={depth + 1}
              tasksByUser={tasksByUser}
              currentUserId={currentUserId}
              visibleSet={visibleSet}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function TeamView({
  currentUser,
  users = [],
  companies = [],
  tasks = [],
  visibleUserIds = [],
  onCreateUser,
  onUpdateUser,
  onUpdateTeamName,
  onDeleteUser,
}) {
  const isAdmin = currentUser?.role === 'admin';
  const canEditTeamName = isAdmin;
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [editingTeamUserId, setEditingTeamUserId] = useState(null);
  const [editingTeamValue, setEditingTeamValue] = useState('');
  const [viewMode, setViewMode] = useState('list');

  const visibleSet = new Set(visibleUserIds);

  const scopedUsers = useMemo(
    () => getScopedTeamUsers(users, currentUser),
    [users, currentUser]
  );

  const tasksByUser = useMemo(() => {
    const map = {};
    scopedUsers.forEach((u) => {
      map[u.id] = { open: 0, done: 0 };
    });
    tasks.forEach((t) => {
      if (!map[t.assigneeId]) map[t.assigneeId] = { open: 0, done: 0 };
      if (t.status === 'done') map[t.assigneeId].done += 1;
      else map[t.assigneeId].open += 1;
    });
    return map;
  }, [scopedUsers, tasks]);

  const orgRoots = useMemo(() => {
    const nodeMap = new Map(scopedUsers.map((u) => [u.id, { ...u, children: [] }]));
    const roots = [];
    nodeMap.forEach((node) => {
      if (node.managerId && nodeMap.has(node.managerId)) {
        nodeMap.get(node.managerId).children.push(node);
      } else {
        roots.push(node);
      }
    });
    return roots;
  }, [scopedUsers]);

  function resetMemberForm() {
    setEditingUser(null);
    setForm({ ...EMPTY_FORM, managerId: currentUser?.id || '' });
    setError('');
  }

  function closeModal() {
    setShowModal(false);
    resetMemberForm();
  }

  function openAddModal() {
    resetMemberForm();
    setShowModal(true);
  }

  function openEditModal(user) {
    setEditingUser(user);
    setForm({
      name: user.name || '',
      username: user.username || '',
      email: user.email || '',
      password: '',
      role: user.role || 'video_editor',
      title: user.title || '',
      teamName: user.teamName || '',
      avatarColor: user.avatarColor || COLOR_PALETTE[0],
      managerId: user.managerId || '',
      companyIds: Array.isArray(user.companyIds) ? user.companyIds : [],
    });
    setError('');
    setShowModal(true);
  }

  function toggleCompanyScope(compId) {
    setForm((prev) => {
      const exists = prev.companyIds.includes(compId);
      return {
        ...prev,
        companyIds: exists ? prev.companyIds.filter((id) => id !== compId) : [...prev.companyIds, compId],
      };
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = { ...form };
      if (editingUser && !payload.password) delete payload.password;
      if (editingUser) {
        await onUpdateUser(editingUser.id, payload);
      } else {
        await onCreateUser(payload);
      }
      closeModal();
    } catch (err) {
      setError(err.message || 'Failed to save team member.');
    } finally {
      setSaving(false);
    }
  }

  const userLookup = Object.fromEntries(scopedUsers.map((u) => [u.id, u]));
  const compLookup = Object.fromEntries(companies.map((c) => [c.id, c]));
  const existingTeamNames = useMemo(
    () => Array.from(new Set(users.map((u) => (u.teamName || '').trim()).filter(Boolean))).sort(),
    [users]
  );

  async function saveInlineTeamName(userId) {
    if (!onUpdateTeamName) return;
    await onUpdateTeamName(userId, editingTeamValue.trim());
    setEditingTeamUserId(null);
    setEditingTeamValue('');
  }

  const roleDropdownOptions = ['admin', 'manager', 'team_leader', 'video_editor'].map((rKey) => ({
    value: rKey,
    label: ROLE_META[rKey].label,
    description: ROLE_META[rKey].description,
    dotClass: ROLE_META[rKey].dot,
  }));

  const managerDropdownOptions = [
    { value: '', label: 'None (Top Level)', description: 'Top of reporting chain' },
    ...users
      .filter((u) => u.id !== editingUser?.id && ['admin', 'manager', 'team_leader'].includes(u.role))
      .map((u) => ({
        value: u.id,
        label: u.name,
        description: u.teamName ? `Team: ${u.teamName}` : u.title,
        badge: ROLE_META[u.role]?.label,
        badgeClass: ROLE_META[u.role]?.badge,
        avatar: { name: u.name, color: u.avatarColor || '#6366f1' },
      })),
  ];

  const hasManagerInScope = scopedUsers.some((u) => u.role === 'manager');
  const visibleRoleKeys = [
    ...(isAdmin ? ['admin'] : []),
    ...(hasManagerInScope ? ['manager'] : []),
    'team_leader',
    'video_editor',
  ];
  const roleGridClass =
    visibleRoleKeys.length <= 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : visibleRoleKeys.length === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4';

  return (
    <>
      <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Breadcrumb crumbs={['Team & hierarchy']} />
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
            Team &amp; Hierarchy
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Role structure: {visibleRoleKeys.map((rKey) => ROLE_META[rKey].label).join(' → ')}.
          </p>
        </div>
        <div className="flex items-center gap-3 self-start sm:self-auto">
          <div
            role="group"
            aria-label="Team view switcher"
            className="inline-flex items-center rounded-2xl bg-[var(--surface)] border border-[var(--line)] p-1 shadow-[0_4px_14px_-4px_rgba(15,23,42,0.12)]"
          >
            <button
              type="button"
              onClick={() => setViewMode('list')}
              title="Team Directory (List)"
              aria-label="Team Directory List View"
              aria-pressed={viewMode === 'list'}
              className={`h-9 w-11 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-[#1d2875] theme-hero-gradient text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-300 hover:text-[var(--ink)] hover:bg-[var(--surface-2)]'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('tree')}
              title="Organization Hierarchy (Tree)"
              aria-label="Organization Tree Hierarchy View"
              aria-pressed={viewMode === 'tree'}
              className={`h-9 w-11 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                viewMode === 'tree'
                  ? 'bg-[#1d2875] theme-hero-gradient text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-300 hover:text-[var(--ink)] hover:bg-[var(--surface-2)]'
              }`}
            >
              <Network className="h-4 w-4" />
            </button>
          </div>
          {isAdmin && (
            <button
              onClick={openAddModal}
              className="ui-btn-primary"
            >
              <Plus className="h-4 w-4" /> Add Team Member
            </button>
          )}
        </div>
      </div>

      {/* Role Permissions Legend */}
      <div className={`grid ${roleGridClass} gap-3.5`}>
        {visibleRoleKeys.map((rKey) => {
          const meta = ROLE_META[rKey];
          const count = scopedUsers.filter((u) => u.role === rKey).length;
          return (
            <div
              key={rKey}
              className="ui-card-interactive p-4 space-y-2 relative overflow-hidden"
            >
              <div className="flex items-center justify-between">
                <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                  {meta.label}
                </span>
                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 px-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                  {count}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">{meta.description}</p>
            </div>
          );
        })}
      </div>

      {/* Visual Reporting Org Tree */}
      {viewMode === 'tree' && (
      <div className="ui-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-indigo-500" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Organization Tree ({scopedUsers.length} member{scopedUsers.length === 1 ? '' : 's'})
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            {isAdmin
              ? 'Full organization visibility'
              : currentUser?.teamName
              ? `${currentUser.teamName} (${scopedUsers.length} member${scopedUsers.length === 1 ? '' : 's'})`
              : `${scopedUsers.length} member${scopedUsers.length === 1 ? '' : 's'}`}
          </span>
        </div>

        <div className="space-y-3">
          {orgRoots.map((root) => (
            <HierarchyNode
              key={root.id}
              node={root}
              tasksByUser={tasksByUser}
              currentUserId={currentUser?.id}
              visibleSet={visibleSet}
            />
          ))}
        </div>
      </div>
      )}

      {/* Team Directory Table */}
      {viewMode === 'list' && (
      <div className="ui-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-sky-500" />
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Team Directory{!isAdmin && currentUser?.teamName ? ` · ${currentUser.teamName}` : ''}
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-4">Member</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Team Name</th>
                <th className="py-2.5 px-3">Reports To</th>
                <th className="py-2.5 px-3">Company Scope</th>
                <th className="py-2.5 px-3">Status</th>
                {isAdmin && <th className="py-2.5 pl-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {scopedUsers.map((u) => {
                const roleMeta = ROLE_META[u.role] || ROLE_META.video_editor;
                const mgr = u.managerId ? userLookup[u.managerId] : null;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="h-8 w-8 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0"
                          style={{ backgroundColor: u.avatarColor || '#6366f1' }}
                        >
                          {getInitials(u.name)}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {u.name} {u.id === currentUser?.id ? '(You)' : ''}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            @{u.username} • {u.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${roleMeta.badge}`}>
                        {roleMeta.label}
                      </span>
                      <div className="text-[11px] text-slate-400 mt-0.5">{u.title}</div>
                    </td>
                    <td className="py-3 px-3">
                      {editingTeamUserId === u.id ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            autoFocus
                            value={editingTeamValue}
                            onChange={(e) => setEditingTeamValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                saveInlineTeamName(u.id);
                              } else if (e.key === 'Escape') {
                                setEditingTeamUserId(null);
                              }
                            }}
                            placeholder="Set team name..."
                            className="ui-input-sm w-36 rounded-lg px-2 py-1 text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={() => saveInlineTeamName(u.id)}
                            className="p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 rounded cursor-pointer"
                            title="Save team name"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingTeamUserId(null)}
                            className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
                            title="Cancel"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 group">
                          {u.teamName ? (
                            <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200">
                              {u.teamName}
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">Unassigned</span>
                          )}
                          {canEditTeamName && (isAdmin || visibleSet.has(u.id)) && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTeamUserId(u.id);
                                setEditingTeamValue(u.teamName || '');
                              }}
                              className="rounded p-0.5 text-slate-400 opacity-70 group-hover:opacity-100 hover:text-indigo-600 cursor-pointer"
                              title="Set team name"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {mgr ? mgr.name : <span className="text-slate-400">Top Level</span>}
                    </td>
                    <td className="py-3 px-3">
                      {u.role === 'admin' ? (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">All Companies</span>
                      ) : !u.companyIds?.length ? (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">Assigned Tasks / Projects</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {u.companyIds.map((cid) => (
                            <span
                              key={cid}
                              className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-600 dark:text-slate-300"
                            >
                              {compLookup[cid]?.name || 'Company'}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      {u.isActive ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                          <UserCheck className="h-3 w-3" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/12 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                          <UserX className="h-3 w-3" /> Inactive
                        </span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEditModal(u)}
                            className="rounded-lg p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            title="Edit member"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {u.id !== currentUser?.id && (
                            <>
                              <button
                                onClick={() => onUpdateUser(u.id, { isActive: !u.isActive })}
                                className="rounded-lg p-1.5 text-slate-400 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                title={u.isActive ? 'Deactivate' : 'Activate'}
                              >
                                <Shield className="h-3.5 w-3.5" />
                              </button>
                              <button
                                onClick={() => onDeleteUser(u.id)}
                                className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                                title="Delete member"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}
      </div>

      {/* Add / Edit Member Modal (Admin) */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs" onClick={closeModal} />
          <div className="relative z-10 w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xl overflow-hidden animate-fade-up max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 shrink-0">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {editingUser ? `Edit ${editingUser.name}` : 'Add Team Member'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              key={editingUser ? editingUser.id : 'new-member'}
              onSubmit={handleSubmit}
              autoComplete="off"
              className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0"
            >
              {error && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="ui-label">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    name="member_full_name"
                    autoComplete="off"
                    required
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    className="ui-input py-2"
                  />
                </div>
                <div>
                  <label className="ui-label">
                    Username *
                  </label>
                  <input
                    type="text"
                    name="member_username"
                    autoComplete="off"
                    required
                    value={form.username}
                    onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
                    className="ui-input py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="ui-label">
                    Email *
                  </label>
                  <input
                    type="email"
                    name="member_email"
                    autoComplete="off"
                    required
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    className="ui-input py-2"
                  />
                </div>
                <div>
                  <label className="ui-label">
                    {editingUser ? 'Reset Password (optional)' : 'Initial Password *'}
                  </label>
                  <PasswordInput
                    name="member_password"
                    autoComplete="new-password"
                    required={!editingUser}
                    placeholder={editingUser ? 'Leave blank to keep current' : 'Min 6 characters'}
                    value={form.password}
                    onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                    className="ui-input py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="ui-label">
                    Hierarchy Role
                  </label>
                  <SelectDropdown
                    value={form.role}
                    onChange={(val) => setForm((p) => ({ ...p, role: val }))}
                    options={roleDropdownOptions}
                    ariaLabel="Hierarchy Role"
                    triggerClassName="w-full"
                  />
                </div>
                <div>
                  <label className="ui-label">
                    Reports To (Manager / Lead)
                  </label>
                  <SelectDropdown
                    value={form.managerId}
                    onChange={(val) => setForm((p) => ({ ...p, managerId: val }))}
                    options={managerDropdownOptions}
                    ariaLabel="Reports To"
                    triggerClassName="w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="ui-label">
                    Job Title
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g., Senior Video Editor, Post-Production Lead"
                    className="ui-input py-2"
                  />
                </div>
                <div>
                  <label className="ui-label">
                    Team Name
                  </label>
                  <input
                    type="text"
                    value={form.teamName}
                    onChange={(e) => setForm((p) => ({ ...p, teamName: e.target.value }))}
                    placeholder="e.g., Post-Production Alpha, Motion Squad"
                    className="ui-input py-2"
                  />
                  {existingTeamNames.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {existingTeamNames.map((tName) => {
                        const active = form.teamName.trim().toLowerCase() === tName.toLowerCase();
                        return (
                          <button
                            key={tName}
                            type="button"
                            onClick={() => setForm((p) => ({ ...p, teamName: tName }))}
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                              active
                                ? 'border-indigo-400 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300'
                            }`}
                          >
                            {tName}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-slate-500">Avatar Color:</span>
                {COLOR_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, avatarColor: c }))}
                    className={`h-5 w-5 rounded-full cursor-pointer ${
                      form.avatarColor === c ? 'ring-2 ring-offset-2 ring-indigo-500 dark:ring-offset-slate-900' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>

              {form.role !== 'admin' && companies.length > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <Building2 className="h-3.5 w-3.5 text-indigo-500" />
                      Company Access Scope
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {form.companyIds.length === 0 ? 'Assigned tasks/projects only' : `${form.companyIds.length} selected`}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {companies.map((c) => {
                      const active = form.companyIds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleCompanyScope(c.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                            active
                              ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {active && <Check className="h-3 w-3" />}
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={closeModal}
                  className="ui-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="ui-btn-primary"
                >
                  {saving ? 'Saving...' : editingUser ? 'Save Member' : 'Create Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
