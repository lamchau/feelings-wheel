import { applyMoodColors } from './palette.mjs';
import { families, findPath, wheelDepth } from './wheel.mjs';

const columns = [
  { title: 'columnFamilies' },
  { title: 'columnFeelings', hint: 'columnChooseFamily' },
  { title: 'columnSpecifics', hint: 'columnChooseFeeling' },
];

export function mountExplore({ saveCheckIn, onSaved }) {
  const $ = (id) => document.getElementById(id);
  const choices = $('choices');
  const save = $('save-check-in');
  const summary = $('feeling-summary');
  const stepTitle = $('step-title');
  let locale;
  let collator;
  let ids = [];
  let saveMessage;

  function updateSaveStatus() {
    save.setAttribute('aria-disabled', saveMessage === 'checkInSaved');
    $('save-status').textContent = saveMessage ? locale.ui[saveMessage] : '';
  }

  function clearSaveStatus() {
    saveMessage = undefined;
    updateSaveStatus();
  }

  function changePath(path) {
    if (path.length === ids.length && path.every((id, index) => id === ids[index])) return;
    ids = path;
    saveMessage = undefined;
    render();
  }

  function makeChoice(node, level, familyId) {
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
    applyMoodColors(choice, level === 0 ? node.id : familyId);
    choice.setAttribute('aria-pressed', ids[level] === node.id);
    choice.addEventListener('click', (event) => {
      changePath([...ids.slice(0, level), node.id]);
      if (event.detail === 0) {
        const next = level + 1 === wheelDepth ? save : $(`column-${level + 1}`);
        next.focus();
      }
    });
    return choice;
  }

  function render() {
    const path = findPath(ids);
    const current = path.at(-1);
    const depth = path.length;
    const complete = depth === wheelDepth;
    const familyId = path[0]?.id;
    $('trail').hidden = depth === 0;
    $('check-in-actions').hidden = !complete;
    updateSaveStatus();
    $('path').textContent = path.map(({ id }) => locale.feelings[id][0]).join(' / ');
    $('stage').hidden = complete;
    $('stage').textContent = complete ? '' : locale.ui[`stage${depth + 1}`];
    const [name, description] = current
      ? locale.feelings[current.id]
      : [locale.ui.choose, locale.ui.chooseHint];
    stepTitle.textContent = name;
    $('description').textContent = description;
    summary.classList.toggle('has-feeling', Boolean(current));
    if (current) applyMoodColors(summary, familyId);

    const focused = choices.contains(document.activeElement) ? document.activeElement : null;
    const levels = [families, path[0]?.children, path[1]?.children];
    const activeLevel = Math.min(depth, wheelDepth - 1);
    choices.replaceChildren(...columns.map(({ title, hint }, level) => {
      const nodes = levels[level];
      const column = document.createElement('section');
      if (level > 0 && current) applyMoodColors(column, familyId);
      column.toggleAttribute('data-inactive', level !== activeLevel);
      const heading = document.createElement('h3');
      heading.id = `column-${level}`;
      heading.tabIndex = -1;
      heading.textContent = locale.ui[title];
      column.setAttribute('aria-labelledby', heading.id);
      column.append(heading);
      if (nodes) {
        const sorted = [...nodes].sort((a, b) =>
          collator.compare(locale.feelings[a.id][0], locale.feelings[b.id][0]));
        column.append(...sorted.map((node) => makeChoice(node, level, familyId)));
      } else {
        const empty = document.createElement('p');
        empty.textContent = locale.ui[hint];
        column.append(empty);
      }
      return column;
    }));
    if (focused) $(focused.id)?.focus({ preventScroll: true });
  }

  $('reset').addEventListener('click', () => {
    changePath([]);
    stepTitle.focus({ preventScroll: true });
    summary.scrollIntoView({ block: 'nearest' });
  });
  save.addEventListener('click', () => {
    if (saveMessage === 'checkInSaved') return;
    try {
      saveCheckIn(ids);
    } catch {
      saveMessage = 'checkInFailed';
      updateSaveStatus();
      return;
    }
    saveMessage = 'checkInSaved';
    updateSaveStatus();
    onSaved();
  });

  return {
    setLocale(nextLocale) {
      collator = new Intl.Collator(nextLocale.lang);
      locale = nextLocale;
      $('reset').textContent = locale.ui.reset;
      save.textContent = locale.ui.saveCheckIn;
      render();
    },
    clearSaveStatus,
  };
}
