import { Injectable, computed, inject, signal } from '@angular/core';
import { ExpeditionApi } from '../../api/api-tokens';
import { ConnectivityState, ExpeditionSummary, StatusLevel } from '../../models';
import { SyncQueueService } from '../sync-queue.service';
import { MockAlertsService } from './mock-alerts.service';
import { MockAuthService } from './mock-auth.service';
import { SimulationStore } from './simulation.store';

@Injectable({ providedIn: 'root' })
export class MockExpeditionService implements ExpeditionApi {
  private readonly store = inject(SimulationStore);
  private readonly alertsService = inject(MockAlertsService);
  private readonly authService = inject(MockAuthService);
  private readonly syncQueue = inject(SyncQueueService);

  readonly expedition = computed<ExpeditionSummary>(() => {
    const active = this.alertsService.activeAlerts();
    let globalStatus: StatusLevel = 'OK';
    if (active.some((a) => a.severity === 'CRITICAL')) {
      globalStatus = 'CRITICAL';
    } else if (active.some((a) => a.severity === 'WARNING')) {
      globalStatus = 'WARNING';
    } else if (active.length > 0) {
      globalStatus = 'INFO';
    }

    return {
      id: 'exp-namib-01',
      name: this.store.expeditionName(),
      sector: this.store.sector(),
      dayNumber: this.store.dayNumber(),
      globalStatus,
      ambientTempC: this.store.ambientTempC(),
      connectivity: this.store.connectivity(),
      lastSyncAt: this.store.lastSyncAt(),
      simulated: true,
    };
  });

  readonly currentUser = computed(
    () =>
      this.authService.currentUser() ?? {
        id: 'guest',
        name: 'Invité',
        email: '',
        role: 'EXPLORER' as const,
        initials: '?',
        simulated: true,
      }
  );

  readonly localTimeFormatted = signal<string>(this.formatLocalTime());

  constructor() {
    setInterval(() => {
      this.localTimeFormatted.set(this.formatLocalTime());
    }, 15_000);

    // Brancher le tick du SimulationStore sur l'évaluation des règles
    this.store.registerTickListener(() => {
      void this.alertsService.evaluateTelemetry(this.store.buildRuleContext());
    });
  }

  getCurrent(): ExpeditionSummary {
    return this.expedition();
  }

  cycleConnectivity(): void {
    const order: ConnectivityState[] = ['ONLINE', 'OFFLINE', 'SYNCING'];
    const current = this.store.connectivity();
    const next = order[(order.indexOf(current) + 1) % order.length];
    this.store.connectivity.set(next);
    if (next === 'ONLINE') {
      this.store.lastSyncAt.set(this.formatLocalTime());
      void this.syncQueue.flushSimulated();
    }
  }

  setUserRole(role: 'ADMIN' | 'EXPLORER' | 'REMOTE_OPERATOR'): void {
    this.authService.loginAsDemo(role);
  }

  private formatLocalTime(): string {
    return new Intl.DateTimeFormat('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());
  }
}
