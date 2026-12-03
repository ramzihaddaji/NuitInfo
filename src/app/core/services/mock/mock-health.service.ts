import { Injectable, inject } from '@angular/core';
import { HealthApi } from '../../api/api-tokens';
import { HealthMeasurement } from '../../models';
import { SyncQueueService } from '../sync-queue.service';
import { HealthThresholds, SimulationStore } from './simulation.store';

@Injectable({ providedIn: 'root' })
export class MockHealthService implements HealthApi {
  private readonly store = inject(SimulationStore);
  private readonly syncQueue = inject(SyncQueueService);

  readonly measurements = this.store.healthMeasurements.asReadonly();
  readonly thresholds = this.store.healthThresholds.asReadonly();

  addManualReport(report: Omit<HealthMeasurement, 'id' | 'createdAt' | 'updatedAt'>): void {
    const now = new Date().toISOString();
    const isOffline = this.store.connectivity() === 'OFFLINE';
    const created: HealthMeasurement = {
      ...report,
      id: `hlth-${Date.now()}`,
      source: 'WEB',
      syncState: isOffline ? 'PENDING' : 'LOCAL',
      createdAt: now,
      updatedAt: now,
    };

    this.store.healthMeasurements.update((list) => [created, ...list]);
    void this.syncQueue.enqueue('HEALTH_REPORT', created.id, 'CREATE', created);
  }

  updateThresholds(patch: Partial<HealthThresholds>): void {
    this.store.healthThresholds.update((prev) => ({ ...prev, ...patch }));
  }
}
