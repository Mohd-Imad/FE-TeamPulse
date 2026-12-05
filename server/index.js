import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fsSync from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

import { connectDb } from './config/db.js';
import { seedDatabase } from './seed.js';
import { User } from './models/User.js';
import { Company } from './models/Company.js';
import { Category } from './models/Category.js';
import { Project } from './models/Project.js';
import { Task } from './models/Task.js';
import { HistoryLog } from './models/HistoryLog.js';
import { Attendance, VALID_ATTENDANCE_CODES } from './models/Attendance.js';
import { requireAuth, requireRole, signToken } from './middleware/auth.js';
import {
  VALID_ROLES,
  hasWorkspaceWideVisibility,
  getSubordinateIds,
  getVisibleUserIds,
  getAssignableUserIds,
  getVisibleCompanyIds,
  canAccessCompany,
  canViewTask,
  canEditTask,
  canDeleteTask,
  wouldCreateCycle,
} from './utils/hierarchy.js';
import { buildTaskChangeList } from './utils/history.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const DIST_INDEX = path.join(DIST_DIR, 'index.html');
const PORT = process.env.PORT || 3001;

function offsetDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Health check (public)
app.get('/api/health', (_req, res) => {
  const readyState = mongoose.connection.readyState;
  res.json({
    ok: readyState === 1,
    stack: 'MERN',
    storage: 'mongodb',
    dbName: mongoose.connection.name || 'teampulse',
    mongoState: readyState === 1 ? 'connected' : 'disconnected',
  });
});

const IS_PRODUCTION =
  process.env.NODE_ENV === 'production' || Boolean(process.env.RAILWAY_ENVIRONMENT);

// Public Demo Account List (dev-only quick login helper; disabled in production)
app.get('/api/auth/demo-accounts', async (_req, res, next) => {
  if (IS_PRODUCTION) {
    return res.status(404).json({ error: 'Not found' });
  }
  try {
    const users = await User.find({ isActive: true }).sort({ createdAt: 1 });
    res.json(
      users.map((u) => {
        const j = u.toJSON();
        return {
          id: j.id,
          name: j.name,
          username: j.username,
          email: j.email,
          role: j.role,
          title: j.title,
          teamName: j.teamName || '',
          avatarColor: j.avatarColor,
          managerId: j.managerId,
        };
      })
    );
  } catch (err) {
    next(err);
  }
});

