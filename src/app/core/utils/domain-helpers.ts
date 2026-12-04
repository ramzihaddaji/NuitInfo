import {
  OutingDifficulty,
  OutingItem,
  OutingMode,
  PlannedTask,
  ResourceItem,
  TaskStatus,
} from '../models';

export interface WaterFormulaConfig {
  baseLitersPerHour: number;
  hotBonusThresholdC: number;
  hotBonusLitersPerHour: number;
}

export interface VigilanceWeights {
  reaction: number;
  activity: number;
  gait: number;
  alertResponsiveness: number;
  physiology: number;
}

export function computeAutonomyHours(item: ResourceItem): number | null {
  if (item.autonomyHours !== undefined && item.autonomyHours !== null) {
    return item.autonomyHours;
  }
  if (item.category !== 'WATER' || item.dailyConsumption <= 0) return null;
  const hourly = item.dailyConsumption / 24;
  return Math.round((item.quantity / hourly) * 10) / 10;
}

export function computeAutonomyDays(item: ResourceItem): number | null {
  if (item.autonomyDays !== undefined && item.autonomyDays !== null) {
    return item.autonomyDays;
  }
  if (item.dailyConsumption <= 0) return null;
  return Math.round((item.quantity / item.dailyConsumption) * 10) / 10;
}

export function computeRecommendedWaterLiters(
  durationHours: number,
  expectedTempC: number,
  difficulty: OutingDifficulty,
  formula: WaterFormulaConfig = {
    baseLitersPerHour: 0.5,
    hotBonusThresholdC: 40,
    hotBonusLitersPerHour: 0.25,
  }
): number {
  const coeff = difficulty === 'EASY' ? 1 : difficulty === 'MODERATE' ? 1.25 : 1.5;
  const hotBonus =
    expectedTempC > formula.hotBonusThresholdC ? formula.hotBonusLitersPerHour : 0;
  return Number((durationHours * (formula.baseLitersPerHour + hotBonus) * coeff).toFixed(2));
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

export function computeTaskStatus(
  task: Pick<PlannedTask, 'status' | 'dueAt' | 'completedAt'>,
  nowMs = Date.now()
): TaskStatus {
  if (task.status === 'FAIT' || task.completedAt) {
    return 'FAIT';
  }
  const dueMs = new Date(task.dueAt).getTime();
  return nowMs > dueMs ? 'EN_RETARD' : 'A_FAIRE';
}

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
