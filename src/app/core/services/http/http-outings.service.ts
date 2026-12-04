import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AUTH_API, OutingsApi } from '../../api/api-tokens';
import { Outing } from '../../models';
import { SyncQueueService } from '../sync-queue.service';

@Injectable({ providedIn: 'root' })
export class HttpOutingsService implements OutingsApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AUTH_API);
  private readonly syncQueue = inject(SyncQueueService);
  private readonly baseUrl = environment.apiBaseUrl;

  private readonly _outings = signal<Outing[]>([]);
  readonly outings = this._outings.asReadonly();

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        this.refresh();
      } else {
        this._outings.set([]);
      }
    });
  }

  refresh(): void {
    this.http.get<Outing[]>(`${this.baseUrl}/api/outings`).subscribe({
      next: (items) => this._outings.set(items),
    });
  }

  async saveOuting(outing: Outing): Promise<void> {
    const id = outing.id && this.isUuid(outing.id) ? outing.id : crypto.randomUUID();
    const payload = { ...outing, id };

    try {
      const saved = await firstValueFrom(
        this.http.post<Outing>(`${this.baseUrl}/api/outings`, payload)
      );
      this._outings.update((list) => {
        const exists = list.some((o) => o.id === saved.id);
        return exists ? list.map((o) => (o.id === saved.id ? saved : o)) : [saved, ...list];
      });
    } catch (err: unknown) {
      if (err instanceof HttpErrorResponse && err.status === 0) {
        const local: Outing = { ...payload, syncState: 'PENDING' };
        this._outings.update((list) => [local, ...list]);
        void this.syncQueue.enqueue('OUTING', id, 'CREATE', payload);
        return;
      }
      throw err;
    }
  }

  async startOuting(id: string): Promise<void> {
    const updated = await firstValueFrom(
      this.http.post<Outing>(`${this.baseUrl}/api/outings/${id}/start`, {})
    );
    this._outings.update((list) =>
      list.map((o) => (o.id === updated.id ? updated : o))
    );
  }

  private isUuid(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
  }
}
