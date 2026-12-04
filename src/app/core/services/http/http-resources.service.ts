import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { AUTH_API, ResourcesApi } from '../../api/api-tokens';
import { ResourceItem } from '../../models';
import { SyncQueueService } from '../sync-queue.service';

@Injectable({ providedIn: 'root' })
export class HttpResourcesService implements ResourcesApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AUTH_API);
  private readonly syncQueue = inject(SyncQueueService);
  private readonly baseUrl = environment.apiBaseUrl;

  private readonly _resources = signal<ResourceItem[]>([]);
  readonly resources = this._resources.asReadonly();

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        this.refresh();
      } else {
        this._resources.set([]);
      }
    });
  }

  refresh(): void {
    this.http
      .get<ResourceItem[]>(`${this.baseUrl}/api/resources`)
      .subscribe({
        next: (items) => this._resources.set(items),
      });
  }

  recordConsumption(resourceId: string, delta: number): void {
    this.http
      .post<ResourceItem>(`${this.baseUrl}/api/resources/${resourceId}/consume`, { delta })
      .subscribe({
        next: (updated) => {
          this._resources.update((list) =>
            list.map((r) => (r.id === updated.id ? updated : r))
          );
        },
        error: (err: unknown) => {
          if (err instanceof HttpErrorResponse && err.status === 0) {
            this._resources.update((list) =>
              list.map((r) =>
                r.id === resourceId
                  ? {
                      ...r,
                      quantity: Math.max(0, Number((r.quantity - delta).toFixed(2))),
                      syncState: 'PENDING',
                      updatedAt: new Date().toISOString(),
                    }
                  : r
              )
            );
            void this.syncQueue.enqueue('RESOURCE', resourceId, 'CONSUME', { delta });
          }
        },
      });
  }
}
