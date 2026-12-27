import { readZip, decodeZipText } from './zip.js?v=packages1';
import { storeDelete, storeGetAll, storePut } from './storage.js?v=packages1';

export const APP_VERSION = '0.8.1';
export const EXTENSION_ARCHIVE_SUFFIX = '.testex.zip';
export const EXTENSION_PERMISSIONS = Object.freeze([
  'commands',
  'events',
  'storage',
  'tests.read',
  'tests.write',
  'assets.write',
  'clipboard.write',
  'files.download',
  'files.storage',
  'i18n',
  'ui.questions',
  'ui.results',
  'ui.renderers',
  'ui.home',
  'ui.tabs',
  'ui.menu',
  'ui.theme',
  'ui.notify',
]);

function parseVersion(version) {
  const match = String(version || '').match(/^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/);
  return match ? match.slice(1).map(Number) : null;
}

function compareVersions(left, right) {
  const a = parseVersion(left);
  const b = parseVersion(right);
  if (!a || !b) return null;
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] > b[index] ? 1 : -1;
  }
  return 0;
}

export function checkVersionRange(version, range = '*') {
  const expression = String(range).trim();
  if (!expression || expression === '*') return true;
  const clauses = expression.split(/\s+/);
  return clauses.every((clause) => {
    const match = clause.match(/^(>=|<=|>|<|=|\^|~)?(\d+\.\d+\.\d+)$/);
    if (!match) return false;
    const [, operator = '=', target] = match;
    const comparison = compareVersions(version, target);
    if (comparison === null) return false;
    if (operator === '>=') return comparison >= 0;
    if (operator === '<=') return comparison <= 0;
    if (operator === '>') return comparison > 0;
    if (operator === '<') return comparison < 0;
    if (operator === '^') {
      const current = parseVersion(version);
      const wanted = parseVersion(target);
      if (wanted[0] > 0) return current[0] === wanted[0] && comparison >= 0;
      if (wanted[1] > 0) return current[0] === 0 && current[1] === wanted[1] && comparison >= 0;
      return current[0] === 0 && current[1] === 0 && current[2] === wanted[2] && comparison >= 0;
    }
    if (operator === '~') {
      const current = parseVersion(version);
      const wanted = parseVersion(target);
      return current[0] === wanted[0] && current[1] === wanted[1] && comparison >= 0;
    }
    return comparison === 0;
  });
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function validateManifestBase(manifest) {
  if (!isPlainObject(manifest)) throw new Error('manifest.json must contain a JSON object.');
  const required = ['id', 'name', 'description', 'version', 'type', 'author', 'engines'];
  for (const field of required) {
    if (manifest[field] === undefined || manifest[field] === null || manifest[field] === '') {
      throw new Error(`manifest.json is missing \"${field}\".`);
    }
  }
  for (const field of ['id', 'name', 'description', 'version', 'type', 'author']) {
    if (typeof manifest[field] !== 'string' || !manifest[field].trim()) {
      throw new Error(`manifest.json field \"${field}\" must be a non-empty string.`);
    }
  }
  if (!/^[a-z0-9][a-z0-9.-]{2,95}$/.test(manifest.id)) {
    throw new Error('The extension id must use lowercase letters, numbers, dots, and hyphens.');
  }
  if (manifest.name.length > 100 || manifest.description.length > 500 || manifest.author.length > 100) {
    throw new Error('The extension name, description or author field is too long.');
  }
  if (!parseVersion(manifest.version)) throw new Error('The extension version must use major.minor.patch notation.');
  if (!['feature', 'localization'].includes(manifest.type)) {
    throw new Error(`Unsupported extension type \"${manifest.type}\".`);
  }
  if (!isPlainObject(manifest.engines) || typeof manifest.engines.testforge !== 'string'
    || !manifest.engines.testforge.trim() || manifest.engines.testforge.length > 120) {
    throw new Error('manifest.json must define a valid engines.testforge version range.');
  }
  if (manifest.permissions !== undefined && (!Array.isArray(manifest.permissions)
    || manifest.permissions.some((permission) => !EXTENSION_PERMISSIONS.includes(permission))
    || new Set(manifest.permissions).size !== manifest.permissions.length)) {
    throw new Error('The manifest contains an unsupported or duplicate permission.');
  }
  if (manifest.dependencies !== undefined && (!Array.isArray(manifest.dependencies)
    || manifest.dependencies.some((dependency) => typeof dependency !== 'string' || !/^[a-z0-9][a-z0-9.-]{2,95}$/.test(dependency))
    || new Set(manifest.dependencies).size !== manifest.dependencies.length)) {
    throw new Error('dependencies must be an array of unique extension ids.');
  }
}

function validateLocalizationCatalog(value) {
  if (!isPlainObject(value)) throw new Error('The localization catalog must be a JSON object.');
  const visit = (node, path = '') => {
    for (const [key, child] of Object.entries(node)) {
      const current = path ? `${path}.${key}` : key;
      if (typeof child === 'string') continue;
      if (isPlainObject(child)) {
        const pluralKeys = ['zero', 'one', 'two', 'few', 'many', 'other'];
        const keys = Object.keys(child);
        if (keys.some((plural) => pluralKeys.includes(plural))) {
          if (!keys.includes('other') || !keys.every((plural) => pluralKeys.includes(plural))
            || !Object.values(child).every((entry) => typeof entry === 'string')) {
            throw new Error(`Plural messages at "${current}" must contain only plural categories, string values and an \"other\" fallback.`);
          }
          continue;
        }
        visit(child, current);
        continue;
      }
      throw new Error(`Unsupported translation value at "${current}".`);
    }
  };
  visit(value);
}

export class ExtensionManager {
  constructor() {
    this.typeHandlers = new Map();
    this.items = new Map();
  }

  registerType(type, handler) {
    if (!type || !handler || typeof handler.validate !== 'function') {
      throw new TypeError('Extension type handlers must define a validate function.');
    }
    this.typeHandlers.set(type, handler);
  }

  async loadInstalled() {
    const records = await storeGetAll('extensions');
    this.items.clear();
    records.forEach((record) => this.items.set(record.id, record));
    return [...this.items.values()];
  }

  list() {
    return [...this.items.values()].sort((a, b) => a.manifest.name.localeCompare(b.manifest.name));
  }

  get(id) {
    return this.items.get(id) || null;
  }

  async install(file) {
    if (!file.name.toLowerCase().endsWith(EXTENSION_ARCHIVE_SUFFIX)) {
      throw new Error(`The file name must end with ${EXTENSION_ARCHIVE_SUFFIX}.`);
    }
    if (file.size > 20 * 1024 * 1024) throw new Error('The compressed extension archive is larger than 20 MB.');
    const files = await readZip(file);
    const manifestBytes = files.get('manifest.json');
    if (manifestBytes && manifestBytes.byteLength > 256 * 1024) throw new Error('manifest.json is larger than 256 KB.');
    const manifestText = decodeZipText(files, 'manifest.json');
    let manifest;
    try {
      manifest = JSON.parse(manifestText);
    } catch {
      throw new Error('manifest.json is not valid JSON.');
    }
    validateManifestBase(manifest);
    const previous = this.items.get(manifest.id);
    if (previous && previous.manifest.type !== manifest.type) {
      throw new Error('An update cannot change extension type; remove the installed extension first.');
    }
    const handler = this.typeHandlers.get(manifest.type);
    if (!handler) throw new Error(`No handler is registered for extension type "${manifest.type}".`);
    const compatible = checkVersionRange(APP_VERSION, manifest.engines.testforge);
    if (!compatible) throw new Error(`This extension requires Testforge ${manifest.engines.testforge}; the current version is ${APP_VERSION}.`);
    for (const dependency of manifest.dependencies || []) {
      const dependencyRecord = this.items.get(dependency);
      if (!dependencyRecord) throw new Error(`Missing dependency: ${dependency}.`);
      if (!dependencyRecord.enabled) throw new Error(`Dependency is disabled: ${dependency}.`);
    }
    const graph = new Map([...this.items.values()].map((record) => [record.id, record.manifest.dependencies || []]));
    graph.set(manifest.id, manifest.dependencies || []);
    const visiting = new Set();
    const visited = new Set();
    const hasCycle = (id) => {
      if (visiting.has(id)) return true;
      if (visited.has(id)) return false;
      visiting.add(id);
      for (const dependency of graph.get(id) || []) {
        if (graph.has(dependency) && hasCycle(dependency)) return true;
      }
      visiting.delete(id);
      visited.add(id);
      return false;
    };
    if ([...graph.keys()].some((id) => hasCycle(id))) throw new Error('The extension dependencies contain a cycle.');
    handler.validate(manifest, files);

    const record = {
      id: manifest.id,
      manifest,
      files: [...files.entries()].map(([path, content]) => ({ path, content })),
      enabled: true,
      installedAt: Date.now(),
    };
    await storePut('extensions', record);
    this.items.set(record.id, record);
    return record;
  }

  async setEnabled(id, enabled) {
    const record = this.get(id);
    if (!record) throw new Error('The extension is not installed.');
    const handler = this.typeHandlers.get(record.manifest.type);
    if (enabled) {
      if (!checkVersionRange(APP_VERSION, record.manifest.engines.testforge)) {
        throw new Error(`This extension is not compatible with Testforge ${APP_VERSION}.`);
      }
      for (const dependency of record.manifest.dependencies || []) {
        const dependencyRecord = this.get(dependency);
        if (!dependencyRecord || !dependencyRecord.enabled) throw new Error(`Enable dependency "${dependency}" first.`);
      }
      await handler?.enable?.(record);
    } else {
      const dependents = this.list().filter((candidate) => candidate.id !== id
        && candidate.enabled && (candidate.manifest.dependencies || []).includes(id));
      if (dependents.length) {
        throw new Error(`Disable dependent extension(s) first: ${dependents.map((item) => item.manifest.name).join(', ')}.`);
      }
      await handler?.disable?.(record);
    }
    record.enabled = Boolean(enabled);
    await storePut('extensions', record);
    return record;
  }

  async remove(id) {
    const record = this.get(id);
    if (!record) return false;
    for (const candidate of this.list()) {
      if (candidate.id !== id && (candidate.manifest.dependencies || []).includes(id)) {
        throw new Error(`Cannot remove this extension while "${candidate.manifest.name}" depends on it.`);
      }
    }
    const handler = this.typeHandlers.get(record.manifest.type);
    await handler?.disable?.(record);
    await storeDelete('extensions', id);
    this.items.delete(id);
    return true;
  }

  getFile(record, path) {
    return record.files.find((file) => file.path === path)?.content || null;
  }
}

export function registerDefaultTypes(manager, handlers) {
  manager.registerType('feature', {
    validate(manifest, files) {
      if (typeof manifest.entry !== 'string' || !files.has(manifest.entry)) {
        throw new Error('A feature extension must declare an entry file that exists in the archive.');
      }
      if (!/\.m?js$/i.test(manifest.entry)) throw new Error('The feature entry must be a JavaScript file.');
      if (files.get(manifest.entry).byteLength > 5 * 1024 * 1024) throw new Error('The feature entry file cannot exceed 5 MB.');
      const permissions = manifest.permissions || [];
      if (permissions.includes('ui.home') && !permissions.includes('ui.tabs')) {
        // Home panels do not require tab access; permission sets remain independent.
      }
      return true;
    },
    enable: handlers.featureEnable,
    disable: handlers.featureDisable,
  });

  manager.registerType('localization', {
    validate(manifest, files) {
      if (typeof manifest.locale !== 'string' || !/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(manifest.locale)) {
        throw new Error('A localization extension must declare a locale such as "uk" or "en-GB".');
      }
      const path = `locales/${manifest.locale}.json`;
      const catalogBytes = files.get(path);
      if (!catalogBytes) throw new Error(`Required file \"${path}\" is missing.`);
      if (catalogBytes.byteLength > 1024 * 1024) throw new Error('The localization catalog cannot exceed 1 MB.');
      const raw = decodeZipText(files, path);
      let catalog;
      try {
        catalog = JSON.parse(raw);
      } catch {
        throw new Error(`${path} is not valid JSON.`);
      }
      validateLocalizationCatalog(catalog);
      return true;
    },
    enable: handlers.localizationEnable,
    disable: handlers.localizationDisable,
  });
}
