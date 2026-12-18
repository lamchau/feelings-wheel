import { renderFullWheel } from './full-wheel.mjs';
import en from './locales/en.mjs';
import { moodColors } from './palette.mjs';
import { families, findPath, validateLocale } from './wheel.mjs';

const $ = (id) => document.getElementById(id);
const tabDefinitions = [
  { id: 'explore' },
  { id: 'overview', query: 'full-wheel' },
];
const columns = [
  { title: 'columnFamilies' },
  { title: 'columnFeelings', hint: 'columnChooseFamily' },
  { title: 'columnSpecifics', hint: 'columnChooseFeeling' },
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

function mount(locale = en) {
  const tabs = tabDefinitions.map(({ id, query = id }) => ({
    id, query, button: $(`${id}-tab`), panel: $(id),
  }));
  let collator;
  let ids = [];
  let selectedTab = 0;

  function sortedFeelings(nodes) {
    return [...nodes].sort((a, b) => collator.compare(locale.feelings[a.id][0], locale.feelings[b.id][0]));
  }

  function changePath(path) {
    if (path.length === ids.length && path.every((id, index) => id === ids[index])) return;
    ids = path;
    renderExplore();
  }

  function applyMoodColors(element, familyId) {
    const { fill, ink } = moodColors(familyId);
    element.style.setProperty('--mood-fill', fill);
    element.style.setProperty('--mood-ink', ink);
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
    $('reset').hidden = depth !== 3;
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
        if (event.detail === 0) (level === 2 ? $('reset') : $(`column-${level + 1}`)).focus();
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
    })) {
      $(id).textContent = locale.ui[key];
    }
    for (const { button, id } of tabs) button.textContent = locale.ui[id];
    renderFullWheel($('static-wheel'), locale);
    renderExplore();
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
