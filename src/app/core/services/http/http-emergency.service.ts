import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { AUTH_API, EmergenciesApi } from '../../api/api-tokens';
import { EmergencyEvent } from '../../models';
import { SyncQueueService } from '../sync-queue.service';

@Injectable({ providedIn: 'root' })
export class HttpEmergencyService implements EmergenciesApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AUTH_API);
  private readonly syncQueue = inject(SyncQueueService);
  private readonly baseUrl = environment.apiBaseUrl;

  private readonly _history = signal<EmergencyEvent[]>([]);
  readonly sosHistory = this._history.asReadonly();
  readonly currentSos = computed(
    () => this._history().find((s) => s.sosState !== 'ACKNOWLEDGED') ?? this._history()[0] ?? null
  );

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        this.refresh();
      } else {
        this._history.set([]);
      }
    });
  }

  refresh(): void {
    this.http
      .get<EmergencyEvent[]>(`${this.baseUrl}/api/emergencies/sos`)
      .subscribe({
        next: (items) => this._history.set(items),
      });
  }

  activateSos(reason: string, coords?: { latitude: number; longitude: number }): void {
    const id = crypto.randomUUID();
    const activatedAt = new Date().toISOString();
    const payload = {
      id,
      reason,
      latitude: coords?.latitude ?? -24.7,
      longitude: coords?.longitude ?? 15.3,
      activatedAt,
      source: 'WEB' as const,
    };

    this.http
      .post<EmergencyEvent>(`${this.baseUrl}/api/emergencies/sos`, payload)
      .subscribe({
        next: (created) => this.upsertSos(created),
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 0) {
            const offlineEvent: EmergencyEvent = {
              id,
              sosState: 'QUEUED_OFFLINE',
              latitude: payload.latitude,
              longitude: payload.longitude,
              reason,
              activatedAt,
              createdAt: activatedAt,
              updatedAt: activatedAt,
              source: 'WEB',
              syncState: 'PENDING',
            };
            this.upsertSos(offlineEvent);
            void this.syncQueue.enqueue('SOS', id, 'CREATE', payload);
          }
        },
      });
  }

  simulateTransmit(): void {
    this.refresh();
  }

  simulateAcknowledge(operatorName?: string): void {
    const target = this.currentSos();
    if (!target) return;
    this.http
      .patch<EmergencyEvent>(
        `${this.baseUrl}/api/emergencies/sos/${target.id}/acknowledge`,
        { acknowledgedBy: operatorName }
      )
      .subscribe({
        next: (updated) => this.upsertSos(updated),
      });
  }

  resetSos(): void {
    this.refresh();
  }

  upsertSos(event: EmergencyEvent): void {
    this._history.update((list) => {
      const exists = list.some((s) => s.id === event.id);
      return exists ? list.map((s) => (s.id === event.id ? event : s)) : [event, ...list];
    });
  }
}