// Login
app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { identifier = '', password = '' } = req.body || {};
    const cleanId = String(identifier).trim().toLowerCase();
    if (!cleanId || !password) {
      return res.status(400).json({ error: 'Username/email and password are required.' });
    }

    const userDoc = await User.findOne({
      $or: [{ username: cleanId }, { email: cleanId }],
    });

    if (!userDoc) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }
    if (!userDoc.isActive) {
      return res.status(403).json({ error: 'Your account is deactivated. Contact an Admin.' });
    }

    const valid = await bcrypt.compare(String(password), userDoc.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const user = userDoc.toJSON();
    const token = signToken(user);
    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

// Current authenticated user
app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// Change own password
app.post('/api/auth/change-password', requireAuth, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }
    const userDoc = await User.findById(req.user.id);
    if (!userDoc) return res.status(404).json({ error: 'User not found.' });

    const valid = await bcrypt.compare(String(currentPassword), userDoc.passwordHash);
    if (!valid) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    userDoc.passwordHash = await bcrypt.hash(String(newPassword), 10);
    await userDoc.save();
    res.json({ ok: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
});

// Helper to load scoped workspace context
async function buildScopedWorkspace(currentUser) {
  const [userDocs, companyDocs, categoryDocs, projectDocs, taskDocs, historyDocs] = await Promise.all([
    User.find({}).sort({ createdAt: 1 }),
    Company.find({}).sort({ createdAt: 1 }),
    Category.find({}).sort({ createdAt: 1 }),
    Project.find({}).sort({ createdAt: 1 }),
    Task.find({}).sort({ createdAt: -1 }),
    HistoryLog.find({}).sort({ timestamp: -1 }).limit(500),
  ]);

  const allUsers = userDocs.map((u) => u.toJSON());
  const allCompanies = companyDocs.map((c) => c.toJSON());
  const allCategories = categoryDocs.map((c) => c.toJSON());
  const allProjects = projectDocs.map((p) => p.toJSON());
  const allTasks = taskDocs.map((t) => t.toJSON());
  const allHistory = historyDocs.map((h) => h.toJSON());

  const visibleUserIds = getVisibleUserIds(allUsers, currentUser);
  const assignableUserIds = getAssignableUserIds(allUsers, currentUser);
  const visibleCompanyIds = getVisibleCompanyIds(allCompanies, currentUser, {
    visibleUserIds,
    tasks: allTasks,
    projects: allProjects,
  });
  const subordinateIds = getSubordinateIds(allUsers, currentUser.id);

  const scopedCompanies = allCompanies.filter((c) => visibleCompanyIds.has(c.id));
  const scopedTasks = allTasks.filter((t) =>
    canViewTask(t, currentUser, visibleUserIds, visibleCompanyIds)
  );
  const isAdmin = currentUser.role === 'admin';
  const currentMonthPrefix = new Date().toISOString().slice(0, 7);
  const teamMemberIds = Array.from(visibleUserIds);
  const attendanceFilter = {
    date: { $regex: `^${currentMonthPrefix}-` },
    ...(isAdmin ? {} : { userId: { $in: teamMemberIds } }),
  };
  const attendanceDocs = await Attendance.find(attendanceFilter).sort({ date: -1, createdAt: -1 });
  const scopedAttendance = attendanceDocs.map((a) => a.toJSON());

  const hasExplicitCompanies = Array.isArray(currentUser.companyIds) && currentUser.companyIds.length > 0;
  const scopedProjects = allProjects.filter((p) => {
    if (!visibleCompanyIds.has(p.companyId)) return false;
    if (isAdmin || hasExplicitCompanies) return true;
    return scopedTasks.some((t) => t.projectId === p.id);
  });
  const visibleTaskIds = new Set(scopedTasks.map((t) => t.id));

  // Attach per-task history logs
  const historyByTask = new Map();
  allHistory.forEach((h) => {
    if (!historyByTask.has(h.taskId)) historyByTask.set(h.taskId, []);
    historyByTask.get(h.taskId).push(h);
  });

  const tasksWithHistory = scopedTasks.map((t) => ({
    ...t,
    history: historyByTask.get(t.id) || [],
  }));

  // Scope global history strictly to visible tasks or tasks assigned to visible team members
  const scopedHistory = allHistory.filter((h) => {
    if (isAdmin) return true;
    return visibleTaskIds.has(h.taskId) || visibleUserIds.has(String(h.assigneeId || ''));
  });

  return {
    currentUser,
    users: allUsers,
    categories: allCategories,
    companies: scopedCompanies,
    projects: scopedProjects,
    tasks: tasksWithHistory,
    history: scopedHistory,
    attendance: scopedAttendance,
    scope: {
      visibleUserIds: Array.from(visibleUserIds),
      assignableUserIds: Array.from(assignableUserIds),
      subordinateIds: Array.from(subordinateIds),
      visibleCompanyIds: Array.from(visibleCompanyIds),
    },
    meta: {
      appName: 'FE TeamPulse',
      stack: 'MERN',
      database: mongoose.connection.name || 'teampulse',
      updatedAt: new Date().toISOString(),
    },
  };
}

// Workspace bootstrap
app.get('/api/workspace', requireAuth, async (req, res, next) => {
  try {
    const data = await buildScopedWorkspace(req.user);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

async function buildAdminWorkspaceSnapshot() {
  const [users, companies, categories, projects, tasks, history, historyTotal, attendance] = await Promise.all([
    User.find({}).sort({ createdAt: 1 }),
    Company.find({}).sort({ createdAt: 1 }),
    Category.find({}).sort({ createdAt: 1 }),
    Project.find({}).sort({ createdAt: 1 }),
    Task.find({}).sort({ createdAt: -1 }),
    HistoryLog.find({}).sort({ timestamp: -1 }).limit(500),
    HistoryLog.countDocuments(),
    Attendance.find({}).sort({ date: -1, createdAt: -1 }),
  ]);
  const now = new Date().toISOString();
  return {
    meta: {
      appName: 'FE TeamPulse',
      stack: 'MERN',
      database: mongoose.connection.name || 'teampulse',
      updatedAt: now,
    },
    counts: {
      users: users.length,
      companies: companies.length,
      projects: projects.length,
      categories: categories.length,
      tasks: tasks.length,
      history: historyTotal,
      attendance: attendance.length,
    },
    users: users.map((d) => d.toJSON()),
    categories: categories.map((d) => d.toJSON()),
    companies: companies.map((d) => d.toJSON()),
    projects: projects.map((d) => d.toJSON()),
    tasks: tasks.map((d) => d.toJSON()),
    history: history.map((d) => d.toJSON()),
    attendance: attendance.map((d) => d.toJSON()),
  };
}

// Live Workspace Inspector Snapshot (Admin only)
app.get('/api/workspace/inspector', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    const payload = await buildAdminWorkspaceSnapshot();
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// Export MongoDB Snapshot (Admin only)
app.get('/api/workspace/export', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    const snapshot = await buildAdminWorkspaceSnapshot();
    const payload = {
      meta: {
        appName: snapshot.meta.appName,
        stack: snapshot.meta.stack,
        database: snapshot.meta.database,
        exportedAt: snapshot.meta.updatedAt,
      },
      users: snapshot.users,
      categories: snapshot.categories,
      companies: snapshot.companies,
      projects: snapshot.projects,
      tasks: snapshot.tasks,
      history: snapshot.history,
    };
    res.setHeader('Content-Disposition', 'attachment; filename="fe-teampulse-mongodb-export.json"');
    res.setHeader('Content-Type', 'application/json');
    res.send(JSON.stringify(payload, null, 2));
  } catch (err) {
    next(err);
  }
});

// Reset to Demo Hierarchy (Admin dev-only; disabled in production)
app.post('/api/workspace/reset', requireAuth, requireRole('admin'), async (_req, res, next) => {
  if (IS_PRODUCTION) {
    return res.status(404).json({ error: 'Not found' });
  }
  try {
    await seedDatabase({ force: true });
    const adminDoc = await User.findOne({ username: 'admin' });
    const token = signToken(adminDoc.toJSON());
    const workspace = await buildScopedWorkspace(adminDoc.toJSON());
    res.json({ token, workspace });
  } catch (err) {
    next(err);
  }
});

// ========================
// TEAM / USERS CRUD (Admin)
// ========================
app.post('/api/users', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const {
      name,
      username,
      email,
      password,
      role = 'video_editor',
      title = 'Video Editor',
      teamName = '',
      avatarColor = '#6366f1',
      managerId = '',
      companyIds = [],
    } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Full name is required.' });
    }
    const cleanUsername = String(username || '').trim().toLowerCase();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanUsername || !cleanEmail) {
      return res.status(400).json({ error: 'Username and email are required.' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'Initial password must be at least 6 characters.' });
    }

    const exists = await User.findOne({ $or: [{ username: cleanUsername }, { email: cleanEmail }] });
    if (exists) {
      return res.status(409).json({ error: 'Username or email is already in use.' });
    }

    let validManagerId = null;
    if (managerId) {
      if (!mongoose.isValidObjectId(managerId) || !(await User.exists({ _id: managerId }))) {
        return res.status(400).json({ error: 'Selected manager does not exist.' });
      }
      validManagerId = managerId;
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const created = await User.create({
      name: String(name).trim(),
      username: cleanUsername,
      email: cleanEmail,
      passwordHash,
      role: VALID_ROLES.includes(role) ? role : 'video_editor',
      title: String(title || 'Video Editor').trim(),
      teamName: String(teamName || '').trim(),
      avatarColor,
      managerId: validManagerId,
      companyIds: Array.isArray(companyIds) ? companyIds.filter((id) => mongoose.isValidObjectId(id)) : [],
      isActive: true,
    });

    res.status(201).json(created.toJSON());
  } catch (err) {
    next(err);
  }
});

