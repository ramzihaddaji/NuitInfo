import { Injectable, inject } from '@angular/core';
import { OutingsApi } from '../../api/api-tokens';
import { Outing, OutingDifficulty, OutingItem, OutingMode } from '../../models';
import { SyncQueueService } from '../sync-queue.service';
import { SimulationStore, WaterFormulaConfig } from './simulation.store';

export function computeRecommendedWaterLiters(
  durationHours: number,
  expectedTempC: number,
  difficulty: OutingDifficulty,
  formula: WaterFormulaConfig = { baseRateLPerHour: 0.5, hotBonusLPerHour: 0.25, hotThresholdC: 40 }
): number {
  const coeff = difficulty === 'EASY' ? 1 : difficulty === 'MODERATE' ? 1.25 : 1.5;
  const hotBonus = expectedTempC > formula.hotThresholdC ? formula.hotBonusLPerHour : 0;
  const liters = durationHours * (formula.baseRateLPerHour + hotBonus) * coeff;
  return Number(liters.toFixed(2));
}

export function generateOutingPack(
  durationHours: number,
  expectedTempC: number,
  difficulty: OutingDifficulty,
  mode: OutingMode,
  formula?: WaterFormulaConfig
): OutingItem[] {
  const waterL = computeRecommendedWaterLiters(durationHours, expectedTempC, difficulty, formula);
  const items: OutingItem[] = [
    {
      id: 'pk-water',
      label: 'Eau potable',
      recommendedQuantity: waterL,
      unit: 'L',
      category: 'WATER',
      checked: false,
      indicativeNote: 'Estimation indicative selon durée, chaleur et difficulté',
    },
    {
      id: 'pk-food',
      label: 'Rations énergétiques',
      recommendedQuantity: Math.max(1, Math.ceil(durationHours / 2)),
      unit: 'portions',
      category: 'FOOD',
      checked: false,
    },
    {
      id: 'pk-radio',
      label: 'Radio UHF + batterie de rechange',
      recommendedQuantity: 1,
      unit: 'kit',
      category: 'BATTERY',
      checked: false,
    },
    {
      id: 'pk-gps',
      label: 'Balise GPS + carte papier secours',
      recommendedQuantity: 1,
      unit: 'unité',
      category: 'EQUIPMENT',
      checked: false,
    },
    {
      id: 'pk-med',
      label: 'Trousse de soins & électrolytes',
      recommendedQuantity: 1,
      unit: 'trousse',
      category: 'MEDICAL',
      checked: false,
    },
    {
      id: 'pk-sun',
      label: 'Protection solaire (chapeau, lunettes, écran)',
      recommendedQuantity: 1,
      unit: 'kit',
      category: 'EQUIPMENT',
      checked: false,
    },
  ];

  if (mode === 'WITH_QRX16') {
    items.push({
      id: 'pk-qrx16',
      label: 'Câble de remorquage & batterie auxiliaire QrX16',
      recommendedQuantity: 1,
      unit: 'kit',
      category: 'EQUIPMENT',
      checked: false,
    });
  }

  return items;
}

@Injectable({ providedIn: 'root' })
export class MockOutingsService implements OutingsApi {
  private readonly store = inject(SimulationStore);
  private readonly syncQueue = inject(SyncQueueService);

  readonly outings = this.store.outings.asReadonly();
  readonly waterFormula = this.store.waterFormula.asReadonly();

  saveOuting(outing: Outing): void {
    const isOffline = this.store.connectivity() === 'OFFLINE';
    const next: Outing = {
      ...outing,
      syncState: isOffline ? 'PENDING' : 'SYNCED',
      updatedAt: new Date().toISOString(),
    };
    this.store.outings.update((list) => [next, ...list.filter((o) => o.id !== next.id)]);
    if (isOffline) {
      void this.syncQueue.enqueue('OUTING', next.id, 'CREATE', next);
    }
  }

  startOuting(id: string): void {
    const now = new Date().toISOString();
    this.store.outings.update((list) =>
      list.map((o) =>
        o.id === id ? { ...o, status: 'IN_PROGRESS', startedAt: now, updatedAt: now } : o
      )
    );
  }
}
