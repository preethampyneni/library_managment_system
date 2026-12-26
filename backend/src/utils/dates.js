export function nowUtcIso() {
  return new Date().toISOString();
}

export function addDaysUtcIso(days, fromDate = new Date()) {
  const date = new Date(fromDate.getTime());
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString();
}

export function isOverdue(status, dueDateIso, now = Date.now()) {
  if (status !== 'approved' || !dueDateIso) {
    return false;
  }
  const dueMs = new Date(dueDateIso).getTime();
  return Number.isFinite(dueMs) && dueMs < now;
}
