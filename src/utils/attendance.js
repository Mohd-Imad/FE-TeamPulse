export const REQUIRED_SHIFT_MINUTES = 510; // 8 hours 30 minutes (8h 30m)

/** Format an ISO timestamp into localized HH:MM AM/PM clock time. */
export function formatClockTime(iso) {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

/** Format a duration in whole minutes into "Xh YYm" or "Ym". */
export function formatDurationMinutes(mins) {
  const total = Math.max(0, Math.round(Number(mins || 0)));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

/** Format elapsed shift time from startIso to nowMs as "HHh MMm SSs". */
export function formatElapsedSeconds(startIso, nowMs) {
  if (!startIso) return '00h 00m 00s';
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(startIso).getTime()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

/** Return active users visible in attendance views for currentUser (admin excluded for non-admins). */
export function getScopedAttendanceMembers(users = [], currentUser) {
  const active = users.filter((u) => u.isActive !== false);
  const myTeam = String(currentUser?.teamName || '').trim().toLowerCase();
  if (currentUser?.role === 'admin') return active;
  if (currentUser?.role === 'team_leader') {
    return active.filter(
      (u) =>
        u.id === currentUser?.id ||
        (myTeam && u.role !== 'admin' && String(u.teamName || '').trim().toLowerCase() === myTeam)
    );
  }
  return active.filter((u) => u.id === currentUser?.id);
}

/** Summarize attendance code counts, worked minutes, and OT hours for a YYYY-MM month. */
export function summarizeAttendanceMonth(records = [], monthPrefix, allowedUserIds = null, todayStr = '', nowMs = Date.now()) {
  const counts = { P: 0, WFH: 0, HD: 0, CL: 0, SL: 0, OT: 0, MISSED: 0, otHours: 0, workedMinutes: 0 };
  records.forEach((rec) => {
    if (!rec.date?.startsWith(monthPrefix)) return;
    if (allowedUserIds && !allowedUserIds.has(rec.userId)) return;
    if (counts[rec.code] !== undefined) counts[rec.code] += 1;
    counts.otHours += Number(rec.otHours || 0);
    if (rec.punchIn && !rec.punchOut && todayStr && rec.date === todayStr) {
      counts.workedMinutes += Math.max(0, Math.round((nowMs - new Date(rec.punchIn).getTime()) / 60000));
    } else {
      counts.workedMinutes += Number(rec.workedMinutes || 0);
    }
  });
  counts.otHours = Math.round(counts.otHours * 100) / 100;
  return counts;
}
