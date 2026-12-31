import { readZip, decodeZipText, writeZip } from './zip.js?v=packages1';
import { parseQuestionCsv } from './questions.js';
import { serializeQuestionsToCsv } from './csv-editor.js';
import { DEFAULT, resolveFormat, special } from './formats.js';

export async function unpackTest(file, reserve) {
  return packageRecords(await readZip(file), file.name, reserve);
}

export function packageRecords(files, filename, reserve) {
  const manifest = JSON.parse(decodeZipText(files, 'manifest.json'));
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) throw new Error('Invalid manifest.json.');
  const subject = String(manifest.subject ?? '').trim();
  if (subject.length > 100) throw new Error('Invalid subject.');
  const base = filename.replace(/\.test\.zip$/i, '').slice(0, 60);
  const records = [];
  const packageId = crypto.randomUUID?.() ?? Date.now() + '-' + Math.random();
  const paths = new Map();
  function add(name, content, mimeType, archivePath) {
    const key = reserve(name);
    const blob = new Blob([content], { type: mimeType });
    records.push({ packageId, archivePath, key, name: key, blob, size: blob.size, mimeType, createdAt: Date.now() });
    return key;
  }

  const source = decodeZipText(files, 'test.csv').replace(/(!\[[^\]]*\]\()([^)]+)\)/g, (full, prefix, path) => {
    if (/^storage:\/\//i.test(path)) return full;
    path = decodeURIComponent(path.trim()).replace(/^\.\//, '');
    if (!files.has(path) && files.has('images/' + path)) path = 'images/' + path;
    if (!paths.has(path)) {
      const ext = path.match(/\.(png|jpe?g|gif|webp)$/i)?.[1].toLowerCase();
      const data = files.get(path);
      if (!ext || !data?.length || /(^|\/)\.\.?\/|^\/|[:\\]/.test(path)) throw new Error('Check image path: ' + path);
      const name = base + '-' + path.split('/').pop().slice(-80);
      const key = add(name, data, 'image/' + (ext === 'jpg' ? 'jpeg' : ext), path);
      paths.set(path, 'storage://' + encodeURIComponent(key).replace(/\(/g, '%28').replace(/\)/g, '%29'));
    }
    return prefix + paths.get(path) + ')';
  });
  const parsed = parseQuestionCsv(source);
  if (parsed.skippedRows.length) throw new Error(parsed.skippedRows[0].message);
  const format = manifest.format ? resolveFormat(manifest.format) : parsed.format;
  if (parsed.questions.some(q => special(q.type)) && format !== parsed.format)
    throw new Error('Cannot convert ' + parsed.format + ' fields to ' + format + '.');
  for (const q of parsed.questions) {
    if (format === DEFAULT) {
      delete q.format;
      delete q.subject;
      delete q.points;
    } else Object.assign(q, { format, subject: subject || parsed.subject });
  }
  manifest.format = format;
  if (subject || parsed.subject) manifest.subject = subject || parsed.subject;
  for (const [path, data] of files) {
    if (paths.has(path) || !/\.(png|jpe?g|gif|webp)$/i.test(path)) continue;
    const ext = path.split('.').pop().toLowerCase();
    add(base + '-' + path.split('/').pop().slice(-80), data, 'image/' + (ext === 'jpg' ? 'jpeg' : ext), path);
  }
  add(base + '.csv', serializeQuestionsToCsv(parsed.questions), 'text/csv', 'test.csv');
  records.at(-1).packageName = filename;
  records.at(-1).manifest = manifest;
  if (records.at(-1).size > 10 * 1024 * 1024) throw new Error('Reduce test.csv to 10 MB.');
  records.at(-1).format = format;
  return records;
}

// Folder membership is explicit. Never hide unrelated files based on a name prefix.
export function packageFolders(files) {
  const folders = new Map();
  for (const csv of files) {
    if (csv.packageId && csv.packageName && csv.archivePath === 'test.csv') {
      folders.set(csv.packageId, { folder:true, format:csv.format, parentId:csv.parentId, packageId:csv.packageId, name:csv.packageName,
        createdAt:csv.createdAt, size:0, members:[], csv });
    }
  }
  const root = [];
  for (const file of files) {
    const folder = folders.get(file.packageId);
    if (!folder) root.push(file);
    else {
      folder.members.push(file);
      folder.size += file.blob.size;
    }
  }
  return { root:root.concat([...folders.values()]), folders };
}

export async function exportPackage({ csv, members }) {
  const encode = text => new TextEncoder().encode(text);
  const paths = new Map();
  const entries = new Map();
  for (const file of members) {
    if (file === csv) continue;
    const path = file.archivePath;
    if (!/\.(png|jpe?g|gif|webp)$/i.test(path) || entries.has(path)) throw new Error('Invalid image.');
    paths.set(file.name, path.split('/').map(part => encodeURIComponent(part)
      .replace(/\(/g, '%28').replace(/\)/g, '%29')).join('/'));
    entries.set(path, new Uint8Array(await file.blob.arrayBuffer()));
  }
  const source = (await csv.blob.text()).replace(/(!\[[^\]]*\]\()storage:\/\/([^)]+)\)/g,
    (full, prefix, name) => {
      const path = paths.get(decodeURIComponent(name));
      return path ? prefix + path + ')' : full;
    });
  const { subject, format } = parseQuestionCsv(source);
  entries.set('manifest.json', encode(JSON.stringify({...csv.manifest, format, subject:subject || csv.manifest.subject})));
  entries.set('test.csv', encode(source));
  return writeZip(entries);
}
