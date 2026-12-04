export const PRIORITY_META = {
  urgent: {
    label: 'Urgent',
    badge: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/25',
    dot: 'bg-rose-500',
    weight: 4,
  },
  high: {
    label: 'High',
    badge: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25',
    dot: 'bg-amber-500',
    weight: 3,
  },
  medium: {
    label: 'Medium',
    badge: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25',
    dot: 'bg-sky-500',
    weight: 2,
  },
  low: {
    label: 'Low',
    badge: 'bg-slate-500/12 text-slate-600 dark:text-slate-400 border-slate-500/25',
    dot: 'bg-slate-400',
    weight: 1,
  },
};

export const STATUS_META = {
  todo: {
    label: 'To Do',
    badge:
      'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    dot: 'bg-slate-400',
  },
  in_progress: {
    label: 'In Progress',
    badge: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 border-indigo-500/25',
    dot: 'bg-indigo-500',
  },
  done: {
    label: 'Done',
    badge: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
    dot: 'bg-emerald-500',
  },
};

export const ROLE_META = {
  admin: {
    label: 'Admin',
    level: 4,
    dot: 'bg-indigo-500',
    badge: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30',
    description: 'Full access to all companies, projects, team hierarchy & tasks',
  },
  manager: {
    label: 'Manager',
    level: 3,
    dot: 'bg-sky-500',
    badge: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
    description: 'Manages Team Leaders, Video Editors & projects in reporting tree',
  },
  team_leader: {
    label: 'Team Leader',
    level: 2,
    dot: 'bg-violet-500',
    badge: 'bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/30',
    description: 'Leads assigned Video Editors, delegates tasks & manages projects',
  },
  video_editor: {
    label: 'Video Editor',
    level: 1,
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
    description: 'Executes assigned company & POC video tasks and updates progress',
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
    badge: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25',
    dot: 'bg-sky-500',
  },
  completed: {
    label: 'Completed',
    badge: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
    dot: 'bg-emerald-500',
  },
  reopened: {
    label: 'Reopened',
    badge: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25',
    dot: 'bg-amber-500',
  },
  reassigned: {
    label: 'Reassigned',
    badge: 'bg-violet-500/12 text-violet-600 dark:text-violet-400 border-violet-500/25',
    dot: 'bg-violet-500',
  },
  status_changed: {
    label: 'Status',
    badge: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 border-indigo-500/25',
    dot: 'bg-indigo-500',
  },
  updated: {
    label: 'Updated',
    badge: 'bg-slate-500/12 text-slate-600 dark:text-slate-300 border-slate-500/25',
    dot: 'bg-slate-400',
  },
  deleted: {
    label: 'Deleted',
    badge: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/25',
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
