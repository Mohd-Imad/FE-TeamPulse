const API_BASE = '/api';
const TOKEN_KEY = 'teampulse-token';

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const token = getAuthToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.error) message = err.error;
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }
  return res.json();
}

export const api = {
  getHealth: () => request('/health'),
  getDemoAccounts: () => request('/auth/demo-accounts'),
  login: (identifier, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }),
  me: () => request('/auth/me'),
  changePassword: (currentPassword, newPassword) =>
    request('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  getWorkspace: () => request('/workspace'),
  getWorkspaceInspector: () => request('/workspace/inspector'),
  resetWorkspace: () =>
    request('/workspace/reset', {
      method: 'POST',
    }),
  exportWorkspace: async () => {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/workspace/export`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      let msg = `Export failed (${res.status})`;
      try {
        const err = await res.json();
        if (err?.error) msg = err.error;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    return res.blob();
  },

  createUser: (user) =>
    request('/users', {
      method: 'POST',
      body: JSON.stringify(user),
    }),
  updateUser: (id, updates) =>
    request(`/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),
  updateUserTeamName: (id, teamName) =>
    request(`/users/${id}/team-name`, {
      method: 'PATCH',
      body: JSON.stringify({ teamName }),
    }),
  deleteUser: (id) =>
    request(`/users/${id}`, {
      method: 'DELETE',
    }),

  createTask: (task) =>
    request('/tasks', {
      method: 'POST',
      body: JSON.stringify(task),
    }),
  updateTask: (id, updates) =>
    request(`/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),
  deleteTask: (id) =>
    request(`/tasks/${id}`, {
      method: 'DELETE',
    }),

  createCompany: (comp) =>
    request('/companies', {
      method: 'POST',
      body: JSON.stringify(comp),
    }),
  updateCompany: (id, updates) =>
    request(`/companies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),
  deleteCompany: (id) =>
    request(`/companies/${id}`, {
      method: 'DELETE',
    }),

  createCategory: (cat) =>
    request('/categories', {
      method: 'POST',
      body: JSON.stringify(cat),
    }),
  updateCategory: (id, updates) =>
    request(`/categories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),
  deleteCategory: (id) =>
    request(`/categories/${id}`, {
      method: 'DELETE',
    }),

  createProject: (project) =>
    request('/projects', {
      method: 'POST',
      body: JSON.stringify(project),
    }),
  updateProject: (id, updates) =>
    request(`/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),
  deleteProject: (id) =>
    request(`/projects/${id}`, {
      method: 'DELETE',
    }),

  getAttendance: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.month) qs.set('month', params.month);
    if (params.date) qs.set('date', params.date);
    if (params.userId) qs.set('userId', params.userId);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/attendance${suffix}`);
  },
  getPendingAttendance: (today) =>
    request(`/attendance/pending${today ? `?today=${encodeURIComponent(today)}` : ''}`),
  resolveMissedAttendance: (payload) =>
    request('/attendance/resolve-missed', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  saveAttendance: (payload) =>
    request('/attendance', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  punchIn: (payload = {}) =>
    request('/attendance/punch-in', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  punchOut: (payload = {}) =>
    request('/attendance/punch-out', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteAttendance: (id) =>
    request(`/attendance/${id}`, {
      method: 'DELETE',
    }),
};
