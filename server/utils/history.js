const STATUS_LABELS = {
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
};

const PRIORITY_LABELS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

function truncateText(str, max = 40) {
  const clean = String(str || '').trim().replace(/\s+/g, ' ');
  if (!clean) return 'Empty';
  return clean.length > max ? `"${clean.slice(0, max - 1)}…"` : `"${clean}"`;
}

function buildSubtaskChanges(prevSubs = [], nextSubs = []) {
  const changes = [];
  const prevMap = new Map(prevSubs.map((s) => [s.id, s]));
  const nextMap = new Map(nextSubs.map((s) => [s.id, s]));

  nextSubs.forEach((s) => {
    const old = prevMap.get(s.id);
    if (!old) {
      changes.push(`Subtask added: ${truncateText(s.title, 35)}`);
    } else {
      if (old.title !== s.title) {
        changes.push(`Subtask renamed: ${truncateText(old.title, 25)} -> ${truncateText(s.title, 25)}`);
      }
      if (Boolean(old.done) !== Boolean(s.done)) {
        changes.push(`Subtask ${s.done ? 'checked' : 'unchecked'}: ${truncateText(s.title, 35)}`);
      }
    }
  });

  prevSubs.forEach((s) => {
    if (!nextMap.has(s.id)) {
      changes.push(`Subtask removed: ${truncateText(s.title, 35)}`);
    }
  });

  return changes;
}

export function buildTaskChangeList(lookups, prev, next) {
  const { catMap, compMap, projMap, userMap } = lookups;
  const changes = [];
  const changedFields = [];

  if (prev.status !== next.status) {
    changes.push(`Status: ${STATUS_LABELS[prev.status] || prev.status} -> ${STATUS_LABELS[next.status] || next.status}`);
    changedFields.push('Status');
  }
  if ((prev.assigneeId || '') !== (next.assigneeId || '')) {
    const prevUser = userMap.get(prev.assigneeId)?.name || 'Unassigned';
    const nextUser = userMap.get(next.assigneeId)?.name || 'Unassigned';
    changes.push(`Assignee: ${prevUser} -> ${nextUser}`);
    changedFields.push('Assignee');
  }
  if ((prev.title || '') !== (next.title || '')) {
    changes.push(`Title: ${truncateText(prev.title, 30)} -> ${truncateText(next.title, 30)}`);
    changedFields.push('Title');
  }
  if ((prev.description || '') !== (next.description || '')) {
    changes.push(`Notes: ${truncateText(prev.description, 30)} -> ${truncateText(next.description, 30)}`);
    changedFields.push('Notes');
  }
  if ((prev.categoryId || '') !== (next.categoryId || '')) {
    const prevCat = catMap.get(prev.categoryId)?.name || 'Uncategorized';
    const nextCat = catMap.get(next.categoryId)?.name || 'Uncategorized';
    changes.push(`Category: ${prevCat} -> ${nextCat}`);
    changedFields.push('Category');
  }
  if ((prev.companyId || '') !== (next.companyId || '')) {
    const prevComp = prev.companyId ? compMap.get(prev.companyId)?.name || 'Company' : 'Standalone POC';
    const nextComp = next.companyId ? compMap.get(next.companyId)?.name || 'Company' : 'Standalone POC';
    changes.push(`Company: ${prevComp} -> ${nextComp}`);
    changedFields.push('Company');
  }
  if ((prev.projectId || '') !== (next.projectId || '')) {
    const prevProj = prev.projectId ? projMap.get(prev.projectId)?.name || 'Project' : 'No Project';
    const nextProj = next.projectId ? projMap.get(next.projectId)?.name || 'Project' : 'No Project';
    changes.push(`Project: ${prevProj} -> ${nextProj}`);
    changedFields.push('Project');
  }
  if ((prev.priority || 'medium') !== (next.priority || 'medium')) {
    changes.push(`Priority: ${PRIORITY_LABELS[prev.priority] || prev.priority} -> ${PRIORITY_LABELS[next.priority] || next.priority}`);
    changedFields.push('Priority');
  }
  if ((prev.assignedDate || '') !== (next.assignedDate || '')) {
    changes.push(`Assigned Date: ${prev.assignedDate || 'None'} -> ${next.assignedDate || 'None'}`);
    changedFields.push('Assigned Date');
  }
  if ((prev.dueDate || '') !== (next.dueDate || '')) {
    changes.push(`Due Date: ${prev.dueDate || 'None'} -> ${next.dueDate || 'None'}`);
    changedFields.push('Due Date');
  }

  const subChanges = buildSubtaskChanges(prev.subtasks || [], next.subtasks || []);
  if (subChanges.length > 0) {
    changes.push(...subChanges);
    changedFields.push('Subtasks');
  }

  return { changes, changedFields };
}
