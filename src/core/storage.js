const DATABASE_NAME = 'testforge-store';
const DATABASE_VERSION = 2;
const STORE_NAMES = ['extensions', 'extensionStorage', 'assets', 'files'];

let databasePromise = null;
let memoryFallback = false;
const memoryStores = new Map(STORE_NAMES.map((name) => [name, new Map()]));

function cloneValue(value) {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return value;
}

function keyFor(storeName, value) {
  if (storeName === 'extensions') return value?.id;
  return value?.key;
}

async function openDatabase() {
  if (memoryFallback) return null;
  if (!('indexedDB' in globalThis)) {
    memoryFallback = true;
    console.warn('[Testforge] IndexedDB is unavailable. Extension and asset data will only persist until this tab is closed.');
    return null;
  }

  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      let request;
      try {
        request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
      } catch (error) {
        reject(error);
        return;
      }

      request.onupgradeneeded = () => {
        const database = request.result;
        for (const storeName of STORE_NAMES) {
          if (!database.objectStoreNames.contains(storeName)) {
            database.createObjectStore(storeName, { keyPath: storeName === 'extensions' ? 'id' : 'key' });
          }
        }
      };
      request.onsuccess = () => {
        const database = request.result;
        database.onversionchange = () => {
          database.close();
          databasePromise = null;
        };
        resolve(database);
      };
      request.onerror = () => reject(request.error || new Error('Could not open the local database.'));
      request.onblocked = () => reject(new Error('The local database is blocked by another open tab.'));
    }).catch((error) => {
      databasePromise = null;
      memoryFallback = true;
      console.warn('[Testforge] IndexedDB could not be opened. Extension and asset data will only persist until this tab is closed.', error);
      return null;
    });
  }
  return databasePromise;
}

function memoryStore(storeName) {
  const store = memoryStores.get(storeName);
  if (!store) throw new Error(`Unknown local store: ${storeName}`);
  return store;
}

// Some browsers allow IndexedDB writes but reject Blob values.
function unpack(record) {
  if (record?.fileBytes instanceof ArrayBuffer) {
    record.blob = new Blob([record.fileBytes], { type: record.mimeType });
    delete record.fileBytes;
  }
  return record;
}

export async function storeGet(storeName, key) {
  const database = await openDatabase();
  if (!database) return cloneValue(memoryStore(storeName).get(key) ?? null);
  return new Promise((resolve, reject) => {
    let request;
    try {
      request = database.transaction(storeName, 'readonly').objectStore(storeName).get(key);
    } catch (error) {
      reject(error);
      return;
    }
    request.onsuccess = () => resolve(request.result == null ? null : unpack(request.result));
    request.onerror = () => reject(request.error || new Error('Could not read local data.'));
  });
}

export async function storeGetAll(storeName) {
  const database = await openDatabase();
  if (!database) return [...memoryStore(storeName).values()].map(cloneValue);
  return new Promise((resolve, reject) => {
    let request;
    try {
      request = database.transaction(storeName, 'readonly').objectStore(storeName).getAll();
    } catch (error) {
      reject(error);
      return;
    }
    request.onsuccess = () => resolve((request.result || []).map(unpack));
    request.onerror = () => reject(request.error || new Error('Could not read local data.'));
  });
}

export async function storePut(storeName, value) {
  const database = await openDatabase();
  if (!database) {
    const key = keyFor(storeName, value);
    if (key == null) throw new Error(`A key is required for the ${storeName} store.`);
    memoryStore(storeName).set(key, cloneValue(value));
    return true;
  }
  try {
    return await putRecord(database, storeName, value);
  } catch (error) {
    if (storeName !== 'files' || !(value.blob instanceof Blob) ||
        ['QuotaExceededError', 'SecurityError'].includes(error.name)) throw error;
    const { blob, ...metadata } = value;
    return putRecord(database, storeName, { ...metadata, fileBytes: await blob.arrayBuffer() });
  }
}

function putRecord(database, storeName, value) {
  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = database.transaction(storeName, 'readwrite');
      transaction.objectStore(storeName).put(value);
    } catch (error) {
      reject(error);
      return;
    }
    transaction.oncomplete = () => resolve(true);
    transaction.onerror = (event) => reject(event.target.error || transaction.error || new Error('Could not save local data.'));
    transaction.onabort = () => reject(transaction.error || new Error('The local database transaction was aborted.'));
  });
}

// Commit a package as one unit, including on browsers that reject Blob values.
export async function addStorageFiles(records) {
  const db = await openDatabase();
  if (!db) {
    const files = memoryStore('files');
    if (records.some(record => files.has(record.key))) throw new Error('File name conflict.');
    for (const record of records) files.set(record.key, cloneValue(record));
    return;
  }
  const packed = await Promise.all(records.map(async ({blob, ...meta}) => ({...meta, fileBytes: await blob.arrayBuffer()})));
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readwrite');
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error('Could not import package.'));
    try {
      for (const record of packed) tx.objectStore('files').add(record);
    } catch (error) {
      tx.abort();
      reject(error);
    }
  });
}

export async function storeDelete(storeName, key) {
  const database = await openDatabase();
  if (!database) return memoryStore(storeName).delete(key);
  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = database.transaction(storeName, 'readwrite');
      transaction.objectStore(storeName).delete(key);
    } catch (error) {
      reject(error);
      return;
    }
    transaction.oncomplete = () => resolve(true);
    transaction.onerror = () => reject(transaction.error || new Error('Could not remove local data.'));
  });
}

export async function storeClear(storeName) {
  const database = await openDatabase();
  if (!database) return memoryStore(storeName).clear();
  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = database.transaction(storeName, 'readwrite');
      transaction.objectStore(storeName).clear();
    } catch (error) {
      reject(error);
      return;
    }
    transaction.oncomplete = () => resolve(true);
    transaction.onerror = () => reject(transaction.error || new Error('Could not clear local data.'));
  });
}

export function storageIsPersistent() {
  return !memoryFallback;
}

export async function deleteStorageFiles(keys) {
  const db = await openDatabase();
  if (!db) {
    for (const key of keys) memoryStore('files').delete(key);
    return;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', 'readwrite');
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error('Could not remove package.'));
    const files = tx.objectStore('files');
    for (const key of keys) files.delete(key);
  });
}
