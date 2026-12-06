import React, { useEffect, useState, useCallback } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { api, getAuthToken, setAuthToken } from './api/client';
import { getTodayStr } from './utils/date';
import LoginView from './components/LoginView';
import Sidebar from './components/Sidebar';
import TopNav from './components/TopNav';
import DashboardView from './components/DashboardView';
import TasksView from './components/TasksView';
import CalendarView from './components/CalendarView';
import HistoryView from './components/HistoryView';
import TeamView from './components/TeamView';
import EntitiesView from './components/EntitiesView';
import AttendanceView from './components/AttendanceView';
import TaskModal from './components/TaskModal';
import DbBackupModal from './components/DbBackupModal';
import PasswordModal from './components/PasswordModal';
import MissedAttendanceModal from './components/MissedAttendanceModal';
import { BrandMark } from './components/BrandLogo';

const DEFAULT_FILTERS = {
  scope: 'all',
  tab: 'all',
  search: '',
  categoryId: '',
  companyId: '',
  projectId: '',
  assigneeId: '',
  priority: '',
  status: '',
  assignedDate: '',
  dueDate: '',
  sortBy: 'dueDate',
};

const EMPTY_WORKSPACE = {
  currentUser: null,
  users: [],
  categories: [],
  companies: [],
  projects: [],
  tasks: [],
  history: [],
  attendance: [],
  scope: {
    visibleUserIds: [],
    assignableUserIds: [],
    subordinateIds: [],
    visibleCompanyIds: [],
  },
  meta: {},
};