app.patch('/api/users/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid user ID.' });
    }
    const userDoc = await User.findById(req.params.id);
    if (!userDoc) return res.status(404).json({ error: 'Team member not found.' });

    const {
      name,
      username,
      email,
      password,
      role,
      title,
      teamName,
      avatarColor,
      managerId,
      companyIds,
      isActive,
    } = req.body || {};

    if (managerId !== undefined) {
      if (managerId === '' || managerId === null) {
        userDoc.managerId = null;
      } else {
        if (!mongoose.isValidObjectId(managerId) || !(await User.exists({ _id: managerId }))) {
          return res.status(400).json({ error: 'Selected manager does not exist.' });
        }
        const allUsers = (await User.find({})).map((u) => u.toJSON());
        if (wouldCreateCycle(allUsers, req.params.id, managerId)) {
          return res.status(400).json({
            error: 'Invalid hierarchy: cannot assign a subordinate or self as manager (circular reporting).',
          });
        }
        userDoc.managerId = managerId;
      }
    }

    if (name !== undefined && String(name).trim()) userDoc.name = String(name).trim();
    if (username !== undefined && String(username).trim()) {
      const cleanU = String(username).trim().toLowerCase();
      const dup = await User.findOne({ username: cleanU, _id: { $ne: req.params.id } });
      if (dup) return res.status(409).json({ error: 'Username already taken.' });
      userDoc.username = cleanU;
    }
    if (email !== undefined && String(email).trim()) {
      const cleanE = String(email).trim().toLowerCase();
      const dup = await User.findOne({ email: cleanE, _id: { $ne: req.params.id } });
      if (dup) return res.status(409).json({ error: 'Email already in use.' });
      userDoc.email = cleanE;
    }
    if (role !== undefined && VALID_ROLES.includes(role)) {
      if (req.params.id === req.user.id && role !== 'admin') {
        return res.status(400).json({ error: 'You cannot demote your own Admin account.' });
      }
      userDoc.role = role;
    }
    if (title !== undefined) userDoc.title = String(title).trim();
    if (teamName !== undefined) userDoc.teamName = String(teamName || '').trim();
    if (avatarColor !== undefined) userDoc.avatarColor = avatarColor;
    if (Array.isArray(companyIds)) {
      userDoc.companyIds = companyIds.filter((id) => mongoose.isValidObjectId(id));
    }
    if (isActive !== undefined) {
      if (req.params.id === req.user.id && !isActive) {
        return res.status(400).json({ error: 'You cannot deactivate your own active session.' });
      }
      userDoc.isActive = Boolean(isActive);
    }
    if (password && String(password).length >= 6) {
      userDoc.passwordHash = await bcrypt.hash(String(password), 10);
    } else if (password && String(password).length > 0) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    await userDoc.save();
    res.json(userDoc.toJSON());
  } catch (err) {
    next(err);
  }
});

app.patch('/api/users/:id/team-name', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid user ID.' });
    }
    const targetDoc = await User.findById(req.params.id);
    if (!targetDoc) return res.status(404).json({ error: 'Team member not found.' });

    targetDoc.teamName = String(req.body?.teamName || '').trim();
    await targetDoc.save();
    res.json(targetDoc.toJSON());
  } catch (err) {
    next(err);
  }
});

app.delete('/api/users/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid user ID.' });
    }
    if (req.params.id === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own account.' });
    }
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'Team member not found.' });

    // Re-parent direct reports to target's manager (or null)
    await User.updateMany(
      { managerId: target._id },
      { $set: { managerId: target.managerId || null } }
    );
    // Reassign target's tasks to current admin so no orphan tasks remain
    await Task.updateMany(
      { assigneeId: target._id },
      { $set: { assigneeId: req.user.id } }
    );
    await Attendance.deleteMany({ userId: target._id });

    await User.deleteOne({ _id: target._id });
    res.json({ deleted: req.params.id });
  } catch (err) {
    next(err);
  }
});

