export const VALID_ROLES = ['admin', 'manager', 'team_leader', 'video_editor'];

export const ROLE_LEVELS = {
  video_editor: 1,
  team_leader: 2,
  manager: 3,
  admin: 4,
};

export function hasWorkspaceWideVisibility(role) {
  return role === 'admin';
}

export function isSupervisorRole(role) {
  return role === 'admin' || role === 'team_leader';
}

export function isSameTeam(userA, userB) {
  const teamA = String(userA?.teamName || '').trim().toLowerCase();
  const teamB = String(userB?.teamName || '').trim().toLowerCase();
  return Boolean(teamA && teamB && teamA === teamB);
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
  if (currentUser.role === 'admin') {
    return new Set(users.map((u) => String(u.id || u._id)));
  }
  if (currentUser.role === 'team_leader') {
    const myTeam = String(currentUser.teamName || '').trim().toLowerCase();
    const ids = new Set([uid]);
    if (myTeam) {
      users.forEach((u) => {
        if (u.role !== 'admin' && String(u.teamName || '').trim().toLowerCase() === myTeam) {
          ids.add(String(u.id || u._id));
        }
      });
    }
    return ids;
  }
  return new Set([uid]);
}

export function getAssignableUserIds(users = [], currentUser) {
  if (!currentUser) return new Set();
  const uid = String(currentUser.id || currentUser._id);
  const activeUsers = users.filter((u) => u.isActive !== false);
  if (currentUser.role === 'admin') {
    return new Set(activeUsers.map((u) => String(u.id || u._id)));
  }

  const myTeam = String(currentUser.teamName || '').trim().toLowerCase();
  return new Set(
    activeUsers
      .filter((u) => {
        const targetId = String(u.id || u._id);
        if (targetId === uid) return true;
        if (!myTeam || u.role === 'admin') return false;
        return String(u.teamName || '').trim().toLowerCase() === myTeam;
      })
      .map((u) => String(u.id || u._id))
  );
}

export function getVisibleCompanyIds(companies = [], currentUser, context = {}) {
  if (!currentUser) return new Set();
  if (currentUser.role === 'admin') {
    return new Set(companies.map((c) => String(c.id || c._id)));
  }

  const scoped = Array.isArray(currentUser.companyIds)
    ? currentUser.companyIds.map((id) => String(id)).filter(Boolean)
    : [];
  if (scoped.length > 0) {
    return new Set(scoped);
  }

  // Non-admins see companies tied to tasks assigned to their visible user scope
  const { visibleUserIds, users = [], tasks = [], projects = [] } = context;
  const userSet = visibleUserIds || getVisibleUserIds(users, currentUser);
  const derived = new Set();

  tasks.forEach((t) => {
    if (!t.companyId) return;
    if (userSet.has(String(t.assigneeId || ''))) {
      derived.add(String(t.companyId));
    }
  });

  if (currentUser.role === 'team_leader') {
    projects.forEach((p) => {
      if (!p.companyId) return;
      if (userSet.has(String(p.leadId || '')) || userSet.has(String(p.createdBy || ''))) {
        derived.add(String(p.companyId));
      }
    });
  }

  return derived;
}

export function canAccessCompany(companyId, currentUser, visibleCompanyIds) {
  if (!companyId) return true;
  if (currentUser?.role === 'admin') return true;
  return visibleCompanyIds.has(String(companyId));
}

export function canViewTask(task, currentUser, visibleUserIds, visibleCompanyIds) {
  if (!currentUser || !task) return false;
  if (currentUser.role === 'admin') return true;

  const assigneeId = String(task.assigneeId || '');
  if (!visibleUserIds.has(assigneeId)) return false;

  if (task.companyId && !visibleCompanyIds.has(String(task.companyId))) {
    return false;
  }
  return true;
}

export function canEditTask(task, currentUser, visibleUserIds, visibleCompanyIds) {
  if (!currentUser || !task) return false;
  if (currentUser.role === 'admin') return true;

  const assigneeId = String(task.assigneeId || '');
  if (!visibleUserIds.has(assigneeId)) return false;

  if (task.companyId && !visibleCompanyIds.has(String(task.companyId))) {
    return false;
  }
  return true;
}

export function canDeleteTask(task, currentUser, visibleUserIds, visibleCompanyIds) {
  if (!currentUser || !task) return false;
  if (currentUser.role === 'admin') return true;

  const uid = String(currentUser.id || currentUser._id);
  const assigneeId = String(task.assigneeId || '');
  const createdBy = String(task.createdBy || '');

  if (task.companyId && !visibleCompanyIds.has(String(task.companyId))) {
    return false;
  }
  if (currentUser.role === 'team_leader') {
    return visibleUserIds.has(assigneeId);
  }
  return createdBy === uid && assigneeId === uid;
}
