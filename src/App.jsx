import React, { useEffect, useState, useCallback } from 'react';
import { Menu, Plus, AlertCircle, RefreshCw } from 'lucide-react';
import { api, getAuthToken, setAuthToken } from './api/client';
import LoginView from './components/LoginView';
import Sidebar from './components/Sidebar';
import DashboardView from './components/DashboardView';
import TasksView from './components/TasksView';
import CalendarView from './components/CalendarView';
import HistoryView from './components/HistoryView';
import TeamView from './components/TeamView';
import EntitiesView from './components/EntitiesView';
import TaskModal from './components/TaskModal';
import DbBackupModal from './components/DbBackupModal';
import PasswordModal from './components/PasswordModal';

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
      const data = await api.getWorkspace();
      setWorkspace(data);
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

  // Task handlers
  async function handleSaveTask(payload) {
    if (taskModalState.task) {
      const updated = await api.updateTask(taskModalState.task.id, payload);
      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === updated.id ? updated : t)),
        history: mergeHistoryEntries(prev.history, updated.history),
      }));
      showToast('Task updated');
    } else {
      const created = await api.createTask(payload);
      setWorkspace((prev) => ({
        ...prev,
        tasks: [created, ...prev.tasks],
        history: mergeHistoryEntries(prev.history, created.history),
      }));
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
      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === updated.id ? updated : t)),
        history: mergeHistoryEntries(prev.history, updated.history),
      }));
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
    return (
      <LoginView
        onLoginSuccess={handleLoginSuccess}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
      />
    );
  }

  const currentUser = workspace.currentUser;

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 overflow-x-clip">
      <Sidebar
        currentUser={currentUser}
        users={workspace.users}
        activeView={activeView}
        onSelectView={setActiveView}
        tasks={workspace.tasks}
        companies={workspace.companies}
        categories={workspace.categories}
        selectedCompanyFilter={filters.companyId}
        onQuickCompanyFilter={handleQuickCompanyFilter}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onOpenNewTask={() => setTaskModalState({ isOpen: true, task: null, prefill: null })}
        onOpenDbModal={() => setDbModalOpen(true)}
        onOpenPasswordModal={() => setPasswordModalOpen(true)}
        onLogout={handleLogout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <img
              src="/favicon.svg"
              alt="FE TeamPulse logo"
              className="h-7 w-7 rounded-lg object-contain shrink-0"
            />
            <span className="font-display font-bold text-sm">FE TeamPulse</span>
          </div>
          <button
            onClick={() => setTaskModalState({ isOpen: true, task: null, prefill: null })}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> New
          </button>
        </header>

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3 text-slate-400">
              <RefreshCw className="h-7 w-7 animate-spin text-indigo-500" />
              <p className="text-sm font-medium">Loading FE TeamPulse workspace...</p>
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 p-8 text-center max-w-lg mx-auto my-12 space-y-3">
              <AlertCircle className="h-10 w-10 text-rose-500 mx-auto" />
              <h2 className="font-display text-lg font-bold">Connection Error</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">{error}</p>
              <button
                onClick={loadWorkspace}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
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
                  categories={workspace.categories}
                  companies={workspace.companies}
                  projects={workspace.projects}
                  onToggleTaskDone={handleToggleTaskDone}
                  onEditTask={(task) => setTaskModalState({ isOpen: true, task, prefill: null })}
                  onOpenNewTask={(prefill) => setTaskModalState({ isOpen: true, task: null, prefill })}
                  onNavigateTasks={handleNavigateTasks}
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

              {activeView === 'history' && (
                <HistoryView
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
