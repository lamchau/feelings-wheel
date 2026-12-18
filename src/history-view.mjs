import {
  exportHistory, historyKey, historyLimitKey, historyLimits, maxBackupBytes,
  mergeBackup, parseBackup, readHistory, readHistoryLimit, setHistoryLimit,
} from './history.mjs';
import { applyMoodColors } from './palette.mjs';
import { families } from './wheel.mjs';

const $ = (id) => document.getElementById(id);

function indexCheckIns(entries) {
  const days = new Map();
  const rows = entries.map((entry) => {
    const row = { at: entry.at, path: entry.path, date: new Date(entry.at) };
    const day = row.date.toDateString();
    if (!days.has(day)) days.set(day, { rows: [], moods: new Set() });
    const bucket = days.get(day);
    bucket.rows.push(row);
    bucket.moods.add(entry.path[0]);
    return row;
  });
  return { rows, days };
}

export function mountHistory({ onCleared }) {
  const panel = $('history');
  let locale;
  let backupMessage;
  let limitSaveFailed = false;
  let month = new Date();
  let selectedDay;

  function showBackupStatus(message) {
    backupMessage = message;
    $('backup-status').textContent = message ? locale.ui[message] : '';
  }

  function renderCalendar(checkIns) {
    const weekdays = new Intl.DateTimeFormat(locale.lang, { weekday: 'short' });
    const fullDate = new Intl.DateTimeFormat(locale.lang, { dateStyle: 'full' });
    const monthName = new Intl.DateTimeFormat(locale.lang, { month: 'long', year: 'numeric' });
    const dayNumber = new Intl.NumberFormat(locale.lang);
    const moodNames = new Intl.ListFormat(locale.lang);
    const year = month.getFullYear();
    const index = month.getMonth();
    const today = new Date().toDateString();
    const grid = $('calendar-days');
    const cells = document.createDocumentFragment();
    const heading = monthName.format(month);
    if ($('calendar-month').textContent !== heading) $('calendar-month').textContent = heading;
    for (let weekday = 0; weekday < 7; weekday++) {
      const label = document.createElement('span');
      label.className = 'calendar-weekday';
      label.textContent = weekdays.format(new Date(2026, 0, 4 + weekday));
      cells.append(label);
    }
    const firstWeekday = new Date(year, index, 1).getDay();
    for (let blank = 0; blank < firstWeekday; blank++) {
      const spacer = document.createElement('span');
      spacer.setAttribute('aria-hidden', 'true');
      cells.append(spacer);
    }
    const daysInMonth = new Date(year, index + 1, 0).getDate();
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, index, day);
      const key = date.toDateString();
      const summary = checkIns.days.get(key);
      const cell = document.createElement(summary ? 'button' : 'span');
      cell.className = 'calendar-day';
      cell.textContent = dayNumber.format(day);
      if (key === today) cell.setAttribute('aria-current', 'date');
      if (summary) {
        const moods = families.filter(({ id }) => summary.moods.has(id));
        cell.type = 'button';
        cell.setAttribute('aria-label', `${fullDate.format(date)} (${dayNumber.format(summary.rows.length)})`);
        cell.setAttribute('aria-description', moodNames.format(moods.map(({ id }) => locale.feelings[id][0])));
        cell.setAttribute('aria-pressed', key === selectedDay?.toDateString());
        const swatches = document.createElement('span');
        swatches.className = 'calendar-swatches';
        swatches.setAttribute('aria-hidden', 'true');
        swatches.append(...moods.map(moodSwatch));
        cell.append(swatches);
        cell.addEventListener('click', () => {
          selectedDay = key === selectedDay?.toDateString() ? undefined : date;
          for (const button of grid.querySelectorAll('button')) {
            button.setAttribute('aria-pressed', button === cell && selectedDay !== undefined);
          }
          renderCheckIns(checkIns);
        });
      }
      cells.append(cell);
    }
    grid.replaceChildren(cells);
  }

  function moodSwatch(family) {
    const swatch = document.createElement('span');
    swatch.className = 'mood-swatch';
    applyMoodColors(swatch, family.id);
    swatch.setAttribute('aria-hidden', 'true');
    return swatch;
  }

  function renderCalendarPalette() {
    const list = $('calendar-palette');
    list.setAttribute('aria-label', locale.ui.calendarPalette);
    list.replaceChildren(...families.map((family) => {
      const item = document.createElement('li');
      item.append(moodSwatch(family), locale.feelings[family.id][0]);
      return item;
    }));
  }

  function renderCheckIns(checkIns, unavailable = false) {
    const list = $('check-ins');
    list.replaceChildren();
    list.hidden = true;
    $('history-status').textContent = '';
    $('calendar-clear').hidden = !selectedDay;
    $('history-list-title').textContent = selectedDay
      ? new Intl.DateTimeFormat(locale.lang, { dateStyle: 'full' }).format(selectedDay)
      : locale.ui.allCheckIns;
    if (unavailable) {
      $('history-status').textContent = locale.ui.historyUnavailable;
      return;
    }
    const day = selectedDay?.toDateString();
    const visible = day ? (checkIns.days.get(day)?.rows ?? []) : checkIns.rows;
    if (!visible.length) {
      $('history-status').textContent = selectedDay ? locale.ui.noDayCheckIns : locale.ui.historyEmpty;
      return;
    }
    list.hidden = false;
    list.scrollTop = 0;
    const dateTime = new Intl.DateTimeFormat(locale.lang, { dateStyle: 'medium', timeStyle: 'short' });
    for (const { at, date, path } of visible) {
      const item = document.createElement('li');
      applyMoodColors(item, path[0]);
      const feeling = document.createElement('strong');
      const time = document.createElement('time');
      feeling.textContent = path.map((id) => locale.feelings[id][0]).join(' / ');
      time.dateTime = at;
      time.textContent = dateTime.format(date);
      item.append(feeling, time);
      list.append(item);
    }
  }

  function renderHistory() {
    if (panel.hidden) return;
    let entries = [];
    let limit = historyLimits[0];
    let unavailable = false;
    try {
      limit = readHistoryLimit(localStorage);
      entries = readHistory(localStorage);
    } catch {
      unavailable = true;
    }
    $('history-limit').value = limit;
    const checkIns = indexCheckIns(entries);
    renderCalendar(checkIns);
    renderCheckIns(checkIns, unavailable);
  }

  function setLocale(nextLocale) {
    locale = nextLocale;
    for (const [id, key] of Object.entries({
      'history-title': 'historyTitle', 'history-note': 'historyNote',
      'history-limit-label': 'historyLimit', 'history-limit-hint': 'historyLimitHint',
      'backup-title': 'backupTitle', 'manage-history-title': 'manageHistoryTitle',
      'export-history': 'exportHistory', 'import-history': 'importHistory', 'backup-warning': 'backupWarning',
      'calendar-hint': 'calendarHint', 'calendar-clear': 'showAllCheckIns',
      'clear-history': 'clearHistory',
    })) {
      $(id).textContent = locale.ui[key];
    }
    const number = new Intl.NumberFormat(locale.lang);
    const limit = $('history-limit');
    limit.replaceChildren(...historyLimits.map((value) => new Option(number.format(value), value)));
    $('history-limit-status').textContent = limitSaveFailed ? locale.ui.historyLimitFailed : '';
    $('calendar-prev').setAttribute('aria-label', locale.ui.previousMonth);
    $('calendar-next').setAttribute('aria-label', locale.ui.nextMonth);
    renderCalendarPalette();
    renderHistory();
    showBackupStatus(backupMessage);
  }

  window.addEventListener('storage', (event) => {
    if (event.key === historyKey || event.key === historyLimitKey || event.key === null) renderHistory();
  });
  $('history-limit').addEventListener('change', (event) => {
    try {
      setHistoryLimit(localStorage, Number(event.currentTarget.value));
      limitSaveFailed = false;
    } catch {
      limitSaveFailed = true;
    }
    $('history-limit-status').textContent = limitSaveFailed ? locale.ui.historyLimitFailed : '';
    renderHistory();
  });
  for (const [id, delta] of [['calendar-prev', -1], ['calendar-next', 1]]) {
    $(id).addEventListener('click', () => {
      month = new Date(month.getFullYear(), month.getMonth() + delta, 1);
      selectedDay = undefined;
      renderHistory();
    });
  }
  $('calendar-clear').addEventListener('click', () => {
    selectedDay = undefined;
    renderHistory();
    $('history-list-title').focus();
  });
  $('clear-history').addEventListener('click', () => {
    if (!window.confirm(locale.ui.confirmClearHistory)) return;
    try {
      localStorage.removeItem(historyKey);
    } catch {
      showBackupStatus('backupFailed');
      return;
    }
    selectedDay = undefined;
    onCleared();
    renderHistory();
    showBackupStatus('historyCleared');
  });
  $('export-history').addEventListener('click', () => {
    let backup;
    try {
      backup = exportHistory(localStorage);
    } catch {
      showBackupStatus('backupFailed');
      return;
    }
    const url = URL.createObjectURL(new Blob([backup], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'feelings-wheel-history.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showBackupStatus('backupExported');
  });
  const historyFile = $('history-file');
  $('import-history').addEventListener('click', () => historyFile.click());
  historyFile.addEventListener('change', async () => {
    const file = historyFile.files[0];
    historyFile.value = '';
    if (!file) return;
    let entries;
    try {
      if (file.size > maxBackupBytes) {
        showBackupStatus('backupInvalid');
        return;
      }
      entries = parseBackup(await file.text());
    } catch {
      showBackupStatus('backupInvalid');
      return;
    }
    try {
      mergeBackup(localStorage, entries);
    } catch {
      showBackupStatus('backupFailed');
      return;
    }
    renderHistory();
    showBackupStatus('backupImported');
  });
  return { setLocale, refresh: renderHistory };
}
