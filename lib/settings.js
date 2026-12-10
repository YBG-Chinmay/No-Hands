// Settings stored in IndexedDB, shared by the popup and the camera page
// (both run on the extension's own origin).

import { DEFAULT_SETTINGS } from './gesture.js';

const DB_NAME = 'no-hands';
const STORE = 'settings';
const KEY = 'current';

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function done(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadSettings() {
  const db = await openDb();
  try {
    const saved = await done(db.transaction(STORE).objectStore(STORE).get(KEY));
    return { ...DEFAULT_SETTINGS, ...(saved || {}) };
  } finally {
    db.close();
  }
}

export async function saveSettings(settings) {
  const db = await openDb();
  try {
    const tx = db.transaction(STORE, 'readwrite');
    await done(tx.objectStore(STORE).put({ ...DEFAULT_SETTINGS, ...settings }, KEY));
  } finally {
    db.close();
  }
}
