export const PRIORITY_META = {
  urgent: {
    label: 'Urgent',
    badge: 'bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
    dot: 'bg-rose-600',
    iconClass: 'text-rose-600 dark:text-rose-400',
    weight: 4,
  },
  high: {
    label: 'High',
    badge: 'bg-orange-50 text-orange-700 border-orange-200/70 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30',
    dot: 'bg-orange-500',
    iconClass: 'text-orange-500 dark:text-orange-400',
    weight: 3,
  },
  medium: {
    label: 'Medium',
    badge: 'bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
    dot: 'bg-amber-500',
    iconClass: 'text-amber-500 dark:text-amber-400',
    weight: 2,
  },
  low: {
    label: 'Low',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200/70 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
    dot: 'bg-indigo-500',
    iconClass: 'text-indigo-500 dark:text-indigo-400',
    weight: 1,
  },
};

export const STATUS_META = {
  todo: {
    label: 'To Do',
    badge:
      'bg-slate-100 text-slate-700 border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dot: 'bg-slate-400',
  },
  in_progress: {
    label: 'In Progress',
    badge:
      'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
    dot: 'bg-indigo-500',
  },
  done: {
    label: 'Done',
    badge:
      'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
    dot: 'bg-emerald-500',
  },
};

export const ROLE_META = {
  admin: {
    label: 'Admin',
    level: 4,
    dot: 'bg-indigo-500',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
    description: 'Full access to all members, companies, projects & tasks',
  },
  manager: {
    label: 'Manager',
    level: 3,
    dot: 'bg-sky-500',
    badge: 'bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
    description: 'Views and executes own assigned Company & POC tasks',
  },
  team_leader: {
    label: 'Team Leader',
    level: 2,
    dot: 'bg-violet-500',
    badge: 'bg-violet-50 text-violet-700 border-violet-200/80 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
    description: 'Manages tasks & attendance strictly for their own team',
  },
  video_editor: {
    label: 'Video Editor',
    level: 1,
    dot: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
    description: 'Views and executes own assigned Company & POC tasks',
  },
};

export const COLOR_PALETTE = [
  '#6366f1',
  '#3b82f6',
  '#0ea5e9',
  '#14b8a6',
  '#10b981',
  '#f59e0b',
  '#f97316',
  '#ef4444',
  '#ec4899',
  '#8b5cf6',
  '#64748b',
];

export function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getCategoryKind(category) {
  const slug = (category?.slug || category?.name || '').trim().toLowerCase();
  if (slug === 'company') return 'company';
  if (slug === 'poc') return 'poc';
  return 'flexible';
}

export function getEntityConfigForCategory(category, companies = []) {
  const kind = getCategoryKind(category);
  if (kind === 'company') {
    return {
      kind,
      allowsStandalone: false,
      label: 'Company',
      companyList: companies,
    };
  }
  return {
    kind,
    allowsStandalone: true,
    label: 'Company / Standalone POC',
    companyList: companies,
  };
}

export const HISTORY_ACTION_META = {
  created: {
    label: 'Created',
    badge: 'bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
    dot: 'bg-sky-500',
  },
  completed: {
    label: 'Completed',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
    dot: 'bg-emerald-500',
  },
  reopened: {
    label: 'Reopened',
    badge: 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
    dot: 'bg-amber-500',
  },
  reassigned: {
    label: 'Reassigned',
    badge: 'bg-violet-50 text-violet-700 border-violet-200/80 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
    dot: 'bg-violet-500',
  },
  status_changed: {
    label: 'Status',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
    dot: 'bg-indigo-500',
  },
  updated: {
    label: 'Updated',
    badge: 'bg-slate-100 text-slate-700 border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dot: 'bg-slate-400',
  },
  deleted: {
    label: 'Deleted',
    badge: 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
    dot: 'bg-rose-500',
  },
};

export function getTaskHistoryList(task) {
  if (!task) return [];
  const base = Array.isArray(task.history) ? [...task.history] : [];
  return base.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
}

export function buildGlobalHistoryList(tasks = [], storedHistory = []) {
  const byId = new Map();
  (Array.isArray(storedHistory) ? storedHistory : []).forEach((e) => {
    if (e?.id) byId.set(e.id, e);
  });
  tasks.forEach((task) => {
    (Array.isArray(task.history) ? task.history : []).forEach((e) => {
      if (e?.id && !byId.has(e.id)) byId.set(e.id, e);
    });
  });
  return Array.from(byId.values()).sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
}

export const ATTENDANCE_CODES = ['P', 'WFH', 'HD', 'CL', 'SL', 'OT', 'MISSED'];

export const ATTENDANCE_META = {
  P: {
    code: 'P',
    label: 'Present',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
    activeBtn: 'bg-emerald-600 text-white border-emerald-600 shadow-xs shadow-emerald-600/25',
    dot: 'bg-emerald-500',
  },
  WFH: {
    code: 'WFH',
    label: 'Work From Home',
    badge: 'bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
    activeBtn: 'bg-sky-600 text-white border-sky-600 shadow-xs shadow-sky-600/25',
    dot: 'bg-sky-500',
  },
  HD: {
    code: 'HD',
    label: 'Half Day',
    badge: 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
    activeBtn: 'bg-amber-500 text-white border-amber-500 shadow-xs shadow-amber-500/25',
    dot: 'bg-amber-500',
  },
  CL: {
    code: 'CL',
    label: 'Casual Leave',
    badge: 'bg-violet-50 text-violet-700 border-violet-200/80 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
    activeBtn: 'bg-violet-600 text-white border-violet-600 shadow-xs shadow-violet-600/25',
    dot: 'bg-violet-500',
  },
  SL: {
    code: 'SL',
    label: 'Sick Leave',
    badge: 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
    activeBtn: 'bg-rose-600 text-white border-rose-600 shadow-xs shadow-rose-600/25',
    dot: 'bg-rose-500',
  },
  OT: {
    code: 'OT',
    label: 'Overtime',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
    activeBtn: 'bg-indigo-600 text-white border-indigo-600 shadow-xs shadow-indigo-600/25',
    dot: 'bg-indigo-500',
  },
  MISSED: {
    code: 'MISSED',
    label: 'Missed Punch',
    badge: 'bg-orange-50 text-orange-700 border-orange-200/80 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30',
    activeBtn: 'bg-orange-600 text-white border-orange-600 shadow-xs shadow-orange-600/25',
    dot: 'bg-orange-500',
  },
};

/** Return users belonging to currentUser's respective team (excluding Admin for non-admins). */
export function getScopedTeamUsers(users = [], currentUser, { activeOnly = false } = {}) {
  const pool = activeOnly ? users.filter((u) => u.isActive !== false) : users;
  if (!currentUser) return [];
  if (currentUser.role === 'admin') return pool;
  const myTeam = String(currentUser.teamName || '').trim().toLowerCase();
  if (!myTeam) return pool.filter((u) => u.id === currentUser.id);
  return pool.filter(
    (u) =>
      u.id === currentUser.id ||
      (u.role !== 'admin' && String(u.teamName || '').trim().toLowerCase() === myTeam)
  );
}