// ========================
// TASKS CRUD (Hierarchy Enforced)
// ========================
app.post('/api/tasks', requireAuth, async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!body.title || !String(body.title).trim()) {
      return res.status(400).json({ error: 'Task title is required.' });
    }

    const [allUsers, allCompanies, allCategories, allProjects, allTasks] = await Promise.all([
      User.find({}),
      Company.find({}),
      Category.find({}),
      Project.find({}),
      Task.find({}),
    ]);

    const users = allUsers.map((u) => u.toJSON());
    const companies = allCompanies.map((c) => c.toJSON());
    const categories = allCategories.map((c) => c.toJSON());
    const projects = allProjects.map((p) => p.toJSON());
    const tasks = allTasks.map((t) => t.toJSON());

    const visibleUserIds = getVisibleUserIds(users, req.user);
    const assignableIds = getAssignableUserIds(users, req.user);
    const visibleCompanyIds = getVisibleCompanyIds(companies, req.user, {
      visibleUserIds,
      tasks,
      projects,
    });

    const requestedAssigneeId = body.assigneeId ? String(body.assigneeId) : req.user.id;
    if (!assignableIds.has(requestedAssigneeId)) {
      const targetUser = users.find((u) => u.id === requestedAssigneeId);
      const errorMsg =
        targetUser?.role === 'admin' && targetUser.isActive
          ? 'Only Admins can assign tasks to an Admin.'
          : 'Selected assignee is invalid or inactive.';
      return res.status(403).json({ error: errorMsg });
    }

    const category = categories.find((c) => c.id === body.categoryId) || categories[0];
    if (!category) {
      return res.status(400).json({ error: 'No valid category found.' });
    }

    let companyId = body.companyId ? String(body.companyId) : '';
    if (category.slug === 'company' && !companyId) {
      return res.status(400).json({ error: 'Please select a Company for Company tasks.' });
    }
    if (companyId && !companies.some((c) => c.id === companyId)) {
      return res.status(400).json({ error: 'Selected Company does not exist.' });
    }
    if (companyId && !canAccessCompany(companyId, req.user, visibleCompanyIds)) {
      return res.status(403).json({ error: 'You do not have access to the selected Company.' });
    }

    let projectId = '';
    if (companyId && body.projectId) {
      const validProj = projects.find((p) => p.id === String(body.projectId) && p.companyId === companyId);
      if (validProj) projectId = validProj.id;
    }

    const status = ['todo', 'in_progress', 'done'].includes(body.status) ? body.status : 'todo';
    const priority = ['low', 'medium', 'high', 'urgent'].includes(body.priority) ? body.priority : 'medium';

    const created = await Task.create({
      title: String(body.title).trim(),
      description: String(body.description || '').trim(),
      categoryId: category.id,
      companyId: companyId || null,
      projectId: projectId || null,
      assigneeId: requestedAssigneeId,
      createdBy: req.user.id,
      priority,
      status,
      assignedDate: body.assignedDate || offsetDate(0),
      dueDate: body.dueDate || offsetDate(0),
      subtasks: Array.isArray(body.subtasks) ? body.subtasks : [],
      completedAt: status === 'done' ? new Date() : null,
    });

    const taskJson = created.toJSON();
    const assignee = users.find((u) => u.id === requestedAssigneeId);
    const comp = companies.find((c) => c.id === companyId);
    const proj = projects.find((p) => p.id === projectId);

    const log = await HistoryLog.create({
      taskId: created._id,
      taskTitle: taskJson.title,
      categoryId: taskJson.categoryId,
      companyId: taskJson.companyId,
      projectId: taskJson.projectId,
      assigneeId: taskJson.assigneeId,
      actorId: req.user.id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'created',
      summary: 'Task created',
      changes: [
        `Category: ${category.name}`,
        `Target: ${comp ? comp.name : 'Standalone POC'}`,
        ...(proj ? [`Project: ${proj.name}`] : []),
        `Assignee: ${assignee?.name || req.user.name}`,
        `Assigned: ${taskJson.assignedDate}`,
        `Due: ${taskJson.dueDate}`,
      ],
      timestamp: new Date(),
    });

    res.status(201).json({
      ...taskJson,
      history: [log.toJSON()],
    });
  } catch (err) {
    next(err);
  }
});

