import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { AUTH_API, VigilanceApi } from '../../api/api-tokens';
import { VigilanceScore } from '../../models';
import {
  VigilanceWeights,
  isVigilanceStale,
  validateVigilanceWeights,
} from '../../utils/domain-helpers';

@Injectable({ providedIn: 'root' })
export class HttpVigilanceService implements VigilanceApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AUTH_API);
  private readonly baseUrl = environment.apiBaseUrl;

  private readonly _history = signal<VigilanceScore[]>([]);
  private readonly _baseline = signal<number>(76);
  private readonly _weights = signal<VigilanceWeights>({
    reaction: 35,
    activity: 25,
    gait: 15,
    alertResponsiveness: 15,
    physiology: 10,
  });
  private readonly _staleMinutes = signal<number>(5);

  readonly history = this._history.asReadonly();
  readonly latestScore = computed(() => this._history()[0] ?? null);
  readonly baseline = this._baseline.asReadonly();
  readonly weights = this._weights.asReadonly();
  readonly staleMinutesThreshold = this._staleMinutes.asReadonly();

  readonly isStale = computed(() => {
    const latest = this.latestScore();
    if (!latest) return true;
    return isVigilanceStale(latest.timestamp, this._staleMinutes());
  });

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        this.refresh();
      } else {
        this._history.set([]);
      }
    });
  }

  refresh(limit = 50): void {
    this.http
      .get<VigilanceScore[]>(`${this.baseUrl}/api/vigilance`, {
        params: { limit },
      })
      .subscribe({
        next: (items) => this._history.set(items),
      });
  }

  updateWeights(weights: VigilanceWeights): boolean {
    if (!validateVigilanceWeights(weights)) return false;
    this._weights.set(weights);
    return true;
  }

  prependScore(score: VigilanceScore): void {
    this._history.update((list) => [score, ...list]);
  }
}
