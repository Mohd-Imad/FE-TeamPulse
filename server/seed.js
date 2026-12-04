import bcrypt from 'bcryptjs';
import { User } from './models/User.js';
import { Company } from './models/Company.js';
import { Category } from './models/Category.js';
import { Project } from './models/Project.js';
import { Task } from './models/Task.js';
import { HistoryLog } from './models/HistoryLog.js';

function offsetDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function seedDatabase({ force = false } = {}) {
  const existingUsers = await User.countDocuments();
  if (!force && existingUsers > 0) {
    return { seeded: false };
  }

  if (force) {
    await Promise.all([
      HistoryLog.deleteMany({}),
      Task.deleteMany({}),
      Project.deleteMany({}),
      Company.deleteMany({}),
      Category.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  const passwordHash = await bcrypt.hash('Team@123', 10);

  // 1. Seed Categories (Strictly Company & POC — no FL, no Personal)
  const [catCompany, catPoc] = await Category.create([
    { name: 'Company', slug: 'company', color: '#3b82f6', icon: 'building', isSystem: true },
    { name: 'POC', slug: 'poc', color: '#10b981', icon: 'flask', isSystem: true },
  ]);

  // 2. Seed 4-Tier Hierarchy Users: Admin -> Manager -> Team Leader -> Video Editor
  const adminUser = await User.create({
    name: 'Vikram Rao',
    username: 'admin',
    email: 'admin@teampulse.local',
    passwordHash,
    role: 'admin',
    title: 'Admin / Operations Head',
    teamName: 'Executive',
    avatarColor: '#6366f1',
    managerId: null,
    companyIds: [],
    isActive: true,
  });

  const managerUser = await User.create({
    name: 'Sarah Chen',
    username: 'sarah',
    email: 'sarah@teampulse.local',
    passwordHash,
    role: 'manager',
    title: 'Production Manager',
    teamName: 'Production Ops',
    avatarColor: '#0ea5e9',
    managerId: adminUser._id,
    companyIds: [],
    isActive: true,
  });

  const teamLeaderOne = await User.create({
    name: 'Alex Rivera',
    username: 'alex',
    email: 'alex@teampulse.local',
    passwordHash,
    role: 'team_leader',
    title: 'Post-Production Team Leader',
    teamName: 'Post-Production Alpha',
    avatarColor: '#8b5cf6',
    managerId: managerUser._id,
    companyIds: [],
    isActive: true,
  });

  const teamLeaderTwo = await User.create({
    name: 'Priya Nair',
    username: 'priya',
    email: 'priya@teampulse.local',
    passwordHash,
    role: 'team_leader',
    title: 'Motion & POC Team Leader',
    teamName: 'Motion & POC',
    avatarColor: '#14b8a6',
    managerId: managerUser._id,
    companyIds: [],
    isActive: true,
  });

  const editorRohan = await User.create({
    name: 'Rohan Mehta',
    username: 'rohan',
    email: 'rohan@teampulse.local',
    passwordHash,
    role: 'video_editor',
    title: 'Senior Video Editor',
    teamName: 'Post-Production Alpha',
    avatarColor: '#f59e0b',
    managerId: teamLeaderOne._id,
    companyIds: [],
    isActive: true,
  });

  const editorElena = await User.create({
    name: 'Elena Brooks',
    username: 'elena',
    email: 'elena@teampulse.local',
    passwordHash,
    role: 'video_editor',
    title: 'Video Editor',
    teamName: 'Motion & POC',
    avatarColor: '#ec4899',
    managerId: teamLeaderTwo._id,
    companyIds: [],
    isActive: true,
  });

  // 3. Seed Companies
  const companies = await Company.create([
    { name: 'Future Education', color: '#2563eb', description: 'Core EdTech video & LMS content', createdBy: adminUser._id },
    { name: 'Falcon Education', color: '#0ea5e9', description: 'K-12 & coaching video modules', createdBy: adminUser._id },
    { name: 'Ace FE', color: '#6366f1', description: 'Test prep & lecture production', createdBy: adminUser._id },
    { name: 'KREIS', color: '#14b8a6', description: 'Institutional training & media', createdBy: adminUser._id },
    { name: 'Lekhak', color: '#f97316', description: 'Editorial & visual storytelling', createdBy: adminUser._id },
    { name: 'Upmyranks', color: '#ec4899', description: 'Rankings & explainer reels', createdBy: adminUser._id },
  ]);

  const [compFuture, compFalcon, compAce, compKreis, compLekhak, compUpmy] = companies;

  // 4. Seed Projects under Companies
  const projects = await Project.create([
    {
      name: 'Physics Module Series',
      companyId: compFuture._id,
      color: '#2563eb',
      description: '40 HD chapter explainer videos',
      leadId: teamLeaderOne._id,
      status: 'active',
      createdBy: managerUser._id,
    },
    {
      name: 'Falcon Foundation Launch',
      companyId: compFalcon._id,
      color: '#0ea5e9',
      description: 'Orientation & promo video suite',
      leadId: teamLeaderTwo._id,
      status: 'active',
      createdBy: adminUser._id,
    },
    {
      name: 'Ace Mock Walkthroughs',
      companyId: compAce._id,
      color: '#6366f1',
      description: 'Solution video edits for mock tests',
      leadId: teamLeaderOne._id,
      status: 'active',
      createdBy: teamLeaderOne._id,
    },
    {
      name: 'Upmyranks AI Avatar POC',
      companyId: compUpmy._id,
      color: '#ec4899',
      description: 'Automated short-form recap POC',
      leadId: teamLeaderTwo._id,
      status: 'active',
      createdBy: adminUser._id,
    },
  ]);

  const [projPhysics, projFalcon, projAce, projUpmy] = projects;

  // 5. Seed Sample Tasks across Hierarchy
  const sampleTasks = [
    {
      title: 'Finalize Q4 video delivery schedule & editor bandwidth',
      description: 'Allocate weekly edit quotas across Future Education and Falcon Education.',
      categoryId: catCompany._id,
      companyId: compFuture._id,
      projectId: projPhysics._id,
      assigneeId: managerUser._id,
      createdBy: adminUser._id,
      priority: 'high',
      status: 'in_progress',
      assignedDate: offsetDate(0),
      dueDate: offsetDate(1),
      subtasks: [
        { id: 'sub-1', title: 'Review pending raw footage counts', done: true },
        { id: 'sub-2', title: 'Confirm Team Leader review slots', done: false },
      ],
    },
    {
      title: 'Cut & color-grade Physics Chapter 12 (Optics) final master',
      description: 'Sync lavalier audio, add lower-thirds, and export 1080p60 H.264.',
      categoryId: catCompany._id,
      companyId: compFuture._id,
      projectId: projPhysics._id,
      assigneeId: editorRohan._id,
      createdBy: teamLeaderOne._id,
      priority: 'urgent',
      status: 'todo',
      assignedDate: offsetDate(0),
      dueDate: offsetDate(0),
      subtasks: [
        { id: 'sub-3', title: 'Noise reduction & audio leveling', done: true },
        { id: 'sub-4', title: 'Insert motion callout graphics', done: false },
      ],
    },
    {
      title: 'Review Ace Mock Walkthroughs batch #04 before client handoff',
      description: 'Check pacing, equation overlays, and subtitle timing.',
      categoryId: catCompany._id,
      companyId: compAce._id,
      projectId: projAce._id,
      assigneeId: teamLeaderOne._id,
      createdBy: managerUser._id,
      priority: 'high',
      status: 'in_progress',
      assignedDate: offsetDate(0),
      dueDate: offsetDate(1),
      subtasks: [],
    },
    {
      title: 'Animate intro bumper & motion transitions for Falcon Launch',
      description: 'Deliver reusable MOGRT template for all Falcon editors.',
      categoryId: catCompany._id,
      companyId: compFalcon._id,
      projectId: projFalcon._id,
      assigneeId: editorElena._id,
      createdBy: teamLeaderTwo._id,
      priority: 'medium',
      status: 'todo',
      assignedDate: offsetDate(0),
      dueDate: offsetDate(2),
      subtasks: [],
    },
    {
      title: 'POC: AI auto-captioning & Hindi/English bilingual burn-in test',
      description: 'Test Whisper + Premiere Pro XML timing accuracy on 5 sample reels.',
      categoryId: catPoc._id,
      companyId: compUpmy._id,
      projectId: projUpmy._id,
      assigneeId: teamLeaderTwo._id,
      createdBy: adminUser._id,
      priority: 'high',
      status: 'in_progress',
      assignedDate: offsetDate(-1),
      dueDate: offsetDate(0),
      subtasks: [
        { id: 'sub-5', title: 'Export SRT & verify timestamps', done: true },
        { id: 'sub-6', title: 'Render side-by-side comparison', done: false },
      ],
    },
    {
      title: 'POC: 30-second vertical reel template for cross-brand promos',
      description: 'Standalone POC exploration for rapid social snippet turnaround.',
      categoryId: catPoc._id,
      companyId: null,
      projectId: null,
      assigneeId: editorElena._id,
      createdBy: editorElena._id,
      priority: 'low',
      status: 'done',
      assignedDate: offsetDate(-2),
      dueDate: offsetDate(-1),
      completedAt: new Date(Date.now() - 3600 * 1000 * 5),
      subtasks: [],
    },
    {
      title: 'Audit KREIS campus orientation video archive & missing B-roll',
      description: 'Compile shot list of missing campus clips for next shoot.',
      categoryId: catCompany._id,
      companyId: compKreis._id,
      projectId: null,
      assigneeId: adminUser._id,
      createdBy: adminUser._id,
      priority: 'high',
      status: 'todo',
      assignedDate: offsetDate(-2),
      dueDate: offsetDate(-1),
      subtasks: [],
    },
    {
      title: 'Grade Lekhak author spotlight interview #08',
      description: 'Apply warm LUT and balance two-camera angles.',
      categoryId: catCompany._id,
      companyId: compLekhak._id,
      projectId: null,
      assigneeId: editorRohan._id,
      createdBy: managerUser._id,
      priority: 'medium',
      status: 'todo',
      assignedDate: offsetDate(1),
      dueDate: offsetDate(3),
      subtasks: [],
    },
  ];

  const createdTasks = await Task.create(sampleTasks);

  // 6. Seed Initial History Logs
  const userMap = new Map(
    [adminUser, managerUser, teamLeaderOne, teamLeaderTwo, editorRohan, editorElena].map((u) => [
      String(u._id),
      u,
    ])
  );
  const logs = [];
  for (const t of createdTasks) {
    const actor = userMap.get(String(t.createdBy)) || adminUser;
    const assignee = userMap.get(String(t.assigneeId));
    logs.push({
      taskId: t._id,
      taskTitle: t.title,
      categoryId: t.categoryId ? String(t.categoryId) : '',
      companyId: t.companyId ? String(t.companyId) : '',
      projectId: t.projectId ? String(t.projectId) : '',
      assigneeId: t.assigneeId ? String(t.assigneeId) : '',
      actorId: String(actor._id),
      actorName: actor.name,
      actorRole: actor.role,
      action: 'created',
      summary: 'Task created',
      changes: [
        `Assignee: ${assignee?.name || 'Unassigned'}`,
        `Assigned: ${t.assignedDate}`,
        `Due: ${t.dueDate}`,
      ],
      timestamp: t.createdAt || new Date(),
    });
    if (t.status === 'done' && t.completedAt) {
      logs.push({
        taskId: t._id,
        taskTitle: t.title,
        categoryId: t.categoryId ? String(t.categoryId) : '',
        companyId: t.companyId ? String(t.companyId) : '',
        projectId: t.projectId ? String(t.projectId) : '',
        assigneeId: t.assigneeId ? String(t.assigneeId) : '',
        actorId: String(assignee?._id || actor._id),
        actorName: assignee?.name || actor.name,
        actorRole: assignee?.role || actor.role,
        action: 'completed',
        summary: 'Marked as Done',
        changes: ['Status: To Do -> Done'],
        timestamp: t.completedAt,
      });
    }
  }
  await HistoryLog.create(logs);

  return { seeded: true };
}
