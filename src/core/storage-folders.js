// Storage keys remain stable across moves and renames, including storage:// references.
export const displayName = file => file.displayName || file.name;

export function folderPath(folder, directories, excludedKey) {
  const names = [];
  const visited = new Set([excludedKey]);
  while (folder) {
    if (visited.has(folder.key)) return null;
    visited.add(folder.key);
    names.unshift(displayName(folder));
    folder = directories.get(folder.parentId);
  }
  return names.join(' / ');
}

export function fixedSuffix(file) {
  if (!file || file.isDirectory) return '';
  return file.folder ? file.name.slice(-9) : file.name.match(/\.[^.]+$/)?.[0] || '';
}
