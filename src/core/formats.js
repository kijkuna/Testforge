export const DEFAULT = 'Default format';
const formats = new Map();
const types = new Map();
const key = name => String(name).trim().toLowerCase().replace(/ format$/, '');

export function registerFormat(adapter) {
  if (key(adapter.name) === 'default' || formats.has(key(adapter.name)) ||
      adapter.types.some(type => types.has(type) || ['single_choice','multiple_choice'].includes(type)))
    throw new Error('Duplicate test format or question type.');
  formats.set(key(adapter.name), adapter);
  for (const type of adapter.types) types.set(type, adapter);
}

export function resolveFormat(name) {
  if (!name || key(name) === 'default') return DEFAULT;
  const adapter = formats.get(key(name));
  if (!adapter) throw new Error('Unknown test format: ' + name);
  return adapter.name;
}

export const special = type => types.has(type);
export const adapterFor = type => types.get(type);
export const maxPoints = q => formats.get(key(q.format))?.maxPoints?.(q) ?? q.points ?? 1;

export function formatOf(rows) {
  for (const row of rows) {
    if (row.format && row.format !== DEFAULT) return row.format;
    if (special(row.type)) return adapterFor(row.type).name;
  }
  return DEFAULT;
}

export function parsePoints(value) {
  const text = String(value ?? '').trim();
  if (!text) return undefined;
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text)) || Number(text) < 1)
    throw new Error('Use a positive integer in points.');
  return Number(text);
}
