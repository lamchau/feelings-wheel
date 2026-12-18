import { findPath, wheelDepth } from './wheel.mjs';

export const historyKey = 'feelings-wheel.history.v1';
export const historyLimitKey = 'feelings-wheel.history.limit';
export const historyLimits = Object.freeze([50, 100, 250, 500]);
const maxHistoryLimit = historyLimits.at(-1);
const backupVersion = 1;
export const maxBackupBytes = 256 * 1024;

function validEntry(entry) {
  const { at, path } = entry ?? {};
  if (!Array.isArray(path) || path.length !== wheelDepth ||
      typeof at !== 'string' || !Number.isFinite(Date.parse(at))) return false;
  if (new Date(at).toISOString() !== at) return false;
  for (const id of path) {
    if (typeof id !== 'string') return false;
  }
  try {
    findPath(path);
    return true;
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
  return entries.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, limit);
}

export function readHistory(storage) {
  const raw = storage.getItem(historyKey);
  if (raw == null) return [];
  let entries;
  try {
    entries = JSON.parse(raw);
  } catch (error) {
    if (error instanceof SyntaxError) return [];
    throw error;
  }
  return Array.isArray(entries) ? newest(entries.filter(validEntry), maxHistoryLimit) : [];
}

function writeHistory(storage, entries) {
  storage.setItem(historyKey, JSON.stringify(newest(entries, readHistoryLimit(storage))));
}

export function saveCheckIn(storage, path, now = new Date()) {
  const entry = { at: now.toISOString(), path };
  if (!validEntry(entry)) throw new RangeError('A check-in must have a complete feeling path');
  writeHistory(storage, [entry, ...readHistory(storage)]);
}

function backupEntry({ at, path }) {
  return { at, path };
}

export function exportHistory(storage) {
  const entries = readHistory(storage).map(backupEntry);
  return JSON.stringify({ version: backupVersion, entries }, null, 2);
}

export function parseBackup(text) {
  const backup = JSON.parse(text);
  if (backup?.version !== backupVersion || !Array.isArray(backup.entries) ||
      backup.entries.length > maxHistoryLimit || !backup.entries.every(validEntry)) {
    throw new TypeError('Invalid check-in backup');
  }
  return backup.entries.map(backupEntry);
}

function entryId({ at, path }) {
  return JSON.stringify([at, path]);
}

export function mergeBackup(storage, entries) {
  const current = readHistory(storage);
  const seen = new Set(current.map(entryId));
  entries.forEach((entry) => {
    const id = entryId(entry);
    if (seen.has(id)) return;
    seen.add(id);
    current.push(entry);
  });
  writeHistory(storage, current);
}
