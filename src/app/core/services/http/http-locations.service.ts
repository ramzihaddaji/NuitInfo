import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { AUTH_API, LocationsApi } from '../../api/api-tokens';
import { GeoPosition } from '../../models';

@Injectable({ providedIn: 'root' })
export class HttpLocationsService implements LocationsApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AUTH_API);
  private readonly baseUrl = environment.apiBaseUrl;

  private readonly _positions = signal<GeoPosition[]>([]);
  private readonly _history = signal<GeoPosition[]>([]);

  readonly positions = this._positions.asReadonly();
  readonly history = this._history.asReadonly();

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        this.refresh();
      } else {
        this._positions.set([]);
        this._history.set([]);
      }
    });
  }

  refresh(): void {
    this.http.get<GeoPosition[]>(`${this.baseUrl}/api/locations`).subscribe({
      next: (items) => this._positions.set(items),
    });
    this.http.get<GeoPosition[]>(`${this.baseUrl}/api/locations/history`).subscribe({
      next: (items) => this._history.set(items),
    });
  }

  pushPosition(pos: Omit<GeoPosition, 'id' | 'createdAt' | 'updatedAt'>): void {
    const id = crypto.randomUUID();
    this.http
      .post<GeoPosition>(`${this.baseUrl}/api/locations`, { ...pos, id })
      .subscribe({
        next: (created) => this.upsertPosition(created),
      });
  }

  upsertPosition(pos: GeoPosition): void {
    this._positions.update((list) => {
      const exists = list.some((p) => p.entityId === pos.entityId);
      return exists
        ? list.map((p) => (p.entityId === pos.entityId ? pos : p))
        : [...list, pos];
    });
    this._history.update((list) => [pos, ...list]);
  }
}
