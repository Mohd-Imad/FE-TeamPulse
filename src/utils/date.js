export function toDateInputStr(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayStr() {
  return toDateInputStr(new Date());
}

export function offsetDateStr(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toDateInputStr(d);
}

export function formatShortDate(dateStr) {
  if (!dateStr) return 'No date';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatWeekdayShort(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { weekday: 'short' });
}

export function formatWeekdayLong(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { weekday: 'long' });
}

export function getRelativeDateLabel(dateStr) {
  if (!dateStr) return 'Unscheduled';
  const today = getTodayStr();
  const tomorrow = offsetDateStr(1);
  const yesterday = offsetDateStr(-1);
  if (dateStr === today) return 'Today';
  if (dateStr === tomorrow) return 'Tomorrow';
  if (dateStr === yesterday) return 'Yesterday';
  return formatShortDate(dateStr);
}

export function isOverdue(task) {
  if (!task?.dueDate || task.status === 'done') return false;
  return task.dueDate < getTodayStr();
}

export function isDueToday(task) {
  return Boolean(task?.dueDate && task.dueDate === getTodayStr());
}

export function isAssignedToday(task) {
  return Boolean(task?.assignedDate && task.assignedDate === getTodayStr());
}

export function getUpcomingDays(count = 7) {
  return Array.from({ length: count }, (_, i) => {
    const dateStr = offsetDateStr(i);
    return {
      dateStr,
      label: i === 0 ? 'Today' : i === 1 ? 'Tmrw' : formatWeekdayShort(dateStr),
      shortDate: formatShortDate(dateStr),
    };
  });
}

export function getMonthGrid(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1);
  const startDayOfWeek = firstDay.getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cells = [];
  const prevMonthDays = new Date(year, monthIndex, 0).getDate();
  for (let i = startDayOfWeek - 1; i >= 0; i--) {
    const day = prevMonthDays - i;
    const d = new Date(year, monthIndex - 1, day);
    cells.push({
      dateStr: toDateInputStr(d),
      dayNumber: day,
      inCurrentMonth: false,
    });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, monthIndex, day);
    cells.push({
      dateStr: toDateInputStr(d),
      dayNumber: day,
      inCurrentMonth: true,
    });
  }

  const totalNeeded = cells.length <= 35 ? 35 : 42;
  let nextDay = 1;
  while (cells.length < totalNeeded) {
    const d = new Date(year, monthIndex + 1, nextDay);
    cells.push({
      dateStr: toDateInputStr(d),
      dayNumber: nextDay,
      inCurrentMonth: false,
    });
    nextDay++;
  }

  return cells;
}

export function formatDateTime(isoStr) {
  if (!isoStr) return '';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return isoStr;
  return dt.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatTimeOnly(isoStr) {
  if (!isoStr) return '';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function getIsoDateKey(isoStr) {
  if (!isoStr) return '';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return '';
  return toDateInputStr(dt);
}

export function formatHistoryDateHeading(dateStr) {
  if (!dateStr) return 'Unknown Date';
  const today = getTodayStr();
  const yesterday = offsetDateStr(-1);
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const full = dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  if (dateStr === today) return `Today — ${full}`;
  if (dateStr === yesterday) return `Yesterday — ${full}`;
  return full;
}
