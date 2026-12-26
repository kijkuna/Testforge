import { guardDrag } from './reorder.js';
export const DEFAULT = 'Default format';
export const NMT = 'NMT format';
export const special = type => type === 'matches' || type === 'input';

export function formatOf(rows) {
  return rows.some(row => special(row.type) || row.format === NMT || row.subject || row.points) ? NMT : DEFAULT;
}

export function parsePoints(value) {
  const text = String(value ?? '').trim();
  if (!text) return undefined;
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text)) || Number(text) < 1)
    throw new Error('Use a positive integer in points.');
  return Number(text);
}

// Decimal strings stay exact, including values beyond Number's precision.
export function decimal(value) {
  const text = String(value).trim().replace('−', '-').replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
  let [whole, fraction = ''] = text.replace(/^[+-]/, '').split('.');
  whole = whole.replace(/^0+/, '') || '0';
  fraction = fraction.replace(/0+$/, '');
  return (text.startsWith('-') && (whole !== '0' || fraction) ? '-' : '') + whole + (fraction ? '.' + fraction : '');
}

export function matchSides(options) {
  const parts = options.join('|').split(/\s*\/\s*(?=[\p{L}\d]+\s*:)/u);
  if (parts.length !== 2) throw new Error('Separate the two matching lists with / before the first right-hand key.');
  return parts.map(part => {
    const keys = new Set();
    return part.split('|').map(entry => {
      const match = entry.trim().match(/^([\p{L}\d]+)\s*:\s*(.+)$/us);
      if (!match || keys.has(match[1]) || !match[2].trim()) throw new Error('Use unique key:label entries on each side.');
      keys.add(match[1]);
      return { key: match[1], text: match[2].trim() };
    });
  });
}

export function structuredQuestion(type, question, options, answers) {
  answers = answers.map(value => String(value).trim());
  if (type === 'input') {
    if (answers.length !== 1 || !answers[0]) throw new Error('Provide one input answer. Quote decimal commas in CSV.');
    return { type, question, options: [], answers };
  }
  const [left, right] = matchSides(options);
  const pairs = new Map(answers.map(value => {
    const parts = value.split(':').map(item => item.trim());
    if (parts.length !== 2) throw new Error('Use matching pairs such as 1:A.');
    return parts;
  }));
  if (answers.length !== left.length || left.some(a => !right.some(b => pairs.get(a.key) === b.key))) {
    throw new Error('Provide exactly one valid match for each left-hand key.');
  }
  return { type, question, options, answers: left.map(a => a.key + ':' + pairs.get(a.key)) };
}

export function renderFields(container, question, selected, change, locked, write, label) {
  if (question.type === 'input') {
    const field = document.createElement('input');
    field.className = 'typed-response';
    field.setAttribute('aria-label', label);
    field.placeholder = label;
    field.value = selected[0] || '';
    field.disabled = locked;
    field.oninput = () => change(field.value.trim() ? [field.value] : []);
    container.append(field);
    return;
  }
  const [left, right] = matchSides(question.options);
  const grid = document.createElement('div');
  grid.className = 'match-fields';
  const fields = left.map(item => {
    const row = document.createElement('label');
    const caption = document.createElement('span');
    write(caption, item.text);
    const number = document.createElement('b');
    number.textContent = item.key + '.';
    const select = document.createElement('select');
    select.disabled = locked;
    select.add(new Option('—', ''));
    right.forEach(b => select.add(new Option(b.key, b.key)));
    select.value = selected.find(v => v.startsWith(item.key + ':'))?.split(':')[1] || '';
    select.onchange = () => change(fields.flatMap((field,i) => field.value ? [left[i].key + ':' + field.value] : []));
    row.append(number, caption, select);
    grid.append(row);
    return select;
  });
  const choices = document.createElement('div');
  for (const item of right) {
    const caption = document.createElement('div');
    write(caption, item.text);
    const number = document.createElement('b');
    number.textContent = item.key + '.';
    caption.prepend(number);
    if (!locked) {
      caption.classList.add('match-choice');
      caption.addEventListener('pointerdown', start => {
        if (start.button !== 0 || !start.isPrimary) return;
        caption.setPointerCapture(start.pointerId);
        const events = new AbortController();
        const options = { signal: events.signal };
        guardDrag(start, events.signal);
        let target;
        function move(event) {
          if (event.pointerId !== start.pointerId) return;
          caption.classList.add('matching-active');
          caption.style.transform = 'translate(' + (event.clientX - start.clientX) + 'px,' + (event.clientY - start.clientY) + 'px)';
          target?.classList.remove('match-target');
          target = [...grid.children].find(row => {
            const box = row.getBoundingClientRect();
            return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
          });
          target?.classList.add('match-target');
        }
        function end(commit) {
          events.abort();
          caption.classList.remove('matching-active');
          caption.style.transform = '';
          target?.classList.remove('match-target');
          if (commit && target) {
            const field = target.querySelector('select');
            field.value = item.key;
            field.onchange();
          }
        }
        caption.addEventListener('pointermove', move, options);
        caption.addEventListener('pointerup', () => end(true), options);
        window.addEventListener('blur', () => end(false), options);
        caption.addEventListener('pointercancel', () => end(false), options);
        caption.addEventListener('lostpointercapture', () => end(false), options);
        window.addEventListener('keydown', e => { if (e.key === 'Escape') end(false); }, options);
      });
    }
    choices.append(caption);
  }
  const group = document.createElement('div');
  group.className = 'matching';
  group.append(grid, choices);
  container.append(group);
}

export function maxPoints(q) {
  return q.points ?? (q.type === 'matches' ? q.answers.length : q.type === 'input' ? 2 : 1);
}
