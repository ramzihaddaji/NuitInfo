import { Injectable, computed, inject } from '@angular/core';
import { LocationsApi } from '../../api/api-tokens';
import { GeoPosition } from '../../models';
import { SimulationStore } from './simulation.store';

export function isPositionStale(lastFixIso: string, thresholdMinutes: number, nowMs = Date.now()): boolean {
  const diffMin = (nowMs - new Date(lastFixIso).getTime()) / 60_000;
  return diffMin > thresholdMinutes;
}

@Injectable({ providedIn: 'root' })
export class MockLocationsService implements LocationsApi {
  private readonly store = inject(SimulationStore);

  readonly positions = this.store.positions.asReadonly();
  readonly history = this.store.locationHistory.asReadonly();

  readonly explorerPosition = computed(
    () => this.positions().find((p) => p.entityType === 'EXPLORER') ?? null
  );

  readonly isExplorerGpsStale = computed(() =>
    isPositionStale(this.store.lastExplorerFixAt(), this.store.gpsStaleThresholdMinutes())
  );

  pushPosition(pos: Omit<GeoPosition, 'id' | 'createdAt' | 'updatedAt'>): void {
    const now = new Date().toISOString();
    const created: GeoPosition = {
      ...pos,
      id: `loc-${Date.now()}`,
      createdAt: now,
      updatedAt: now,
    };
    this.store.positions.update((list) =>
      list.map((p) => (p.entityType === created.entityType ? created : p))
    );
    if (created.entityType === 'EXPLORER') {
      this.store.locationHistory.update((h) => [...h, created]);
      this.store.lastExplorerFixAt.set(now);
    }
  }
}
