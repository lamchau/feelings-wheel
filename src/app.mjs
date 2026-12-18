import { renderFullWheel } from './full-wheel.mjs';
import {
  exportHistory, historyKey, historyLimitKey, historyLimits, maxBackupBytes,
  mergeBackup, parseBackup, readHistory, readHistoryLimit, saveCheckIn, setHistoryLimit,
} from './history.mjs';
import en from './locales/en.mjs';
import { moodColors } from './palette.mjs';
import { families, findPath, validateLocale } from './wheel.mjs';

const $ = (id) => document.getElementById(id);
const tabDefinitions = [
  { id: 'explore' },
  { id: 'overview', query: 'full-wheel' },
  { id: 'history' },
];
const columns = [
  { title: 'columnFamilies' },
  { title: 'columnFeelings', hint: 'columnChooseFamily' },
  { title: 'columnSpecifics', hint: 'columnChooseFeeling' },
];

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

function setupTheme() {
  const preference = matchMedia('(prefers-color-scheme: dark)');
  const key = 'feelings-wheel.theme';
  const root = document.documentElement;
  const toggle = $('theme');
  let override;
  try {
    const saved = localStorage.getItem(key);
    if (saved === 'light' || saved === 'dark') override = saved;
  } catch {
    // The toggle still works when storage is blocked.
  }

  function update() {
    const theme = override ?? (preference.matches ? 'dark' : 'light');
    root.dataset.theme = theme;
    toggle.setAttribute('aria-checked', theme === 'dark');
    document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).backgroundColor;
  }

  toggle.addEventListener('click', () => {
    override = root.dataset.theme === 'dark' ? 'light' : 'dark';
    update();
    try {
      localStorage.setItem(key, override);
    } catch {
      // Keep the in-page choice even when it cannot be saved.
    }
  });
  preference.addEventListener('change', update);
  update();
}

