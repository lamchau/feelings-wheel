import { mountExplore } from './explore.mjs';
import { renderFullWheel } from './full-wheel.mjs';
import { mountHistory } from './history-view.mjs';
import { saveCheckIn } from './history.mjs';
import en from './locales/en.mjs';
import { validateLocale } from './wheel.mjs';

const $ = (id) => document.getElementById(id);
const tabDefinitions = [
  { id: 'explore' },
  { id: 'overview', query: 'full-wheel' },
  { id: 'history' },
];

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

function mount() {
  const tabs = tabDefinitions.map(({ id, query = id }) => ({
    id, query, button: $(`${id}-tab`), panel: $(id),
  }));
  const historyView = mountHistory({ onCleared: () => explore.clearSaveStatus() });
  const explore = mountExplore({
    saveCheckIn: (ids) => saveCheckIn(localStorage, ids),
    onSaved: historyView.refresh,
  });
  let selectedTab = 0;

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
    historyView.refresh();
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

  function setLocale(locale) {
    validateLocale(locale, en);
    document.documentElement.lang = locale.lang;
    document.title = locale.ui.title;
    for (const [id, key] of Object.entries({
      eyebrow: 'eyebrow', title: 'title', intro: 'intro', 'overview-hint': 'overviewHint',
      'zoom-label': 'zoom', credit: 'credit', 'theme-label': 'darkMode',
      'instructions-link': 'instructions', 'sources-link': 'sources',
    })) {
      $(id).textContent = locale.ui[key];
    }
    for (const { button, id } of tabs) button.textContent = locale.ui[id];
    renderFullWheel($('static-wheel'), locale);
    explore.setLocale(locale);
    historyView.setLocale(locale);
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
  const zoom = $('zoom');
  zoom.addEventListener('click', () => {
    const view = $('image-view');
    const zoomed = view.classList.toggle('is-zoomed');
    zoom.setAttribute('aria-pressed', zoomed);
    if (zoomed) {
      view.scrollLeft = (view.scrollWidth - view.clientWidth) / 2;
      view.scrollTop = (view.scrollHeight - view.clientHeight) / 2;
    }
  });

  setupTheme();
  setLocale(en);
  restoreTab();
  return { setLocale };
}

export const wheel = mount();
