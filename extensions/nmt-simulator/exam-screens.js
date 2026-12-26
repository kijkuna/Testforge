import { renderMarkdown } from '../../src/core/markdown.js';
import { node, button, showDialog } from './exam-dom.js';
import { formatted } from './exam-entry.js';
import { examText as t, instructions, entry } from './exam-uk.js';

export function subjectChoice(names, available, accept) {
  const box = node('section', 'exam-choice');
  box.append(node('h1', '', t.choice), formatted(t.prompt));
  const next = button(entry.confirm, () => accept(selected), 'red');
  let selected;
  next.disabled = true;
  const order = [...new Set([...t.subjects.filter(s => names.includes(s)), ...names])];
  for (const subject of order) {
    const row = node('label', 'exam-subject');
    const radio = node('input');
    const playable = available(subject);
    if (!playable) {
      row.classList.add('unavailable');
      row.title = t.missing;
      radio.setAttribute('aria-description', t.missing);
    }
    Object.assign(radio, { type:'radio', name:'elective', value:subject });
    radio.onchange = () => {
      selected = subject;
      next.disabled = !playable;
    };
    row.append(radio, subject);
    box.append(row);
  }
  box.append(next);
  return box;
}

export function openReference(dialog, ref) {
  const bar = node('div', 'reference-bar');
  const viewport = node('div', 'reference-pages');
  viewport.tabIndex = 0;
  const pages = node('div');
  viewport.append(pages);
  for (const [index, url] of ref.pages.entries()) {
    const image = node('img');
    image.alt = ref.name + ' · ' + (index + 1) + ' / ' + ref.pages.length;
    image.src = url;
    pages.append(image);
  }
  let zoom = 1;
  function resize(delta) {
    const x = (viewport.scrollLeft + viewport.clientWidth / 2) / viewport.scrollWidth;
    const y = (viewport.scrollTop + viewport.clientHeight / 2) / viewport.scrollHeight;
    zoom = Math.round((zoom + delta) * 10) / 10;
    pages.style.setProperty('--zoom', zoom);
    viewport.scrollLeft = viewport.scrollWidth * x - viewport.clientWidth / 2;
    viewport.scrollTop = viewport.scrollHeight * y - viewport.clientHeight / 2;
    minus.disabled = zoom <= .6;
    plus.disabled = zoom >= 4;
  }
  const plus = button('+', () => resize(.2));
  const minus = button('−', () => resize(-.2));
  plus.setAttribute('aria-label', t.zoomIn);
  minus.setAttribute('aria-label', t.zoomOut);
  bar.append(node('h2', '', t.materials), node('span', '', t.scale), plus, minus,
    button(t.return, () => dialog.close(), 'red'));
  dialog.replaceChildren(bar, viewport);
  showDialog(dialog);
  viewport.focus({ preventScroll:true });
}

export function guidePage(second) {
  const guide = node('section', 'exam-guide');
  guide.hidden = true;
  renderMarkdown(guide, instructions(second));
  return guide;
}

export function missingAnswers(block) {
  const groups = new Map();
  for (const {subject, number, saved, draft, q} of block) {
    if (saved.length && (q.type !== 'matches' || saved.length === q.answers.length) &&
        JSON.stringify(saved) === JSON.stringify(draft)) continue;
    if (!groups.has(subject)) groups.set(subject, []);
    groups.get(subject).push(number);
  }
  return groups;
}

export function finishPrompt(dialog, blocks, index, finish) {
  const box = node('section', 'finish-prompt');
  const cancel = button(t.cancel, () => dialog.close(), 'red');
  const actions = node('div', 'finish-actions');
  actions.append(button(index + 1 < blocks.length ? t.endBlock(index + 1) : t.endTest, finish), cancel);
  box.append(node('h2', '', t.finish), node('p', '', t.reminder), actions);
  const groups = missingAnswers(blocks[index]);
  if (groups.size) {
    const notice = node('div', 'finish-missing');
    notice.append(node('h3', '', t.unanswered));
    for (const [subject, numbers] of groups) {
      const line = node('div');
      line.append(node('b', '', subject + ': '), 'Завдання ' + numbers.join(', '));
      notice.append(line);
    }
    box.append(notice);
  }
  dialog.replaceChildren(box);
  showDialog(dialog);
  cancel.focus();
}

export function breakPage(index, skip, start) {
  const box = node('section', 'exam-break');
  const clock = node('strong');
  const rules = node('div');
  for (const [heading, lines] of [[t.allowed, t.rest], [t.forbidden, t.restrictions]]) {
    rules.append(node('b', '', heading), ...lines.map(text => node('div', '', '• ' + text)));
  }
  const note = node('p', '', t.wait);
  const next = button(index === 1 ? t.next : 'Розпочати наступний блок ➜', start, 'red');
  const skipButton = button(t.skip, skip);
  next.hidden = true;
  box.append(node('h1', '', t.pause), clock, node('p', 'break-saved', '✅ ' + t.saved(index)),
    rules, node('p', 'break-locked', t.locked), note, next, skipButton);
  function update(seconds) {
    clock.textContent = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2,'0')).join(':');
    if (!seconds) {
      note.hidden = true;
      next.hidden = false;
      skipButton.disabled = true;
    }
  }
  return { box, update };
}

export function strikeScreen(count, action) {
  const failed = count >= 3;
  const screen = node('section', 'exam-strike');
  screen.append(node('h1', '', failed ? t.failed : t.alert),
    node('strong', '', failed ? t.limit : t.strike(count)),
    node('p', '', failed ? t.zero : t.warning),
    button(failed ? t.retry : t.resume, action, failed ? 'red' : ''));
  return screen;
}