function mount(locale = en) {
  const tabs = tabDefinitions.map(({ id, query = id }) => ({
    id, query, button: $(`${id}-tab`), panel: $(id),
  }));
  let collator;
  let ids = [];
  let selectedTab = 0;
  let saveMessage;
  let backupMessage;
  let limitSaveFailed = false;
  let month = new Date();
  let selectedDay;

  function sortedFeelings(nodes) {
    return [...nodes].sort((a, b) => collator.compare(locale.feelings[a.id][0], locale.feelings[b.id][0]));
  }

  function showBackupStatus(message) {
    backupMessage = message;
    $('backup-status').textContent = message ? locale.ui[message] : '';
  }

  function updateSaveStatus() {
    $('save-check-in').setAttribute('aria-disabled', saveMessage === 'checkInSaved');
    $('save-status').textContent = saveMessage ? locale.ui[saveMessage] : '';
  }

  function changePath(path) {
    if (path.length === ids.length && path.every((id, index) => id === ids[index])) return;
    ids = path;
    saveMessage = undefined;
    renderExplore();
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

  function applyMoodColors(element, familyId) {
    const { fill, ink } = moodColors(familyId);
    element.style.setProperty('--mood-fill', fill);
    element.style.setProperty('--mood-ink', ink);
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
    if (tabs[selectedTab].id !== 'history') return;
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

  function activateTab(index, focus = false) {
    const previous = tabs[selectedTab];
    const focused = document.activeElement;
    const moveFocus = focus || (selectedTab !== index &&
      (previous.button === focused || previous.panel.contains(focused)));
    selectedTab = index;
    tabs.forEach(({ button, panel }, position) => {
      const active = position === index;
      button.tabIndex = active ? 0 : -1;
      button.setAttribute('aria-selected', active);
      panel.hidden = !active;
    });
    if (moveFocus) tabs[index].button.focus();
    renderHistory();
  }

  function selectTab(index, focus = false) {
    if (index !== selectedTab) {
      const url = new URL(location.href);
      url.searchParams.set('tab', tabs[index].query);
      history.pushState(null, '', url);
    }
    activateTab(index, focus);
  }

  function restoreTab() {
    const query = new URLSearchParams(location.search).get('tab');
    const index = Math.max(0, tabs.findIndex((tab) => tab.query === query));
    activateTab(index);
  }

  function renderExplore() {
    const path = findPath(ids);
    const current = path.at(-1);
    const depth = path.length;
    $('trail').hidden = depth === 0;
    $('check-in-actions').hidden = depth !== 3;
    updateSaveStatus();
    $('path').textContent = path.map(({ id }) => locale.feelings[id][0]).join(' / ');
    $('stage').hidden = depth === 3;
    $('stage').textContent = depth === 3 ? '' : locale.ui[`stage${depth + 1}`];
    [$('step-title').textContent, $('description').textContent] = current
      ? locale.feelings[current.id]
      : [locale.ui.choose, locale.ui.chooseHint];
    const summary = $('feeling-summary');
    summary.classList.toggle('has-feeling', Boolean(current));
    if (current) applyMoodColors(summary, path[0].id);

    const choices = $('choices');
    const focused = choices.contains(document.activeElement) ? document.activeElement : null;
    function makeChoice(node, level) {
      const [name, description] = locale.feelings[node.id];
      const choice = document.createElement('button');
      choice.type = 'button';
      choice.id = `choice-${node.id}`;
      const choiceName = document.createElement('strong');
      const choiceDescription = document.createElement('span');
      choiceName.id = `name-${node.id}`;
      choiceDescription.id = `description-${node.id}`;
      choiceName.textContent = name;
      choiceDescription.textContent = description;
      choice.setAttribute('aria-labelledby', choiceName.id);
      choice.setAttribute('aria-describedby', choiceDescription.id);
      choice.append(choiceName, choiceDescription);
      applyMoodColors(choice, level === 0 ? node.id : path[0].id);
      choice.setAttribute('aria-pressed', ids[level] === node.id);
      choice.addEventListener('click', (event) => {
        changePath([...ids.slice(0, level), node.id]);
        if (event.detail === 0) (level === 2 ? $('save-check-in') : $(`column-${level + 1}`)).focus();
      });
      return choice;
    }
    const levels = [families, path[0]?.children, path[1]?.children];
    choices.replaceChildren(...columns.map(({ title, hint }, level) => {
      const nodes = levels[level];
      const column = document.createElement('section');
      if (level > 0 && path.length) applyMoodColors(column, path[0].id);
      column.toggleAttribute('data-inactive', level !== Math.min(depth, 2));
      const heading = document.createElement('h3');
      heading.id = `column-${level}`;
      heading.tabIndex = -1;
      heading.textContent = locale.ui[title];
      column.setAttribute('aria-labelledby', heading.id);
      column.append(heading);
      if (nodes) {
        column.append(...sortedFeelings(nodes).map((node) => makeChoice(node, level)));
      } else {
        const empty = document.createElement('p');
        empty.textContent = locale.ui[hint];
        column.append(empty);
      }
      return column;
    }));
    if (focused) $(focused.id)?.focus({ preventScroll: true });
  }

  function setLocale(nextLocale) {
    validateLocale(nextLocale, en);
    collator = new Intl.Collator(nextLocale.lang);
    locale = nextLocale;
    document.documentElement.lang = locale.lang;
    document.title = locale.ui.title;
    for (const [id, key] of Object.entries({
      eyebrow: 'eyebrow', title: 'title', intro: 'intro', reset: 'reset', 'overview-hint': 'overviewHint',
      'zoom-label': 'zoom', credit: 'credit', 'theme-label': 'darkMode',
      'instructions-link': 'instructions', 'sources-link': 'sources',
      'history-title': 'historyTitle', 'history-note': 'historyNote',
      'history-limit-label': 'historyLimit', 'history-limit-hint': 'historyLimitHint',
      'save-check-in': 'saveCheckIn',
      'backup-title': 'backupTitle', 'manage-history-title': 'manageHistoryTitle',
      'export-history': 'exportHistory', 'import-history': 'importHistory', 'backup-warning': 'backupWarning',
      'calendar-hint': 'calendarHint', 'calendar-clear': 'showAllCheckIns',
      'clear-history': 'clearHistory',
    })) {
      $(id).textContent = locale.ui[key];
    }
    for (const { button, id } of tabs) button.textContent = locale.ui[id];
    const number = new Intl.NumberFormat(locale.lang);
    const limit = $('history-limit');
    limit.replaceChildren(...historyLimits.map((value) => new Option(number.format(value), value)));
    $('history-limit-status').textContent = limitSaveFailed ? locale.ui.historyLimitFailed : '';
    $('calendar-prev').setAttribute('aria-label', locale.ui.previousMonth);
    $('calendar-next').setAttribute('aria-label', locale.ui.nextMonth);
    renderFullWheel($('static-wheel'), locale);
    renderExplore();
    renderCalendarPalette();
    renderHistory();
    showBackupStatus(backupMessage);
  }

  for (const [index, { button }] of tabs.entries()) {
    button.addEventListener('click', () => selectTab(index));
    button.addEventListener('keydown', (event) => {
      const destinations = {
        ArrowLeft: (selectedTab + tabs.length - 1) % tabs.length,
        ArrowRight: (selectedTab + 1) % tabs.length,
        Home: 0, End: tabs.length - 1,
      };
      if (!Object.hasOwn(destinations, event.key)) return;
      event.preventDefault();
      selectTab(destinations[event.key], true);
    });
  }
  window.addEventListener('popstate', restoreTab);
  $('reset').addEventListener('click', () => {
    changePath([]);
    $('step-title').focus({ preventScroll: true });
    $('feeling-summary').scrollIntoView({ block: 'nearest' });
  });
  $('save-check-in').addEventListener('click', () => {
    if (saveMessage === 'checkInSaved') return;
    try {
      saveCheckIn(localStorage, ids);
    } catch {
      saveMessage = 'checkInFailed';
      updateSaveStatus();
      return;
    }
    saveMessage = 'checkInSaved';
    updateSaveStatus();
    renderHistory();
  });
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
    saveMessage = undefined;
    updateSaveStatus();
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
  $('zoom').addEventListener('click', () => {
    const view = $('image-view');
    const zoomed = view.classList.toggle('is-zoomed');
    $('zoom').setAttribute('aria-pressed', zoomed);
    if (zoomed) {
      view.scrollLeft = (view.scrollWidth - view.clientWidth) / 2;
      view.scrollTop = (view.scrollHeight - view.clientHeight) / 2;
    }
  });

  setupTheme();
  setLocale(locale);
  restoreTab();
  return { setLocale };
}

export const wheel = mount();
