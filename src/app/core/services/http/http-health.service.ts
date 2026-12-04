import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { AUTH_API, HealthApi } from '../../api/api-tokens';
import { HealthMeasurement } from '../../models';
import { SyncQueueService } from '../sync-queue.service';

@Injectable({ providedIn: 'root' })
export class HttpHealthService implements HealthApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AUTH_API);
  private readonly syncQueue = inject(SyncQueueService);
  private readonly baseUrl = environment.apiBaseUrl;

  private readonly _measurements = signal<HealthMeasurement[]>([]);
  readonly measurements = this._measurements.asReadonly();

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        this.refresh();
      } else {
        this._measurements.set([]);
      }
    });
  }

  refresh(): void {
    this.http
      .get<HealthMeasurement[]>(`${this.baseUrl}/api/health/measurements`)
      .subscribe({
        next: (items) => this._measurements.set(items),
      });
  }

  addManualReport(report: Omit<HealthMeasurement, 'id' | 'createdAt' | 'updatedAt'>): void {
    const id = crypto.randomUUID();
    const payload = { ...report, id };
    this.http
      .post<HealthMeasurement>(`${this.baseUrl}/api/health/measurements`, payload)
      .subscribe({
        next: (created) => {
          this._measurements.update((list) => [created, ...list]);
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 0) {
            const now = new Date().toISOString();
            const local: HealthMeasurement = {
              ...report,
              id,
              createdAt: now,
              updatedAt: now,
              syncState: 'PENDING',
            };
            this._measurements.update((list) => [local, ...list]);
            void this.syncQueue.enqueue('HEALTH_REPORT', id, 'CREATE', payload);
          }
        },
      });
  }
}
