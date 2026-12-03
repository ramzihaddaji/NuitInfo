import { Injectable } from '@angular/core';

const DB_NAME = 'explorer-assistant-db';
const DB_VERSION = 1;
export type StoreName = 'weather_cache' | 'sync_queue';

/**
 * Wrapper léger IndexedDB sans dépendance externe, avec repli mémoire
 * si IndexedDB n'est pas disponible (ex. environnement de test).
 */
@Injectable({ providedIn: 'root' })
export class IndexedDbService {
  private readonly memoryFallback = new Map<string, Map<string, unknown>>();
  private dbPromise: Promise<IDBDatabase | null> | null = null;

  async get<T>(store: StoreName, key: string): Promise<T | null> {
    const db = await this.openDb();
    if (!db) {
      return (this.memoryFallback.get(store)?.get(key) as T | undefined) ?? null;
    }

    return new Promise<T | null>((resolve) => {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
    });
  }

  async put<T>(store: StoreName, key: string, value: T): Promise<void> {
    const db = await this.openDb();
    if (!db) {
      if (!this.memoryFallback.has(store)) {
        this.memoryFallback.set(store, new Map());
      }
      this.memoryFallback.get(store)!.set(key, value);
      return;
    }

    await new Promise<void>((resolve) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  async getAll<T>(store: StoreName): Promise<T[]> {
    const db = await this.openDb();
    if (!db) {
      return Array.from(this.memoryFallback.get(store)?.values() ?? []) as T[];
    }

    return new Promise<T[]>((resolve) => {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => resolve([]);
    });
  }

  async delete(store: StoreName, key: string): Promise<void> {
    const db = await this.openDb();
    if (!db) {
      this.memoryFallback.get(store)?.delete(key);
      return;
    }

    await new Promise<void>((resolve) => {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  private openDb(): Promise<IDBDatabase | null> {
    if (this.dbPromise) return this.dbPromise;
    if (typeof indexedDB === 'undefined') {
      this.dbPromise = Promise.resolve(null);
      return this.dbPromise;
    }

    this.dbPromise = new Promise<IDBDatabase | null>((resolve) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('weather_cache')) {
          db.createObjectStore('weather_cache');
        }
        if (!db.objectStoreNames.contains('sync_queue')) {
          db.createObjectStore('sync_queue');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });

    return this.dbPromise;
  }
}
