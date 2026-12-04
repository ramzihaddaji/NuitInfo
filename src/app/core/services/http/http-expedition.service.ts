import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { AUTH_API, ExpeditionApi } from '../../api/api-tokens';
import { ExpeditionSummary } from '../../models';

const DEFAULT_EXPEDITION: ExpeditionSummary = {
  id: '',
  name: 'Expédition Namib',
  sector: 'Sossusvlei',
  dayNumber: 1,
  globalStatus: 'OK',
  ambientTempC: 32,
  connectivity: 'ONLINE',
  lastSyncAt: new Date().toISOString(),
  simulated: false,
};

@Injectable({ providedIn: 'root' })
export class HttpExpeditionService implements ExpeditionApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AUTH_API);
  private readonly baseUrl = environment.apiBaseUrl;

  private readonly _expedition = signal<ExpeditionSummary>(DEFAULT_EXPEDITION);
  readonly expedition = this._expedition.asReadonly();

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        this.refresh();
      } else {
        this._expedition.set(DEFAULT_EXPEDITION);
      }
    });
  }

  getCurrent(): ExpeditionSummary {
    return this._expedition();
  }

  refresh(): void {
    this.http
      .get<ExpeditionSummary>(`${this.baseUrl}/api/expedition/current`)
      .subscribe({
        next: (summary) => this._expedition.set(summary),
        error: () => {
          this._expedition.update((cur) => ({ ...cur, connectivity: 'OFFLINE' }));
        },
      });
  }
}