app.patch('/api/tasks/:id', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid task ID.' });
    }
    const taskDoc = await Task.findById(req.params.id);
    if (!taskDoc) return res.status(404).json({ error: 'Task not found.' });

    const [allUsers, allCompanies, allCategories, allProjects, allTasks] = await Promise.all([
      User.find({}),
      Company.find({}),
      Category.find({}),
      Project.find({}),
      Task.find({}),
    ]);

    const users = allUsers.map((u) => u.toJSON());
    const companies = allCompanies.map((c) => c.toJSON());
    const categories = allCategories.map((c) => c.toJSON());
    const projects = allProjects.map((p) => p.toJSON());
    const tasks = allTasks.map((t) => t.toJSON());

    const visibleUserIds = getVisibleUserIds(users, req.user);
    const assignableIds = getAssignableUserIds(users, req.user);
    const visibleCompanyIds = getVisibleCompanyIds(companies, req.user, {
      visibleUserIds,
      tasks,
      projects,
    });

    const prev = taskDoc.toJSON();
    if (!canEditTask(prev, req.user, visibleUserIds, visibleCompanyIds)) {
      return res.status(403).json({ error: 'You do not have permission to modify this task.' });
    }

    const updates = req.body || {};

    if (updates.assigneeId !== undefined && updates.assigneeId !== prev.assigneeId) {
      if (!assignableIds.has(String(updates.assigneeId))) {
        const targetUser = users.find((u) => u.id === String(updates.assigneeId));
        const errorMsg =
          targetUser?.role === 'admin' && targetUser.isActive
            ? 'Only Admins can assign tasks to an Admin.'
            : 'Cannot reassign task to an invalid or inactive user.';
        return res.status(403).json({ error: errorMsg });
      }
      taskDoc.assigneeId = updates.assigneeId;
    }

    if (updates.title !== undefined) {
      const t = String(updates.title).trim();
      if (t) taskDoc.title = t;
    }
    if (updates.description !== undefined) {
      taskDoc.description = String(updates.description).trim();
    }
    if (updates.categoryId !== undefined) {
      if (categories.some((c) => c.id === updates.categoryId)) {
        taskDoc.categoryId = updates.categoryId;
      }
    }

    const targetCategory = categories.find((c) => c.id === String(taskDoc.categoryId));
    const nextCompanyId = updates.companyId !== undefined ? String(updates.companyId || '') : prev.companyId;
    if (targetCategory?.slug === 'company' && !nextCompanyId) {
      return res.status(400).json({ error: 'Company tasks must be linked to a Company.' });
    }
    if (nextCompanyId && !canAccessCompany(nextCompanyId, req.user, visibleCompanyIds)) {
      return res.status(403).json({ error: 'You do not have access to the selected Company.' });
    }
    taskDoc.companyId = nextCompanyId || null;

    const rawProjectId = updates.projectId !== undefined ? String(updates.projectId || '') : prev.projectId;
    const validProj = projects.find((p) => p.id === rawProjectId && p.companyId === nextCompanyId);
    taskDoc.projectId = validProj ? validProj.id : null;

    if (updates.priority !== undefined && ['low', 'medium', 'high', 'urgent'].includes(updates.priority)) {
      taskDoc.priority = updates.priority;
    }
    if (updates.assignedDate !== undefined) taskDoc.assignedDate = updates.assignedDate;
    if (updates.dueDate !== undefined) taskDoc.dueDate = updates.dueDate;
    if (Array.isArray(updates.subtasks)) taskDoc.subtasks = updates.subtasks;

    if (updates.status !== undefined && ['todo', 'in_progress', 'done'].includes(updates.status)) {
      if (updates.status === 'done' && prev.status !== 'done') {
        taskDoc.completedAt = new Date();
      } else if (updates.status !== 'done') {
        taskDoc.completedAt = null;
      }
      taskDoc.status = updates.status;
    }

    await taskDoc.save();
    const next = taskDoc.toJSON();

    const lookups = {
      catMap: new Map(categories.map((c) => [c.id, c])),
      compMap: new Map(companies.map((c) => [c.id, c])),
      projMap: new Map(projects.map((p) => [p.id, p])),
      userMap: new Map(users.map((u) => [u.id, u])),
    };

    const { changes, changedFields } = buildTaskChangeList(lookups, prev, next);
    if (changes.length > 0) {
      let action = 'updated';
      let summary =
        changedFields.length <= 2
          ? `Updated ${changedFields.join(' & ')}`
          : `Updated ${changedFields.slice(0, 2).join(', ')} +${changedFields.length - 2} more`;

      if (next.status === 'done' && prev.status !== 'done') {
        action = 'completed';
        summary = 'Marked as Done';
      } else if (prev.status === 'done' && next.status !== 'done') {
        action = 'reopened';
        summary = `Reopened (${next.status === 'in_progress' ? 'In Progress' : 'To Do'})`;
      } else if (prev.assigneeId !== next.assigneeId && changedFields.length === 1) {
        action = 'reassigned';
        summary = `Reassigned to ${lookups.userMap.get(next.assigneeId)?.name || 'Team Member'}`;
      } else if (prev.status !== next.status) {
        action = 'status_changed';
        summary = `Moved to ${next.status === 'in_progress' ? 'In Progress' : 'To Do'}`;
      }

      await HistoryLog.create({
        taskId: taskDoc._id,
        taskTitle: next.title,
        categoryId: next.categoryId,
        companyId: next.companyId,
        projectId: next.projectId,
        assigneeId: next.assigneeId,
        actorId: req.user.id,
        actorName: req.user.name,
        actorRole: req.user.role,
        action,
        summary,
        changes,
        timestamp: new Date(),
      });
    }

    const historyDocs = await HistoryLog.find({ taskId: taskDoc._id }).sort({ timestamp: -1 }).limit(100);
    res.json({
      ...next,
      history: historyDocs.map((h) => h.toJSON()),
    });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/tasks/:id', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid task ID.' });
    }
    const taskDoc = await Task.findById(req.params.id);
    if (!taskDoc) return res.status(404).json({ error: 'Task not found.' });

    const [allUsers, allCompanies, allProjects, allTasks] = await Promise.all([
      User.find({}),
      Company.find({}),
      Project.find({}),
      Task.find({}),
    ]);
    const users = allUsers.map((u) => u.toJSON());
    const companies = allCompanies.map((c) => c.toJSON());
    const projects = allProjects.map((p) => p.toJSON());
    const tasks = allTasks.map((t) => t.toJSON());
    const visibleUserIds = getVisibleUserIds(users, req.user);
    const visibleCompanyIds = getVisibleCompanyIds(companies, req.user, {
      visibleUserIds,
      tasks,
      projects,
    });

    const taskJson = taskDoc.toJSON();
    if (!canDeleteTask(taskJson, req.user, visibleUserIds, visibleCompanyIds)) {
      return res.status(403).json({ error: 'You do not have permission to delete this task.' });
    }

    const log = await HistoryLog.create({
      taskId: taskDoc._id,
      taskTitle: taskJson.title,
      categoryId: taskJson.categoryId,
      companyId: taskJson.companyId,
      projectId: taskJson.projectId,
      assigneeId: taskJson.assigneeId,
      actorId: req.user.id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'deleted',
      summary: 'Task deleted',
      changes: [`Status was ${taskJson.status}`],
      timestamp: new Date(),
    });

    await Task.deleteOne({ _id: taskDoc._id });
    res.json({ deleted: req.params.id, historyEntry: log.toJSON() });
  } catch (err) {
    next(err);
  }
});

// ========================
// COMPANIES CRUD (Admin)
// ========================
app.post('/api/companies', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { name, color = '#3b82f6', description = '' } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Company name is required.' });
    }
    const created = await Company.create({
      name: String(name).trim(),
      color,
      description: String(description || '').trim(),
      createdBy: req.user.id,
    });
    res.status(201).json(created.toJSON());
  } catch (err) {
    next(err);
  }
});

app.patch('/api/companies/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid company ID.' });
    }
    const updated = await Company.findByIdAndUpdate(
      req.params.id,
      {
        ...(req.body.name !== undefined ? { name: String(req.body.name).trim() } : {}),
        ...(req.body.color !== undefined ? { color: req.body.color } : {}),
        ...(req.body.description !== undefined ? { description: String(req.body.description).trim() } : {}),
      },
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: 'Company not found.' });
    res.json(updated.toJSON());
  } catch (err) {
    next(err);
  }
});

app.delete('/api/companies/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid company ID.' });
    }
    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ error: 'Company not found.' });

    const projects = await Project.find({ companyId: company._id });
    const projIds = projects.map((p) => p._id);

    await Project.deleteMany({ companyId: company._id });
    await Task.updateMany(
      { $or: [{ companyId: company._id }, { projectId: { $in: projIds } }] },
      { $set: { companyId: null, projectId: null } }
    );
    await User.updateMany(
      { companyIds: company._id },
      { $pull: { companyIds: company._id } }
    );
    await Company.deleteOne({ _id: company._id });
    res.json({ deleted: req.params.id });
  } catch (err) {
    next(err);
  }
});

// ========================
// CATEGORIES CRUD (Admin — Company & POC)
// ========================
app.post('/api/categories', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { name, color = '#6366f1', icon = 'tag' } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Category name is required.' });
    }
    const slug = String(name).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const dup = await Category.findOne({ slug });
    if (dup) return res.status(409).json({ error: 'Category already exists.' });

    const created = await Category.create({
      name: String(name).trim(),
      slug,
      color,
      icon,
      isSystem: false,
    });
    res.status(201).json(created.toJSON());
  } catch (err) {
    next(err);
  }
});

