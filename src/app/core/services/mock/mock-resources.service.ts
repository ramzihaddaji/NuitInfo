import { Injectable, inject } from '@angular/core';
import { ResourcesApi } from '../../api/api-tokens';
import { ResourceItem } from '../../models';
import { SyncQueueService } from '../sync-queue.service';
import { SimulationStore } from './simulation.store';

export function computeAutonomyHours(quantity: number, dailyConsumption: number): number | null {
  if (dailyConsumption <= 0) return null;
  const hourly = dailyConsumption / 24;
  return Number((quantity / hourly).toFixed(1));
}

export function computeAutonomyDays(quantity: number, dailyConsumption: number): number | null {
  if (dailyConsumption <= 0) return null;
  return Number((quantity / dailyConsumption).toFixed(1));
}

@Injectable({ providedIn: 'root' })
export class MockResourcesService implements ResourcesApi {
  private readonly store = inject(SimulationStore);
  private readonly syncQueue = inject(SyncQueueService);

  readonly resources = this.store.resources.asReadonly();

  recordConsumption(resourceId: string, delta: number): void {
    if (delta <= 0) return;
    const now = new Date().toISOString();
    const isOffline = this.store.connectivity() === 'OFFLINE';

    let updatedItem: ResourceItem | null = null;
    this.store.resources.update((list) =>
      list.map((r) => {
        if (r.id !== resourceId) return r;
        const nextQty = Number(Math.max(0, r.quantity - delta).toFixed(2));
        updatedItem = {
          ...r,
          quantity: nextQty,
          syncState: isOffline ? 'PENDING' : 'SYNCED',
          updatedAt: now,
        };
        return updatedItem;
      })
    );

    if (isOffline && updatedItem) {
      void this.syncQueue.enqueue('RESOURCE', resourceId, 'CONSUME', { delta });
    }
  }
}
