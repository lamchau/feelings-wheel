import { findPath } from './wheel.mjs';

export const historyKey = 'feelings-wheel.history.v1';
export const historyLimitKey = 'feelings-wheel.history.limit';
export const historyLimits = Object.freeze([50, 100, 250, 500]);
const maxHistoryLimit = historyLimits.at(-1);
const backupVersion = 1;
export const maxBackupBytes = 256 * 1024;

function validEntry(entry) {
  if (!Array.isArray(entry?.path) || entry.path.length !== 3 ||
      typeof entry.at !== 'string' || !Number.isFinite(Date.parse(entry.at))) return false;
  if (new Date(entry.at).toISOString() !== entry.at) return false;
  try {
    return findPath(entry.path).at(-1).children.length === 0;
  } catch (error) {
    if (error instanceof RangeError) return false;
    throw error;
  }
}

export function readHistoryLimit(storage) {
  const limit = Number(storage.getItem(historyLimitKey));
  return historyLimits.includes(limit) ? limit : historyLimits[0];
}

export function setHistoryLimit(storage, limit) {
  if (!historyLimits.includes(limit)) throw new RangeError('Invalid history limit');
  storage.setItem(historyLimitKey, String(limit));
}

function newest(entries, limit) {
  return entries.toSorted((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, limit);
}

export function readHistory(storage) {
  let entries;
  try {
    entries = JSON.parse(storage.getItem(historyKey) ?? '[]');
  } catch (error) {
    if (error instanceof SyntaxError) return [];
    throw error;
  }
  return Array.isArray(entries) ? newest(entries.filter(validEntry), maxHistoryLimit) : [];
}

export function saveCheckIn(storage, path, now = new Date()) {
  const entry = { at: now.toISOString(), path };
  if (!validEntry(entry)) throw new RangeError('A check-in must have a complete feeling path');
  const entries = newest([entry, ...readHistory(storage)], readHistoryLimit(storage));
  storage.setItem(historyKey, JSON.stringify(entries));
}

export function exportHistory(storage) {
  const entries = readHistory(storage).map(({ at, path }) => ({ at, path }));
  return JSON.stringify({ version: backupVersion, entries }, null, 2);
}

export function parseBackup(text) {
  const backup = JSON.parse(text);
  if (backup?.version !== backupVersion || !Array.isArray(backup.entries) ||
      backup.entries.length > maxHistoryLimit || !backup.entries.every(validEntry)) {
    throw new TypeError('Invalid check-in backup');
  }
  return backup.entries.map(({ at, path }) => ({ at, path }));
}

export function mergeBackup(storage, entries) {
  const current = readHistory(storage);
  const seen = new Set(current.map(({ at, path }) => JSON.stringify([at, path])));
  const additions = entries.filter(({ at, path }) => {
    const id = JSON.stringify([at, path]);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  storage.setItem(historyKey, JSON.stringify(newest([...current, ...additions], readHistoryLimit(storage))));
}