export default function App() {
  const [token, setToken] = useState(() => getAuthToken());
  const [workspace, setWorkspace] = useState(EMPTY_WORKSPACE);
  const [loading, setLoading] = useState(Boolean(getAuthToken()));
  const [error, setError] = useState('');
  const [activeView, setActiveView] = useState('dashboard');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('teampulse-theme') === 'dark';
  });

  const [taskModalState, setTaskModalState] = useState({
    isOpen: false,
    task: null,
    prefill: null,
  });
  const [dbModalOpen, setDbModalOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [pendingAttendance, setPendingAttendance] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('teampulse-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('teampulse-theme', 'light');
    }
  }, [darkMode]);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 2600);
  }, []);

  const handleLogout = useCallback(() => {
    setAuthToken('');
    setToken('');
    setWorkspace(EMPTY_WORKSPACE);
    setPendingAttendance(null);
    setFilters(DEFAULT_FILTERS);
    setActiveView('dashboard');
  }, []);

  const loadWorkspace = useCallback(async () => {
    if (!getAuthToken()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [data, pendingRes] = await Promise.all([
        api.getWorkspace(),
        api.getPendingAttendance(getTodayStr()).catch(() => ({ pending: null })),
      ]);
      setWorkspace(data);
      setPendingAttendance(pendingRes?.pending || null);
    } catch (err) {
      const msg = err.message || 'Unable to connect to FE TeamPulse API.';
      if (msg.toLowerCase().includes('token') || msg.toLowerCase().includes('sign in') || msg.toLowerCase().includes('session')) {
        handleLogout();
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, [handleLogout]);

  useEffect(() => {
    if (token) {
      loadWorkspace();
    } else {
      setLoading(false);
    }
  }, [token, loadWorkspace]);

  async function handleLoginSuccess({ token: newToken }) {
    setAuthToken(newToken);
    setToken(newToken);
    setActiveView('dashboard');
    setFilters(DEFAULT_FILTERS);
  }

  function mergeHistoryEntries(prevHistory = [], incoming = []) {
    const list = Array.isArray(incoming) ? incoming : [incoming];
    const seen = new Set(prevHistory.map((h) => h.id));
    const additions = list.filter((e) => e && e.id && !seen.has(e.id));
    if (additions.length === 0) return prevHistory;
    return [...additions, ...prevHistory]
      .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
      .slice(0, 500);
  }

  function canKeepTaskInView(task, prevWorkspace) {
    const user = prevWorkspace?.currentUser;
    if (!task || !user) return false;
    if (user.role === 'admin') return true;
    if (user.role === 'team_leader') {
      const visible = prevWorkspace?.scope?.visibleUserIds || [];
      return visible.includes(task.assigneeId);
    }
    return task.assigneeId === user.id;
  }

  // Task handlers
  async function handleSaveTask(payload) {
    if (taskModalState.task) {
      const updated = await api.updateTask(taskModalState.task.id, payload);
      setWorkspace((prev) => {
        const keep = canKeepTaskInView(updated, prev);
        return {
          ...prev,
          tasks: keep
            ? prev.tasks.map((t) => (t.id === updated.id ? updated : t))
            : prev.tasks.filter((t) => t.id !== updated.id),
          history: keep ? mergeHistoryEntries(prev.history, updated.history) : prev.history,
        };
      });
      showToast('Task updated');
    } else {
      const created = await api.createTask(payload);
      setWorkspace((prev) => {
        const keep = canKeepTaskInView(created, prev);
        return {
          ...prev,
          tasks: keep ? [created, ...prev.tasks] : prev.tasks,
          history: keep ? mergeHistoryEntries(prev.history, created.history) : prev.history,
        };
      });
      showToast('Task created');
    }
  }

  async function handleToggleTaskDone(task) {
    try {
      const nextStatus = task.status === 'done' ? 'todo' : 'done';
      const updated = await api.updateTask(task.id, { status: nextStatus });
      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === updated.id ? updated : t)),
        history: mergeHistoryEntries(prev.history, updated.history),
      }));
    } catch (err) {
      showToast(err.message || 'Unable to update task', 'error');
    }
  }

  async function handleUpdateTask(id, updates) {
    try {
      const updated = await api.updateTask(id, updates);
      setWorkspace((prev) => {
        const keep = canKeepTaskInView(updated, prev);
        return {
          ...prev,
          tasks: keep
            ? prev.tasks.map((t) => (t.id === updated.id ? updated : t))
            : prev.tasks.filter((t) => t.id !== updated.id),
          history: keep ? mergeHistoryEntries(prev.history, updated.history) : prev.history,
        };
      });
    } catch (err) {
      showToast(err.message || 'Unable to update task', 'error');
    }
  }

  async function handleDeleteTask(id) {
    try {
      const result = await api.deleteTask(id);
      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
        history: mergeHistoryEntries(prev.history, result?.historyEntry ? [result.historyEntry] : []),
      }));
      showToast('Task deleted');
    } catch (err) {
      showToast(err.message || 'Unable to delete task', 'error');
    }
  }

  // Team / User handlers
  async function handleCreateUser(payload) {
    await api.createUser(payload);
    await loadWorkspace();
    showToast('Team member added');
  }

  async function handleUpdateUser(id, updates) {
    await api.updateUser(id, updates);
    await loadWorkspace();
    showToast('Team member updated');
  }

  async function handleUpdateTeamName(id, teamName) {
    await api.updateUserTeamName(id, teamName);
    await loadWorkspace();
    showToast('Team name updated');
  }

  async function handleDeleteUser(id) {
    await api.deleteUser(id);
    await loadWorkspace();
    showToast('Team member removed');
  }

  // Company, Project & Category handlers
  async function handleCreateCompany(payload) {
    await api.createCompany(payload);
    await loadWorkspace();
    showToast('Company added');
  }

  async function handleUpdateCompany(id, updates) {
    await api.updateCompany(id, updates);
    await loadWorkspace();
    showToast('Company updated');
  }

  async function handleDeleteCompany(id) {
    await api.deleteCompany(id);
    await loadWorkspace();
    showToast('Company removed');
  }

  async function handleCreateProject(payload) {
    const created = await api.createProject(payload);
    setWorkspace((prev) => ({ ...prev, projects: [...prev.projects, created] }));
    showToast('Project added');
    return created;
  }

  async function handleUpdateProject(id, updates) {
    const updated = await api.updateProject(id, updates);
    setWorkspace((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === id ? updated : p)),
    }));
    showToast('Project updated');
  }

  async function handleDeleteProject(id) {
    await api.deleteProject(id);
    await loadWorkspace();
    showToast('Project removed');
  }

  async function handleCreateCategory(payload) {
    const created = await api.createCategory(payload);
    setWorkspace((prev) => ({ ...prev, categories: [...prev.categories, created] }));
    showToast('Category added');
  }

  async function handleUpdateCategory(id, updates) {
    const updated = await api.updateCategory(id, updates);
    setWorkspace((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c.id === id ? updated : c)),
    }));
    showToast('Category updated');
  }

  async function handleDeleteCategory(id) {
    await api.deleteCategory(id);
    await loadWorkspace();
    showToast('Category removed');
  }

  async function handleResetWorkspace() {
    const { token: freshToken, workspace: freshWs } = await api.resetWorkspace();
    setAuthToken(freshToken);
    setToken(freshToken);
    setWorkspace(freshWs);
    showToast('Workspace reset to demo hierarchy');
  }

  function handleNavigateTasks(preset = {}) {
    setFilters({ ...DEFAULT_FILTERS, ...preset });
    setActiveView('tasks');
  }

  function handleQuickCompanyFilter(companyId) {
    setFilters({ ...DEFAULT_FILTERS, companyId });
    setActiveView('tasks');
  }

  if (!token) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  const currentUser = workspace.currentUser;

  return (
    <div className="min-h-screen flex flex-col text-[var(--ink)] overflow-x-clip relative">
      {/* Subtle two-tone FE TeamPulse emblem + pulse watermark across workspace pages */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 lg:left-64 z-0 flex items-center justify-center overflow-hidden select-none opacity-[0.06] dark:opacity-[0.055]"
      >
        <BrandMark
          className="w-[340px] h-[340px] sm:w-[440px] sm:h-[440px] text-[#931d34] dark:text-[#f2556d]"
          pulseClassName="text-[#2e4391] dark:text-white"
        />
      </div>

      <TopNav
        currentUser={currentUser}
        searchValue={filters.search}
        onSearch={(value) => {
          setFilters((prev) => ({ ...prev, search: value }));
          setActiveView('tasks');
        }}
        onCreate={() => setTaskModalState({ isOpen: true, task: null, prefill: null })}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onOpenDbModal={() => setDbModalOpen(true)}
        onOpenPasswordModal={() => setPasswordModalOpen(true)}
        onLogout={handleLogout}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
      />

      <div className="flex flex-1 min-h-0 relative z-10">
      <Sidebar
        currentUser={currentUser}
        activeView={activeView}
        onSelectView={setActiveView}
        tasks={workspace.tasks}
        companies={workspace.companies}
        categories={workspace.categories}
        selectedCompanyFilter={filters.companyId}
        onQuickCompanyFilter={handleQuickCompanyFilter}
        onNavigateTasks={handleNavigateTasks}
        onOpenDbModal={() => setDbModalOpen(true)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Main Content */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-10 py-6 max-w-[1440px] w-full mx-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3 text-[var(--muted)]">
              <RefreshCw className="h-7 w-7 animate-spin text-[#2a3693] dark:text-[#b3b9dc]" />
              <p className="text-sm font-medium">Loading FE TeamPulse workspace...</p>
            </div>
          ) : error ? (
            <div className="ui-card border-rose-200 dark:border-rose-900 p-8 text-center max-w-lg mx-auto my-12 space-y-3">
              <AlertCircle className="h-10 w-10 text-rose-500 mx-auto" />
              <h2 className="font-display text-lg font-bold text-[var(--ink)]">Connection Error</h2>
              <p className="text-sm text-[var(--muted)]">{error}</p>
              <button
                onClick={loadWorkspace}
                className="ui-btn-primary text-xs"
              >
                Retry Connection
              </button>
            </div>
          ) : (
            <>
              {activeView === 'dashboard' && (
                <DashboardView
                  currentUser={currentUser}
                  users={workspace.users}
                  visibleUserIds={workspace.scope?.visibleUserIds || []}
                  tasks={workspace.tasks}
                  attendance={workspace.attendance || []}
                  categories={workspace.categories}
                  companies={workspace.companies}
                  projects={workspace.projects}
                  onToggleTaskDone={handleToggleTaskDone}
                  onEditTask={(task) => setTaskModalState({ isOpen: true, task, prefill: null })}
                  onOpenNewTask={(prefill) => setTaskModalState({ isOpen: true, task: null, prefill })}
                  onNavigateTasks={handleNavigateTasks}
                  onNavigateAttendance={() => setActiveView('attendance')}
                />
              )}

              {activeView === 'tasks' && (
                <TasksView
                  currentUser={currentUser}
                  users={workspace.users}
                  visibleUserIds={workspace.scope?.visibleUserIds || []}
                  tasks={workspace.tasks}
                  categories={workspace.categories}
                  companies={workspace.companies}
                  projects={workspace.projects}
                  filters={filters}
                  onChangeFilters={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
                  onResetFilters={() => setFilters(DEFAULT_FILTERS)}
                  onToggleTaskDone={handleToggleTaskDone}
                  onUpdateTask={handleUpdateTask}
                  onEditTask={(task) => setTaskModalState({ isOpen: true, task, prefill: null })}
                  onDeleteTask={handleDeleteTask}
                  onOpenNewTask={(prefill) => setTaskModalState({ isOpen: true, task: null, prefill })}
                />
              )}

              {activeView === 'calendar' && (
                <CalendarView
                  users={workspace.users}
                  visibleUserIds={workspace.scope?.visibleUserIds || []}
                  tasks={workspace.tasks}
                  categories={workspace.categories}
                  companies={workspace.companies}
                  projects={workspace.projects}
                  onEditTask={(task) => setTaskModalState({ isOpen: true, task, prefill: null })}
                  onToggleTaskDone={handleToggleTaskDone}
                  onOpenNewTask={(prefill) => setTaskModalState({ isOpen: true, task: null, prefill })}
                />
              )}

              {activeView === 'attendance' && (
                <AttendanceView
                  currentUser={currentUser}
                  users={workspace.users}
                  initialAttendance={workspace.attendance || []}
                  onToast={showToast}
                  onRecordSaved={(saved) =>
                    setWorkspace((prev) => ({
                      ...prev,
                      attendance: [
                        saved,
                        ...(prev.attendance || []).filter(
                          (a) => !(a.userId === saved.userId && a.date === saved.date)
                        ),
                      ],
                    }))
                  }
                  onRecordDeleted={(recId) =>
                    setWorkspace((prev) => ({
                      ...prev,
                      attendance: (prev.attendance || []).filter((a) => a.id !== recId),
                    }))
                  }
                />
              )}

              {activeView === 'history' && (
                <HistoryView
                  currentUser={currentUser}
                  users={workspace.users}
                  tasks={workspace.tasks}
                  history={workspace.history}
                  categories={workspace.categories}
                  companies={workspace.companies}
                  projects={workspace.projects}
                  onEditTask={(task) => setTaskModalState({ isOpen: true, task, prefill: null })}
                />
              )}

              {activeView === 'team' && (
                <TeamView
                  currentUser={currentUser}
                  users={workspace.users}
                  companies={workspace.companies}
                  tasks={workspace.tasks}
                  visibleUserIds={workspace.scope?.visibleUserIds || []}
                  onCreateUser={handleCreateUser}
                  onUpdateUser={handleUpdateUser}
                  onUpdateTeamName={handleUpdateTeamName}
                  onDeleteUser={handleDeleteUser}
                />
              )}

              {activeView === 'entities' && (
                <EntitiesView
                  currentUser={currentUser}
                  tasks={workspace.tasks}
                  companies={workspace.companies}
                  categories={workspace.categories}
                  projects={workspace.projects}
                  onCreateCompany={handleCreateCompany}
                  onUpdateCompany={handleUpdateCompany}
                  onDeleteCompany={handleDeleteCompany}
                  onCreateCategory={handleCreateCategory}
                  onUpdateCategory={handleUpdateCategory}
                  onDeleteCategory={handleDeleteCategory}
                  onCreateProject={handleCreateProject}
                  onUpdateProject={handleUpdateProject}
                  onDeleteProject={handleDeleteProject}
                />
              )}
            </>
          )}
        </main>
      </div>
      </div>

      {/* Modals */}
      <TaskModal
        isOpen={taskModalState.isOpen}
        initialTask={taskModalState.task}
        prefill={taskModalState.prefill}
        currentUser={currentUser}
        users={workspace.users}
        assignableUserIds={workspace.scope?.assignableUserIds || []}
        categories={workspace.categories}
        companies={workspace.companies}
        projects={workspace.projects}
        onCreateProject={handleCreateProject}
        onClose={() => setTaskModalState({ isOpen: false, task: null, prefill: null })}
        onSave={handleSaveTask}
      />

      {currentUser?.role === 'admin' && (
        <DbBackupModal
          isOpen={dbModalOpen}
          currentUser={currentUser}
          workspace={workspace}
          onClose={() => setDbModalOpen(false)}
          onResetWorkspace={handleResetWorkspace}
        />
      )}

      <PasswordModal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        onSuccess={(msg) => showToast(msg)}
      />

      <MissedAttendanceModal
        pending={pendingAttendance}
        onLogout={handleLogout}
        onResolved={({ resolved, nextPending }) => {
          setPendingAttendance(nextPending || null);
          if (resolved) {
            setWorkspace((prev) => ({
              ...prev,
              attendance: [
                resolved,
                ...(prev.attendance || []).filter(
                  (a) => !(a.userId === resolved.userId && a.date === resolved.date)
                ),
              ],
            }));
            showToast(`Marked ${resolved.code} for ${resolved.date}`);
          }
        }}
      />

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-lg animate-fade-up ${toast.type === 'error'
            ? 'bg-rose-600 text-white'
            : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
            }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
