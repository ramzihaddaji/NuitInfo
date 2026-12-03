import { Injectable, computed, inject } from '@angular/core';
import { VigilanceApi } from '../../api/api-tokens';
import { VigilanceScore } from '../../models';
import { SimulationStore, VigilanceWeights } from './simulation.store';

export function isVigilanceStale(
  lastReceivedIso: string,
  staleThresholdMinutes: number,
  nowMs = Date.now()
): boolean {
  const diffMin = (nowMs - new Date(lastReceivedIso).getTime()) / 60_000;
  return diffMin > staleThresholdMinutes;
}

export function validateVigilanceWeights(w: VigilanceWeights): boolean {
  const sum = w.reaction + w.activity + w.gait + w.alertResponsiveness + w.physiology;
  return Math.abs(sum - 100) < 0.001;
}

@Injectable({ providedIn: 'root' })
export class MockVigilanceService implements VigilanceApi {
  private readonly store = inject(SimulationStore);

  readonly history = this.store.vigilanceScores.asReadonly();
  readonly latestScore = this.store.latestVigilance;
  readonly baseline = this.store.vigilanceBaseline3Days.asReadonly();
  readonly weights = this.store.vigilanceWeights.asReadonly();
  readonly staleMinutesThreshold = this.store.vigilanceStaleMinutes.asReadonly();

  readonly isStale = computed(() =>
    isVigilanceStale(this.store.lastVigilanceReceivedAt(), this.store.vigilanceStaleMinutes())
  );

  readonly minutesSinceLast = computed(() => {
    const diff = Date.now() - new Date(this.store.lastVigilanceReceivedAt()).getTime();
    return Math.max(0, Math.floor(diff / 60_000));
  });

  pushSimulatedScore(scoreValue: number, immobilityDetected = false, immobilityMinutes = 0): void {
    const now = new Date().toISOString();
    const clamped = Math.max(0, Math.min(100, Math.round(scoreValue)));
    const entry: VigilanceScore = {
      id: `vig-${Date.now()}`,
      score: clamped,
      components: {
        reaction: Math.max(0, Math.min(100, clamped + 3)),
        activity: immobilityDetected ? 10 : Math.max(0, Math.min(100, clamped - 4)),
        gait: Math.max(0, Math.min(100, clamped + 1)),
        alertResponsiveness: Math.max(0, Math.min(100, clamped + 5)),
        physiology: Math.max(0, Math.min(100, clamped - 3)),
      },
      timestamp: now,
      immobilityDetected,
      immobilityMinutes: immobilityDetected ? immobilityMinutes : undefined,
      sourceLabel: 'Source : application mobile (simulée)',
      originSource: 'MOBILE',
      createdAt: now,
      updatedAt: now,
      source: 'SIMULATED',
      syncState: 'SYNCED',
    };
    this.store.vigilanceScores.update((list) => [entry, ...list]);
    this.store.lastVigilanceReceivedAt.set(now);
  }

  updateWeights(weights: VigilanceWeights): boolean {
    if (!validateVigilanceWeights(weights)) return false;
    this.store.vigilanceWeights.set(weights);
    return true;
  }
}
