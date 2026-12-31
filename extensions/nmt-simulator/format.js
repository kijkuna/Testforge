import { registerFormat } from '../../src/core/formats.js';

export const special = type => type === 'matches' || type === 'input';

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
}

export function maxPoints(q) {
  return q.points ?? (q.type === 'matches' ? q.answers.length : q.type === 'input' ? 2 : 1);
}

function score(type, correct, selected) {
  if (type === 'input') {
    const value = decimal(correct[0]);
    return Number(selected.length === 1 && (value === null ? selected[0] === correct[0] : decimal(selected[0]) === value));
  }
  const hits = correct.filter(pair => selected.includes(pair) &&
    selected.filter(v => v.split(':')[0] === pair.split(':')[0]).length === 1);
  return hits.length / correct.length;
}

registerFormat({
  name: 'NMT format', types: ['matches', 'input'], create: structuredQuestion, score, maxPoints,
});
