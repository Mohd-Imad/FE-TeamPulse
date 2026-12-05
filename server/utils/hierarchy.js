export const VALID_ROLES = ['admin', 'manager', 'team_leader', 'video_editor'];

export const ROLE_LEVELS = {
  video_editor: 1,
  team_leader: 2,
  manager: 3,
  admin: 4,
};

export function hasWorkspaceWideVisibility(role) {
  return role === 'admin' || role === 'team_leader';
}

export function isSupervisorRole(role) {
  return role === 'admin' || role === 'team_leader';
}

export function getSubordinateIds(users = [], rootUserId) {
  const root = String(rootUserId || '');
  if (!root) return new Set();

  const byManager = new Map();
  users.forEach((u) => {
    const uid = String(u.id || u._id);
    const mid = u.managerId ? String(u.managerId) : '';
    if (!mid) return;
    if (!byManager.has(mid)) byManager.set(mid, []);
    byManager.get(mid).push(uid);
  });

  const visited = new Set();
  const queue = [root];
  while (queue.length > 0) {
    const cur = queue.shift();
    const children = byManager.get(cur) || [];
    for (const childId of children) {
      if (childId !== root && !visited.has(childId)) {
        visited.add(childId);
        queue.push(childId);
      }
    }
  }
  return visited;
}

export function wouldCreateCycle(users = [], userId, nextManagerId) {
  const uid = String(userId || '');
  const mid = String(nextManagerId || '');
  if (!uid || !mid) return false;
  if (uid === mid) return true;
  const subs = getSubordinateIds(users, uid);
  return subs.has(mid);
}

export function getVisibleUserIds(users = [], currentUser) {
  if (!currentUser) return new Set();
  const uid = String(currentUser.id || currentUser._id);
  if (hasWorkspaceWideVisibility(currentUser.role)) {
    return new Set(users.map((u) => String(u.id || u._id)));
  }
  return new Set([uid]);
}

export function getAssignableUserIds(users = [], currentUser) {
  if (!currentUser) return new Set();
  const activeUsers = users.filter((u) => u.isActive !== false);
  const canAssignAdmin = hasWorkspaceWideVisibility(currentUser.role);

  return new Set(
    activeUsers
      .filter((u) => canAssignAdmin || u.role !== 'admin')
      .map((u) => String(u.id || u._id))
  );
}

export function getVisibleCompanyIds(companies = [], currentUser, context = {}) {
  if (!currentUser) return new Set();
  if (hasWorkspaceWideVisibility(currentUser.role)) {
    return new Set(companies.map((c) => String(c.id || c._id)));
  }

  const scoped = Array.isArray(currentUser.companyIds)
    ? currentUser.companyIds.map((id) => String(id)).filter(Boolean)
    : [];
  if (scoped.length > 0) {
    return new Set(scoped);
  }

  // Non-admin/non-team-leader users only see companies tied to tasks assigned to them.
  const uid = String(currentUser.id || currentUser._id);
  const { tasks = [] } = context;
  const derived = new Set();

  tasks.forEach((t) => {
    if (!t.companyId) return;
    if (String(t.assigneeId || '') === uid) {
      derived.add(String(t.companyId));
    }
  });

  return derived;
}

export function canAccessCompany(companyId, currentUser, visibleCompanyIds) {
  if (!companyId) return true;
  if (hasWorkspaceWideVisibility(currentUser?.role)) return true;
  return visibleCompanyIds.has(String(companyId));
}

export function canViewTask(task, currentUser, _visibleUserIds, visibleCompanyIds) {
  if (!currentUser || !task) return false;
  if (hasWorkspaceWideVisibility(currentUser.role)) return true;

  const uid = String(currentUser.id || currentUser._id);
  if (String(task.assigneeId || '') !== uid) return false;

  if (task.companyId && !visibleCompanyIds.has(String(task.companyId))) {
    return false;
  }
  return true;
}

export function canEditTask(task, currentUser, _visibleUserIds, visibleCompanyIds) {
  if (!currentUser || !task) return false;
  if (hasWorkspaceWideVisibility(currentUser.role)) return true;

  const uid = String(currentUser.id || currentUser._id);
  if (String(task.assigneeId || '') !== uid) return false;

  if (task.companyId && !visibleCompanyIds.has(String(task.companyId))) {
    return false;
  }
  return true;
}

export function canDeleteTask(task, currentUser, _visibleUserIds, visibleCompanyIds) {
  if (!currentUser || !task) return false;
  if (hasWorkspaceWideVisibility(currentUser.role)) return true;

  const uid = String(currentUser.id || currentUser._id);
  const assigneeId = String(task.assigneeId || '');
  const createdBy = String(task.createdBy || '');

  if (task.companyId && !visibleCompanyIds.has(String(task.companyId))) {
    return false;
  }
  return createdBy === uid && assigneeId === uid;
}