app.patch('/api/categories/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid category ID.' });
    }
    const updated = await Category.findByIdAndUpdate(
      req.params.id,
      {
        ...(req.body.name !== undefined ? { name: String(req.body.name).trim() } : {}),
        ...(req.body.color !== undefined ? { color: req.body.color } : {}),
      },
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: 'Category not found.' });
    res.json(updated.toJSON());
  } catch (err) {
    next(err);
  }
});

app.delete('/api/categories/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid category ID.' });
    }
    const cat = await Category.findById(req.params.id);
    if (!cat) return res.status(404).json({ error: 'Category not found.' });
    if (cat.isSystem) {
      return res.status(400).json({ error: 'Core categories (Company and POC) cannot be deleted.' });
    }
    await Task.updateMany({ categoryId: cat._id }, { $set: { categoryId: null } });
    await Category.deleteOne({ _id: cat._id });
    res.json({ deleted: req.params.id });
  } catch (err) {
    next(err);
  }
});

// ========================
// PROJECTS CRUD (Admin, Manager & Team Leader)
// ========================
app.post('/api/projects', requireAuth, requireRole('admin', 'manager', 'team_leader'), async (req, res, next) => {
  try {
    const { name, companyId, color = '#6366f1', description = '', leadId = '', status = 'active' } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Project name is required.' });
    }
    if (!companyId || !mongoose.isValidObjectId(companyId)) {
      return res.status(400).json({ error: 'Valid parent Company is required.' });
    }
    const company = await Company.findById(companyId);
    if (!company) return res.status(404).json({ error: 'Parent Company not found.' });

    const [userDocs, compDocs, projDocs, taskDocs] = await Promise.all([
      User.find({}),
      Company.find({}),
      Project.find({}),
      Task.find({}),
    ]);
    const allCompanies = compDocs.map((c) => c.toJSON());
    const visibleCompanyIds = getVisibleCompanyIds(allCompanies, req.user, {
      users: userDocs.map((u) => u.toJSON()),
      projects: projDocs.map((p) => p.toJSON()),
      tasks: taskDocs.map((t) => t.toJSON()),
    });
    if (!canAccessCompany(companyId, req.user, visibleCompanyIds)) {
      return res.status(403).json({ error: 'You do not have access to this Company.' });
    }

    const created = await Project.create({
      name: String(name).trim(),
      companyId,
      color: color || company.color,
      description: String(description || '').trim(),
      leadId: leadId && mongoose.isValidObjectId(leadId) ? leadId : null,
      status: ['active', 'on_hold', 'completed'].includes(status) ? status : 'active',
      createdBy: req.user.id,
    });
    res.status(201).json(created.toJSON());
  } catch (err) {
    next(err);
  }
});

app.patch('/api/projects/:id', requireAuth, requireRole('admin', 'manager', 'team_leader'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found.' });

    const [userDocs, compDocs, projDocs, taskDocs] = await Promise.all([
      User.find({}),
      Company.find({}),
      Project.find({}),
      Task.find({}),
    ]);
    const allCompanies = compDocs.map((c) => c.toJSON());
    const visibleCompanyIds = getVisibleCompanyIds(allCompanies, req.user, {
      users: userDocs.map((u) => u.toJSON()),
      projects: projDocs.map((p) => p.toJSON()),
      tasks: taskDocs.map((t) => t.toJSON()),
    });
    if (!canAccessCompany(String(project.companyId), req.user, visibleCompanyIds)) {
      return res.status(403).json({ error: 'You do not have access to this Project.' });
    }

    if (req.body.name !== undefined && String(req.body.name).trim()) {
      project.name = String(req.body.name).trim();
    }
    if (req.body.color !== undefined) project.color = req.body.color;
    if (req.body.description !== undefined) project.description = String(req.body.description).trim();
    if (req.body.status !== undefined && ['active', 'on_hold', 'completed'].includes(req.body.status)) {
      project.status = req.body.status;
    }
    if (req.body.leadId !== undefined) {
      project.leadId = req.body.leadId && mongoose.isValidObjectId(req.body.leadId) ? req.body.leadId : null;
    }

    await project.save();
    res.json(project.toJSON());
  } catch (err) {
    next(err);
  }
});

app.delete('/api/projects/:id', requireAuth, requireRole('admin', 'manager', 'team_leader'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found.' });

    const [userDocs, compDocs, projDocs, taskDocs] = await Promise.all([
      User.find({}),
      Company.find({}),
      Project.find({}),
      Task.find({}),
    ]);
    const allCompanies = compDocs.map((c) => c.toJSON());
    const visibleCompanyIds = getVisibleCompanyIds(allCompanies, req.user, {
      users: userDocs.map((u) => u.toJSON()),
      projects: projDocs.map((p) => p.toJSON()),
      tasks: taskDocs.map((t) => t.toJSON()),
    });
    if (!canAccessCompany(String(project.companyId), req.user, visibleCompanyIds)) {
      return res.status(403).json({ error: 'You do not have access to this Project.' });
    }

    await Task.updateMany({ projectId: project._id }, { $set: { projectId: null } });
    await Project.deleteOne({ _id: project._id });
    res.json({ deleted: req.params.id });
  } catch (err) {
    next(err);
  }
});

// ========================
// ATTENDANCE (CL, SL, WFH, P, HD, OT)
// Admin & Team Leader: view/mark all; Manager & Video Editor: view/mark own only
// ========================
const ATTENDANCE_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ATTENDANCE_MONTH_RE = /^\d{4}-\d{2}$/;

function parseOtHours(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(24, Math.round(n * 100) / 100);
}

function parseOptionalDate(raw) {
  if (raw === null || raw === '') return null;
  if (raw === undefined) return undefined;
  const dt = new Date(raw);
  return Number.isNaN(dt.getTime()) ? undefined : dt;
}

