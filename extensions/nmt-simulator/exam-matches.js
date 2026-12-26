import { guardDrag } from '../../src/core/reorder.js';
import { node, button } from './exam-dom.js';
import { matchSides } from '../../src/core/formats.js';
import { examText as t } from './exam-uk.js';

export function matchValues(left, pairs) {
  return left.flatMap(({key}) => pairs.has(key) ? [key + ':' + pairs.get(key)] : []);
}

export function placeMatch(pairs, key, option, reusable) {
  if (!reusable) {
    for (const [from, value] of pairs) if (value === option) pairs.delete(from);
  }
  if (option == null) pairs.delete(key);
  else pairs.set(key, option);
}

export function renderMatches(container, q, selected, change, locked, write) {
  const [left, right] = matchSides(q.options);
  const pairs = new Map(selected.map(pair => pair.split(':')));
  const reusable = new Set(q.answers.map(pair => pair.split(':')[1])).size < left.length;
  const board = node('div', 'exam-pairs');
  const rows = node('div', 'pair-rows');
  const bank = node('div', 'pair-bank');
  const cells = new Map();
  const slots = new Map();
  let picked;
  board.append(rows, bank);
  container.append(board);

  function label(item) {
    const text = node('div');
    write(text, item.text);
    const line = text.querySelector('p') || text;
    line.prepend(item.key + '. ');
    return text;
  }
  function choose(card) {
    picked?.setAttribute('aria-pressed', 'false');
    picked = picked === card ? null : card;
    picked?.setAttribute('aria-pressed', 'true');
  }
  function assign(key, value) {
    choose(null);
    placeMatch(pairs, key, value, reusable);
    draw();
    change(matchValues(left, pairs));
  }
  function makeCard(item, from) {
    const card = node('div', 'pair-card');
    card.append(label(item));
    if (locked) return card;
    Object.assign(card, { tabIndex:0, draggable:false });
    card.dataset.option = item.key;
    card.setAttribute('role','button');
    card.setAttribute('aria-pressed','false');
    card.onclick = event => {
      event.stopPropagation();
      if (picked && picked !== card && from != null) assign(from, picked.dataset.option);
      else choose(card);
    };
    card.onkeydown = event => {
      if (event.key === 'Escape') choose(null);
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        card.click();
      }
    };
    card.ondragstart = () => false;
    card.onpointerdown = start => {
      if (!start.isPrimary || start.button !== 0) return;
      const events = new AbortController();
      const options = {signal:events.signal};
      const id = start.pointerId;
      card.setPointerCapture(id);
      guardDrag(start, events.signal);
      let target, dragging = false;
      function move(e) {
        if (e.pointerId !== id) return;
        const dx = e.clientX - start.clientX, dy = e.clientY - start.clientY;
        if (!dragging && Math.hypot(dx, dy) < 5) return;
        dragging = true;
        card.classList.add('matching-active');
        card.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
        target?.classList.remove('pair-over');
        const row = document.elementFromPoint(e.clientX, e.clientY)?.closest('.pair-row');
        target = row && rows.contains(row) ? row : null;
        target?.classList.add('pair-over');
      }
      function end(commit) {
        events.abort();
        target?.classList.remove('pair-over');
        card.classList.remove('matching-active');
        card.style.transform = '';
        if (!dragging) return;
        // A pointer release may generate a click after a drag.
        const suppress = e => { e.preventDefault(); e.stopImmediatePropagation(); };
        board.addEventListener('click', suppress, true);
        setTimeout(() => board.removeEventListener('click', suppress, true), 0);
        if (commit && target) {
          if (from != null && from !== target.dataset.key) pairs.delete(from);
          assign(target.dataset.key, item.key);
        }
      }
      card.addEventListener('pointermove', move, options);
      card.addEventListener('pointerup', e => { move(e); end(true); }, options);
      card.addEventListener('lostpointercapture', () => end(false), options);
      card.addEventListener('pointercancel', () => end(false), options);
      window.addEventListener('blur', () => end(false), options);
      window.addEventListener('keydown', e => { if (e.key === 'Escape') end(false); }, options);
    };
    return card;
  }
  for (const item of left) {
    const row = node('div', 'pair-row');
    row.dataset.key = item.key;
    const cell = node('div', 'pair-cell');
    const drop = button('', () => { if (picked) assign(item.key, picked.dataset.option); }, 'pair-drop');
    drop.setAttribute('aria-label', t.target + ' ' + item.key);
    drop.disabled = locked;
    cell.append(drop);
    cells.set(item.key, cell);
    row.append(label(item), node('span', '', '➜'), cell);
    rows.append(row);
  }
  for (const item of right) {
    const slot = node('div', 'pair-slot');
    slot.append(makeCard(item));
    bank.append(slot);
    slots.set(item.key, slot);
  }
  function draw() {
    const used = new Set(pairs.values());
    for (const [key, slot] of slots) slot.style.visibility = !reusable && used.has(key) ? 'hidden' : '';
    for (const [key, cell] of cells) {
      const item = right.find(option => option.key === pairs.get(key));
      const drop = cell.firstChild;
      cell.replaceChildren(drop);
      drop.hidden = !!item;
      if (!item) continue;
      cell.append(makeCard(item, key));
      if (locked) continue;
      const remove = button('×', () => assign(key,null), 'pair-remove');
      remove.setAttribute('aria-label', t.remove + ' ' + key);
      cell.append(remove);
    }
  }
  draw();
}
