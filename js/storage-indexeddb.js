// js/storage-indexeddb.js

const DB_NAME = 'RaskladkaDB';
const STORE_NAME = 'projects';
const DB_VERSION = 2;

let dbPromise = null;

function initDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'name' });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    };
    
    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = (e) => reject(e.target.error);
  });
  return dbPromise;
}

export async function saveProjectToDB(name, content) {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    
    const record = {
      name: name,
      content: content,
      mtime: Date.now()
    };
    
    const request = store.put(record);
    request.onsuccess = () => resolve(true);
    request.onerror = (e) => reject(e.target.error);
  });
}

export async function listProjectsFromDB() {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();
    
    request.onsuccess = () => {
      const files = request.result
        .map(r => ({ name: r.name, mtime: r.mtime }))
        .sort((a, b) => b.mtime - a.mtime); // Сначала новые
      resolve(files);
    };
    request.onerror = (e) => reject(e.target.error);
  });
}

export async function getProjectFromDB(name) {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(name);
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = (e) => reject(e.target.error);
  });
}

export async function deleteProjectFromDB(name) {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.delete(name);
    
    request.onsuccess = () => resolve(true);
    request.onerror = (e) => reject(e.target.error);
  });
}
// ─── Хранение дескриптора папки (для File System Access API) ───

const DIR_STORE_NAME = 'settings';

// Нужно обновить initDB, чтобы создать хранилище settings
function initDBWithSettings() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION + 1); // Увеличиваем версию для миграции
    
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'name' });
      }
      if (!db.objectStoreNames.contains(DIR_STORE_NAME)) {
        db.createObjectStore(DIR_STORE_NAME, { keyPath: 'key' });
      }
    };
    
    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = (e) => reject(e.target.error);
  });
  return dbPromise;
}

export async function saveDirHandle(handle) {
  const db = await initDBWithSettings();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DIR_STORE_NAME, 'readwrite');
    const store = tx.objectStore(DIR_STORE_NAME);
    const request = store.put({ key: 'lastDir', handle: handle });
    request.onsuccess = () => resolve(true);
    request.onerror = (e) => reject(e.target.error);
  });
}

export async function getDirHandle() {
  const db = await initDBWithSettings();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DIR_STORE_NAME, 'readonly');
    const store = tx.objectStore(DIR_STORE_NAME);
    const request = store.get('lastDir');
    request.onsuccess = () => resolve(request.result ? request.result.handle : null);
    request.onerror = (e) => reject(e.target.error);
  });
}