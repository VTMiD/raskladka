// js/access/access-core.js
// ═══════════════════════════════════════════════════════════════
// ЕДИНЫЙ API ДЛЯ РАБОТЫ С ФАЙЛАМИ (FS Access API + IndexedDB)
// Работает в браузере (Chrome/Edge) — без локального сервера.
// ═══════════════════════════════════════════════════════════════

const IDB_NAME = 'raskladka.access';
const IDB_STORE = 'handles';

let _handles = {};      // { category: FileSystemDirectoryHandle }
let _idbPromise = null; // кэш открытия IndexedDB

// ═══ Открытие IndexedDB ═══
function openIDB() {
  if (_idbPromise) return _idbPromise;
  _idbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return _idbPromise;
}

// ═══ Сохранение handle в IndexedDB ═══
async function saveHandle(category, handle) {
  try {
    const db = await openIDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(handle, category);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    _handles[category] = handle;
  } catch (e) {
    console.warn('[access] saveHandle failed:', e);
  }
}

// ═══ Загрузка handle из IndexedDB ═══
async function loadHandle(category) {
  try {
    const db = await openIDB();
    const handle = await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(category);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    if (handle) _handles[category] = handle;
    return handle;
  } catch (e) {
    console.warn('[access] loadHandle failed:', e);
    return null;
  }
}

// ═══ Проверка разрешения на handle ═══
async function ensurePermission(handle) {
  if (!handle) return false;
  try {
    const opts = { mode: 'readwrite' };
    if (handle.queryPermission) {
      const perm = await handle.queryPermission(opts);
      if (perm === 'granted') return true;
    }
    if (handle.requestPermission) {
      const perm = await handle.requestPermission(opts);
      return perm === 'granted';
    }
  } catch (e) {
    console.warn('[access] ensurePermission failed:', e);
  }
  return false;
}

// ═══ Выбор папки (диалог) ═══
export async function pickDirectory(category) {
  if (!window.showDirectoryPicker) {
    throw new Error('Браузер не поддерживает выбор папки (нужен Chrome/Edge).');
  }
  const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
  await saveHandle(category, handle);
  return handle;
}

// ═══ Получить handle (из памяти / IndexedDB / диалог) ═══
export async function getHandle(category, askIfMissing = true) {
  if (_handles[category]) {
    const ok = await ensurePermission(_handles[category]);
    if (ok) return _handles[category];
  }
  let handle = await loadHandle(category);
  if (handle) {
    const ok = await ensurePermission(handle);
    if (ok) return handle;
  }
  if (askIfMissing) {
    handle = await pickDirectory(category);
    return handle;
  }
  return null;
}

// ═══ Список файлов в папке ═══
export async function listFiles(category, filter) {
  const handle = await getHandle(category, true);
  if (!handle) return [];
  const files = [];
  for await (const [name, entry] of handle.entries()) {
    if (entry.kind === 'file') {
      if (!filter || filter(name)) files.push(name);
    }
  }
  return files;
}

// ═══ Чтение файла ═══
export async function readFile(category, fileName) {
  const handle = await getHandle(category, true);
  if (!handle) return null;
  try {
    const fileHandle = await handle.getFileHandle(fileName);
    const file = await fileHandle.getFile();
    return await file.text();
  } catch (e) {
    console.warn('[access] readFile failed:', e);
    return null;
  }
}

// ═══ Запись файла ═══
export async function writeFile(category, fileName, content) {
  const handle = await getHandle(category, true);
  if (!handle) return false;
  try {
    const fileHandle = await handle.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(content);
    await writable.close();
    return true;
  } catch (e) {
    console.warn('[access] writeFile failed:', e);
    return false;
  }
}

// ═══ Удаление файла ═══
export async function removeFile(category, fileName) {
  const handle = await getHandle(category, true);
  if (!handle) return false;
  try {
    await handle.removeEntry(fileName);
    return true;
  } catch (e) {
    console.warn('[access] removeFile failed:', e);
    return false;
  }
}

// ═══ Проверка доступности FS Access API ═══
export function hasFSAccess() {
  return !!window.showDirectoryPicker;
}

// ═══ Сброс handle (для тестов / переключения) ═══
export function resetHandle(category) {
  delete _handles[category];
}

// ═══ Показать, какая папка выбрана (для UI) ═══
export async function getHandleName(category) {
  const handle = await getHandle(category, false);
  return handle ? handle.name : null;
}