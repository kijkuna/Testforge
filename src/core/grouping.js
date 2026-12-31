/** Generic stable grouping helpers shared by file and test collections. */
export function groupItems(items, classify, definitions) {
  const groups = new Map(definitions.map((definition) => [definition.key, { ...definition, items: [] }]));
  for (const item of items || []) {
    const key = classify(item);
    const group = groups.get(key);
    if (group) group.items.push(item);
  }
  return [...groups.values()].filter((group) => group.items.length > 0);
}

export function classifyStoredFile(file) {
  if (file?.isDirectory) return 'folders';
  if (file?.folder) return 'packages';
  const name = String(file?.name || '').toLowerCase();
  const mime = String(file?.mimeType || file?.blob?.type || '').toLowerCase().split(';', 1)[0].trim();
  if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i.test(name)) return 'images';
  if (mime === 'text/csv' || /\.csv$/i.test(name)) return 'csv';
  if (mime.startsWith('text/') || ['application/json', 'application/ld+json', 'application/xml', 'application/xhtml+xml'].includes(mime) || /\.(txt|md|markdown|json|xml|html|htm|css|js|mjs|log)$/i.test(name)) return 'text';
  return 'other';
}


/** Return a user-facing file format label; MIME strings stay internal. */
export function storedFileTypeLabel(file) {
  const name = String(file?.name || '');
  const extension = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  const mime = String(file?.mimeType || file?.blob?.type || '').toLowerCase().split(';', 1)[0].trim();

  if (extension === 'csv' || mime === 'text/csv') return 'Text CSV';
  if (extension === 'txt' || mime === 'text/plain') return 'Text TXT';
  if (['html', 'htm'].includes(extension) || ['text/html', 'application/xhtml+xml'].includes(mime)) return 'HTML';
  if (extension === 'json' || ['application/json', 'application/ld+json', 'text/json'].includes(mime)) return 'JSON';
  if (['jpg', 'jpeg', 'jpe'].includes(extension) || ['image/jpeg', 'image/jpg'].includes(mime)) return 'Image JPEG';
  if (extension === 'png' || mime === 'image/png') return 'Image PNG';
  if (mime.startsWith('image/')) {
    const subtype = mime.slice('image/'.length).replace(/^x-/, '').replace(/\+xml$/, '').toUpperCase();
    return `Image ${subtype || 'FILE'}`;
  }
  if (mime === 'application/pdf' || extension === 'pdf') return 'PDF';
  if (extension) return extension.toUpperCase().slice(0, 8);
  if (mime.startsWith('text/')) {
    const subtype = mime.slice('text/'.length).replace(/^x-/, '').toUpperCase();
    return `Text ${subtype || 'FILE'}`;
  }
  if (mime.startsWith('application/')) {
    const subtype = mime.slice('application/'.length).replace(/^x-/, '').split(/[.+-]/)[0].toUpperCase();
    return subtype || 'File';
  }
  return 'File';
}
