import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AUTH_API, AlertsApi } from '../../api/api-tokens';
import { Alert, AlertRule, AlertSettings } from '../../models';
import { SyncQueueService } from '../sync-queue.service';

const DEFAULT_SETTINGS: AlertSettings = {
  soundEnabled: true,
  volume: 0.7,
  antiRepeatMinutes: 10,
  browserNotificationsEnabled: false,
};

@Injectable({ providedIn: 'root' })
export class HttpAlertsService implements AlertsApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AUTH_API);
  private readonly syncQueue = inject(SyncQueueService);
  private readonly baseUrl = environment.apiBaseUrl;

  private readonly _alerts = signal<Alert[]>([]);
  private readonly _settings = signal<AlertSettings>(DEFAULT_SETTINGS);

  readonly alerts = this._alerts.asReadonly();
  readonly settings = this._settings.asReadonly();

  readonly activeAlerts = computed(() =>
    this._alerts().filter((a) => a.status !== 'RESOLVED')
  );

  readonly criticalUnacknowledged = computed(
    () =>
      this._alerts().find(
        (a) => a.severity === 'CRITICAL' && a.status === 'ACTIVE'
      ) ?? null
  );

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        this.refresh();
      } else {
        this._alerts.set([]);
      }
    });
  }

  refresh(): void {
    this.http.get<Alert[]>(`${this.baseUrl}/api/alerts`).subscribe({
      next: (items) => this._alerts.set(items),
    });
  }

  acknowledgeAlert(id: string): void {
    this.http
      .patch<Alert>(`${this.baseUrl}/api/alerts/${id}/acknowledge`, {})
      .subscribe({
        next: (updated) => this.upsertAlert(updated),
      });
  }

  resolveAlert(id: string): void {
    this.http
      .patch<Alert>(`${this.baseUrl}/api/alerts/${id}/resolve`, {})
      .subscribe({
        next: (updated) => this.upsertAlert(updated),
      });
  }

  triggerAlert(alert: Omit<Alert, 'id' | 'createdAt' | 'updatedAt'>): void {
    const id = crypto.randomUUID();
    const payload = { ...alert, id };
    this.http.post<Alert>(`${this.baseUrl}/api/alerts`, payload).subscribe({
      next: (created) => this.upsertAlert(created),
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse && err.status === 0) {
          const now = new Date().toISOString();
          this.upsertAlert({
            ...alert,
            id,
            createdAt: now,
            updatedAt: now,
            syncState: 'PENDING',
          });
          void this.syncQueue.enqueue('ALERT', id, 'CREATE', payload);
        }
      },
    });
  }

  updateSettings(patch: Partial<AlertSettings>): void {
    this._settings.update((cur) => ({ ...cur, ...patch }));
  }

  async getRules(): Promise<AlertRule[]> {
    return firstValueFrom(
      this.http.get<AlertRule[]>(`${this.baseUrl}/api/alerts/rules`)
    );
  }

  upsertAlert(alert: Alert): void {
    this._alerts.update((list) => {
      const exists = list.some((a) => a.id === alert.id);
      return exists ? list.map((a) => (a.id === alert.id ? alert : a)) : [alert, ...list];
    });
  }
}
