import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { AUTH_API, RobotsApi } from '../../api/api-tokens';
import { RobotStatus, RobotTelemetry } from '../../models';

@Injectable({ providedIn: 'root' })
export class HttpRobotsService implements RobotsApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AUTH_API);
  private readonly baseUrl = environment.apiBaseUrl;

  private readonly _robots = signal<RobotStatus[]>([]);
  private readonly _telemetry = signal<RobotTelemetry[]>([]);

  readonly robots = this._robots.asReadonly();
  readonly telemetry = this._telemetry.asReadonly();

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        this.refresh();
      } else {
        this._robots.set([]);
        this._telemetry.set([]);
      }
    });
  }

  refresh(): void {
    this.http.get<RobotStatus[]>(`${this.baseUrl}/api/robots`).subscribe({
      next: (items) => this._robots.set(items),
    });
    this.http
      .get<RobotTelemetry[]>(`${this.baseUrl}/api/robots/telemetry`, {
        params: { limit: 100 },
      })
      .subscribe({
        next: (items) => this._telemetry.set(items),
      });
  }

  requestQrx16Assistance(): void {
    this.http
      .post<RobotStatus>(`${this.baseUrl}/api/robots/QrX16/assist`, {})
      .subscribe({
        next: (updated) => {
          this._robots.update((list) =>
            list.map((r) => (r.robotName === updated.robotName ? updated : r))
          );
        },
      });
  }

  upsertRobot(status: RobotStatus): void {
    this._robots.update((list) => {
      const exists = list.some((r) => r.robotName === status.robotName);
      return exists
        ? list.map((r) => (r.robotName === status.robotName ? status : r))
        : [...list, status];
    });
  }

  prependTelemetry(entry: RobotTelemetry): void {
    this._telemetry.update((list) => [entry, ...list].slice(0, 100));
  }
}
