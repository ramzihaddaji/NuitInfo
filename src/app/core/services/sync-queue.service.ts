import { Injectable, computed, inject, signal } from '@angular/core';
import { IndexedDbService } from './indexed-db.service';

export interface SyncQueueItem {
  id: string;
  entityType: 'HEALTH_REPORT' | 'OUTING' | 'TASK' | 'RESOURCE' | 'SOS' | 'MESSAGE' | 'ALERT';
  entityId: string;
  action: 'CREATE' | 'UPDATE' | 'CONSUME';
  payload: unknown;
  createdAt: string;
  status: 'PENDING' | 'SYNCED';
}

@Injectable({ providedIn: 'root' })
export class SyncQueueService {
  private readonly db = inject(IndexedDbService);
  private readonly _queue = signal<SyncQueueItem[]>([]);

  readonly queue = this._queue.asReadonly();
  readonly pendingItems = computed(() => this._queue().filter((i) => i.status === 'PENDING'));
  readonly pendingCount = computed(() => this.pendingItems().length);

  constructor() {
    void this.loadFromDb();
  }

  async enqueue(
    entityType: SyncQueueItem['entityType'],
    entityId: string,
    action: SyncQueueItem['action'],
    payload: unknown
  ): Promise<SyncQueueItem> {
    const item: SyncQueueItem = {
      id: `sync-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      entityType,
      entityId,
      action,
      payload,
      createdAt: new Date().toISOString(),
      status: 'PENDING',
    };
    this._queue.update((q) => [item, ...q]);
    await this.db.put('sync_queue', item.id, item);
    return item;
  }

  /** Simule la synchronisation de la file d'attente lorsque la connexion revient. */
  async flushSimulated(): Promise<number> {
    const pending = this.pendingItems();
    if (pending.length === 0) return 0;

    this._queue.update((q) =>
      q.map((item) => (item.status === 'PENDING' ? { ...item, status: 'SYNCED' } : item))
    );
    for (const item of pending) {
      await this.db.put('sync_queue', item.id, { ...item, status: 'SYNCED' });
    }
    return pending.length;
  }

  async clearSynced(): Promise<void> {
    const synced = this._queue().filter((i) => i.status === 'SYNCED');
    this._queue.update((q) => q.filter((i) => i.status === 'PENDING'));
    for (const item of synced) {
      await this.db.delete('sync_queue', item.id);
    }
  }

  private async loadFromDb(): Promise<void> {
    const items = await this.db.getAll<SyncQueueItem>('sync_queue');
    if (items.length > 0) {
      this._queue.set(items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    }
  }
}