function computeWorkedMinutes(punchIn, punchOut) {
  if (!punchIn || !punchOut) return 0;
  const diff = punchOut.getTime() - punchIn.getTime();
  return diff > 0 ? Math.round(diff / 60000) : 0;
}

const STANDARD_SHIFT_MINUTES = 510; // 8 hours 30 minutes

function computeAutoOtHours(workedMinutes) {
  if (workedMinutes <= STANDARD_SHIFT_MINUTES) return 0;
  return Math.min(24, Math.round(((workedMinutes - STANDARD_SHIFT_MINUTES) / 60) * 100) / 100);
}

function shiftIsoDate(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function getPreviousWorkday(todayStr) {
  const [y, m, d] = todayStr.split('-').map(Number);
  const yesterday = new Date(Date.UTC(y, m - 1, d - 1));
  if (yesterday.getUTCDay() === 0) {
    // Skip Sunday; check Saturday instead
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  }
  return yesterday.toISOString().slice(0, 10);
}

async function findPendingMissedAttendance(user, todayStr) {
  const lookbackStart = shiftIsoDate(todayStr, -7);
  const createdDateStr = user.createdAt
    ? new Date(user.createdAt).toISOString().slice(0, 10)
    : todayStr;

  const recentDocs = await Attendance.find({
    userId: user.id,
    date: { $gte: lookbackStart, $lt: todayStr },
  }).sort({ date: -1 });

  // 1. Any recent past day where the user punched in but never punched out
  const unclosed = recentDocs.find((doc) => doc.punchIn && !doc.punchOut);
  if (unclosed) {
    return {
      date: unclosed.date,
      reason: 'missing_punch_out',
      punchIn: unclosed.punchIn.toISOString(),
    };
  }

  // 2. Previous workday has no attendance record at all (and account existed by then)
  const prevWorkday = getPreviousWorkday(todayStr);
  if (prevWorkday >= createdDateStr) {
    const hasPrevRecord = recentDocs.some((doc) => doc.date === prevWorkday);
    if (!hasPrevRecord) {
      return {
        date: prevWorkday,
        reason: 'missing_punch_in',
        punchIn: null,
      };
    }
  }

  return null;
}

app.get('/api/attendance/pending', requireAuth, async (req, res, next) => {
  try {
    const rawToday = String(req.query?.today || '');
    const todayStr = ATTENDANCE_DATE_RE.test(rawToday) ? rawToday : offsetDate(0);
    const pending = await findPendingMissedAttendance(req.user, todayStr);
    res.json({ pending });
  } catch (err) {
    next(err);
  }
});

app.post('/api/attendance/resolve-missed', requireAuth, async (req, res, next) => {
  try {
    const { date, code, notes = '', today } = req.body || {};
    const todayStr = ATTENDANCE_DATE_RE.test(String(today || '')) ? String(today) : offsetDate(0);

    if (!date || !ATTENDANCE_DATE_RE.test(String(date))) {
      return res.status(400).json({ error: 'Valid date (YYYY-MM-DD) is required.' });
    }
    if (String(date) >= todayStr) {
      return res.status(400).json({ error: 'Only past missed attendance dates can be resolved here.' });
    }
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!['CL', 'SL', 'MISSED'].includes(cleanCode)) {
      return res.status(400).json({ error: 'Please select CL (Casual Leave), SL (Sick Leave), or MISSED.' });
    }

    const saved = await Attendance.findOneAndUpdate(
      { userId: req.user.id, date: String(date) },
      {
        $set: {
          code: cleanCode,
          punchIn: null,
          punchOut: null,
          workedMinutes: 0,
          otHours: 0,
          notes: String(notes || '').trim(),
          markedBy: req.user.id,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const nextPending = await findPendingMissedAttendance(req.user, todayStr);
    res.json({ resolved: saved.toJSON(), nextPending });
  } catch (err) {
    next(err);
  }
});

app.get('/api/attendance', requireAuth, async (req, res, next) => {
  try {
    const { month, date, userId } = req.query || {};

    const query = {};
    if (date && ATTENDANCE_DATE_RE.test(String(date))) {
      query.date = String(date);
    } else if (month && ATTENDANCE_MONTH_RE.test(String(month))) {
      query.date = { $regex: `^${String(month)}-` };
    } else {
      const currentMonth = new Date().toISOString().slice(0, 7);
      query.date = { $regex: `^${currentMonth}-` };
    }

    if (req.user.role === 'admin') {
      if (userId && mongoose.isValidObjectId(String(userId))) {
        query.userId = String(userId);
      }
    } else if (req.user.role === 'team_leader') {
      const allUsers = (await User.find({}, '_id role teamName')).map((u) => u.toJSON());
      const allowedIds = Array.from(getVisibleUserIds(allUsers, req.user));
      if (userId && mongoose.isValidObjectId(String(userId))) {
        if (!allowedIds.includes(String(userId))) {
          return res.json([]);
        }
        query.userId = String(userId);
      } else {
        query.userId = { $in: allowedIds };
      }
    } else {
      query.userId = req.user.id;
    }

    const docs = await Attendance.find(query).sort({ date: -1, createdAt: -1 });
    res.json(docs.map((d) => d.toJSON()));
  } catch (err) {
    next(err);
  }
});

// Self Punch In (all authenticated users)
app.post('/api/attendance/punch-in', requireAuth, async (req, res, next) => {
  try {
    const { date, mode = 'P', notes } = req.body || {};
    const targetDate = date && ATTENDANCE_DATE_RE.test(String(date)) ? String(date) : offsetDate(0);
    const cleanMode = ['P', 'WFH'].includes(String(mode || '').toUpperCase())
      ? String(mode).toUpperCase()
      : 'P';

    const existing = await Attendance.findOne({ userId: req.user.id, date: targetDate });
    if (existing?.punchIn) {
      return res.status(409).json({ error: 'You have already punched in for this date.' });
    }

    const now = new Date();
    const hasExplicitMode = req.body?.mode !== undefined && req.body?.mode !== '';
    const saved = await Attendance.findOneAndUpdate(
      { userId: req.user.id, date: targetDate },
      {
        $set: {
          code: hasExplicitMode ? cleanMode : existing?.code || cleanMode,
          punchIn: now,
          punchOut: null,
          workedMinutes: 0,
          notes: notes !== undefined ? String(notes || '').trim() : existing?.notes || '',
          markedBy: req.user.id,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.json(saved.toJSON());
  } catch (err) {
    next(err);
  }
});

// Self Punch Out (all authenticated users)
app.post('/api/attendance/punch-out', requireAuth, async (req, res, next) => {
  try {
    const { date, notes } = req.body || {};
    const targetDate = date && ATTENDANCE_DATE_RE.test(String(date)) ? String(date) : offsetDate(0);

    const doc = await Attendance.findOne({ userId: req.user.id, date: targetDate });
    if (!doc || !doc.punchIn) {
      return res.status(400).json({ error: 'Please punch in before punching out.' });
    }
    if (doc.punchOut) {
      return res.status(409).json({ error: 'You have already punched out for this date.' });
    }

    const now = new Date();
    const workedMinutes = computeWorkedMinutes(doc.punchIn, now);
    doc.punchOut = now;
    doc.workedMinutes = workedMinutes;
    if (!doc.otHours || doc.otHours === 0) {
      doc.otHours = computeAutoOtHours(workedMinutes);
    }
    if (notes !== undefined) {
      doc.notes = String(notes || '').trim();
    }
    doc.markedBy = req.user.id;
    await doc.save();

    res.json(doc.toJSON());
  } catch (err) {
    next(err);
  }
});

app.put('/api/attendance', requireAuth, requireRole('admin', 'team_leader'), async (req, res, next) => {
  try {
    const { userId, date, code, otHours, notes, punchIn, punchOut } = req.body || {};
    const targetUserId = userId ? String(userId) : req.user.id;

    if (!mongoose.isValidObjectId(targetUserId)) {
      return res.status(400).json({ error: 'Invalid user ID.' });
    }
    if (!date || !ATTENDANCE_DATE_RE.test(String(date))) {
      return res.status(400).json({ error: 'Valid date (YYYY-MM-DD) is required.' });
    }
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!VALID_ATTENDANCE_CODES.includes(cleanCode)) {
      return res.status(400).json({
        error: `Invalid attendance code. Allowed: ${VALID_ATTENDANCE_CODES.join(', ')}.`,
      });
    }

    const targetUser = await User.findById(targetUserId, 'role teamName');
    if (!targetUser) {
      return res.status(404).json({ error: 'Team member not found.' });
    }
    if (req.user.role !== 'admin') {
      if (targetUser.role === 'admin') {
        return res.status(403).json({ error: 'Only Admins can manage an Admin\'s attendance.' });
      }
      const allUsers = (await User.find({}, '_id role teamName')).map((u) => u.toJSON());
      const allowedIds = getVisibleUserIds(allUsers, req.user);
      if (!allowedIds.has(String(targetUser._id))) {
        return res.status(403).json({ error: 'You can only manage attendance for your own team.' });
      }
    }

    const existing = await Attendance.findOne({ userId: targetUserId, date: String(date) });
    const parsedIn = parseOptionalDate(punchIn);
    const parsedOut = parseOptionalDate(punchOut);
    const nextPunchIn = parsedIn !== undefined ? parsedIn : existing?.punchIn || null;
    const nextPunchOut = parsedOut !== undefined ? parsedOut : existing?.punchOut || null;
    if (nextPunchIn && nextPunchOut && nextPunchOut < nextPunchIn) {
      return res.status(400).json({ error: 'Logout time cannot be earlier than login time.' });
    }
    const nextWorkedMinutes = computeWorkedMinutes(nextPunchIn, nextPunchOut);

    const saved = await Attendance.findOneAndUpdate(
      { userId: targetUserId, date: String(date) },
      {
        $set: {
          code: cleanCode,
          punchIn: nextPunchIn,
          punchOut: nextPunchOut,
          workedMinutes: nextWorkedMinutes,
          otHours: otHours !== undefined ? parseOtHours(otHours) : existing?.otHours || 0,
          notes: notes !== undefined ? String(notes || '').trim() : existing?.notes || '',
          markedBy: req.user.id,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.json(saved.toJSON());
  } catch (err) {
    next(err);
  }
});

app.delete('/api/attendance/:id', requireAuth, requireRole('admin', 'team_leader'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid attendance ID.' });
    }
    const doc = await Attendance.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Attendance record not found.' });

    if (req.user.role !== 'admin') {
      const targetUser = await User.findById(doc.userId, 'role teamName');
      if (!targetUser || targetUser.role === 'admin') {
        return res.status(403).json({ error: 'Only Admins can manage an Admin\'s attendance.' });
      }
      const allUsers = (await User.find({}, '_id role teamName')).map((u) => u.toJSON());
      const allowedIds = getVisibleUserIds(allUsers, req.user);
      if (!allowedIds.has(String(targetUser._id))) {
        return res.status(403).json({ error: 'You can only manage attendance for your own team.' });
      }
    }

    await Attendance.deleteOne({ _id: doc._id });
    res.json({ deleted: req.params.id });
  } catch (err) {
    next(err);
  }
});

// Serve static production build if present
if (fsSync.existsSync(DIST_INDEX)) {
  app.use(express.static(DIST_DIR));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.sendFile(DIST_INDEX);
    }
    return next();
  });
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

connectDb()
  .then(async () => {
    console.log(`[MongoDB] Connected to ${mongoose.connection.name}`);
    const result = await seedDatabase({ force: false });
    if (result.seeded) {
      console.log('[MongoDB] Seeded initial FE TeamPulse hierarchy, companies, projects & tasks.');
    }
    app.listen(PORT, () => {
      console.log(`[FE TeamPulse MERN API] Running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('[MongoDB] Connection failed:', err);
    process.exit(1);
  });
