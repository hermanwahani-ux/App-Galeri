import { LearningApp } from '../types';

const DB_NAME = 'edu_apps_db';
const STORE_NAME = 'apps_store';
const DB_VERSION = 1;

/**
 * Robust Client-Side IndexedDB utility for offline storage.
 * This stores full standalone HTML files, allowing 100% offline access.
 */
export function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = (event) => {
      reject(new Error(`Failed to open IndexedDB: ${(event.target as IDBOpenDBRequest).error?.message}`));
    };

    request.onsuccess = (event) => {
      resolve((event.target as IDBOpenDBRequest).result);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
  });
}

export async function dbGetAllApps(): Promise<LearningApp[]> {
  let indexedDbApps: LearningApp[] = [];
  let useIndexedDb = false;

  try {
    const db = await openDatabase();
    indexedDbApps = await new Promise<LearningApp[]>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        resolve(request.result as LearningApp[]);
      };

      request.onerror = () => {
        reject(request.error);
      };
    });
    useIndexedDb = true;
  } catch (error) {
    console.warn('Failed to fetch from IndexedDB, falling back to localStorage', error);
  }

  // Fetch from localStorage
  const localStr = localStorage.getItem(STORE_NAME);
  let localStorageApps: LearningApp[] = localStr ? JSON.parse(localStr) : [];

  // Proactively cleanup and strip oversized content fields from localStorage copy
  // to instantly free up clogged memory on mobile devices and avoid QuotaExceededError.
  if (localStorageApps.length > 0) {
    const maxLocalContentSize = 30000; // ~30KB Limit for offline contents in localStorage
    let needsCleaning = false;
    const cleanedApps = localStorageApps.map(app => {
      if (app.content && app.content.length > maxLocalContentSize) {
        needsCleaning = true;
        const { content, ...rest } = app;
        return rest as LearningApp;
      }
      return app;
    });

    if (needsCleaning) {
      try {
        localStorage.setItem(STORE_NAME, JSON.stringify(cleanedApps));
        localStorageApps = cleanedApps;
        console.info('Unclogged localStorage: removed heavy base64 contents to make room for new student logs/configs.');
      } catch (err) {
        console.error('Failed to update cleaned localStorage metadata:', err);
      }
    }
  }

  // Dual Sync Strategy:
  // If IndexedDB succeeded but was empty AND localStorage has apps,
  // restore localStorage apps back to IndexedDB asynchronously so the offline runner runs smoothly.
  if (useIndexedDb && indexedDbApps.length === 0 && localStorageApps.length > 0) {
    console.info('IndexedDB was empty but items exist in localStorage. Restoring IndexedDB cache...');
    for (const app of localStorageApps) {
      try {
        const db = await openDatabase();
        await new Promise<void>((resolve, reject) => {
          const transaction = db.transaction(STORE_NAME, 'readwrite');
          const store = transaction.objectStore(STORE_NAME);
          const request = store.put(app);
          request.onsuccess = () => resolve();
          request.onerror = () => reject(request.error);
        });
      } catch (err) {
        console.warn('Failed to restore app to IndexedDB:', err);
      }
    }
    return localStorageApps;
  }

  // Prefer IndexedDB if it returned lists, as it has higher quota, else fallback
  if (useIndexedDb && indexedDbApps.length > 0) {
    return indexedDbApps;
  }

  return localStorageApps;
}

export async function dbSaveApp(app: LearningApp): Promise<void> {
  // 1. Try saving to IndexedDB
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(app);

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(request.error);
      };
    });
  } catch (error) {
    console.warn('IndexedDB write error, relying on localStorage fallback', error);
  }

  // 2. Always write to localStorage to ensure absolute durability across sandbox iframe clean reloads
  try {
    const localStr = localStorage.getItem(STORE_NAME);
    const apps: LearningApp[] = localStr ? JSON.parse(localStr) : [];
    
    // Create a lean copy omitting heavy offline base64 data for localStorage fallback
    const maxLocalContentSize = 30000;
    const appToSave: LearningApp = { ...app };
    if (appToSave.content && appToSave.content.length > maxLocalContentSize) {
      delete appToSave.content;
    }

    const index = apps.findIndex(a => a.id === app.id);
    if (index > -1) {
      apps[index] = appToSave;
    } else {
      apps.push(appToSave);
    }

    // Sweep other records to verify compatibility
    const cleanedApps = apps.map(a => {
      if (a.content && a.content.length > maxLocalContentSize) {
        const { content, ...rest } = a;
        return rest as LearningApp;
      }
      return a;
    });

    localStorage.setItem(STORE_NAME, JSON.stringify(cleanedApps));
  } catch (err) {
    console.error('LocalStorage write error (quota might be exceeded on mobile):', err);
  }
}

export async function dbDeleteApp(id: string): Promise<void> {
  // 1. Delete from IndexedDB
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(id);

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(request.error);
      };
    });
  } catch (error) {
    console.warn('IndexedDB delete error, relying on localStorage fallback', error);
  }

  // 2. Always delete from localStorage
  try {
    const localStr = localStorage.getItem(STORE_NAME);
    if (localStr) {
      const apps: LearningApp[] = JSON.parse(localStr);
      const filtered = apps.filter(a => a.id !== id);
      localStorage.setItem(STORE_NAME, JSON.stringify(filtered));
    }
  } catch (err) {
    console.error('LocalStorage update error on delete:', err);
  }
}

export async function dbClearAll(): Promise<void> {
  // 1. Clear IndexedDB
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.clear();

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(request.error);
      };
    });
  } catch (error) {
    console.warn('IndexedDB clear error, relying on localStorage fallback', error);
  }

  // 2. Clear localStorage
  localStorage.removeItem(STORE_NAME);
}
