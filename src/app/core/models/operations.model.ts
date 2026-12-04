import { BaseEntity } from './common.model';

export type ResourceCategory =
  | 'WATER'
  | 'FOOD'
  | 'ENERGY'
  | 'BATTERY'
  | 'MEDICAL'
  | 'EQUIPMENT';

export interface ResourceItem extends BaseEntity {
  name: string;
  category: ResourceCategory;
  quantity: number;
  maxQuantity: number;
  minThreshold: number;
  unit: string;
  dailyConsumption: number;
  assumptionNote: string;
  autonomyHours?: number | null;
  autonomyDays?: number | null;
}

export type OutingDifficulty = 'EASY' | 'MODERATE' | 'EXTREME';
export type OutingMode = 'ON_FOOT' | 'WITH_QRX16';
export type OutingStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'POSTPONED';

export interface OutingItem {
  id: string;
  label: string;
  recommendedQuantity: number;
  unit: string;
  category: ResourceCategory;
  checked: boolean;
  indicativeNote?: string;
}

export interface Outing extends BaseEntity {
  title: string;
  durationHours: number;
  difficulty: OutingDifficulty;
  mode: OutingMode;
  expectedTempC: number;
  status: OutingStatus;
  packItems: OutingItem[];
  equipmentReady: boolean;
  blockingIssues: string[];
  startedAt?: string;
}

export type TaskCategory = 'ENERGIE' | 'SANTE' | 'SURVIE' | 'CAMP' | 'ROBOTS';
export type TaskRecurrence = 'DAILY' | 'WEEKLY' | 'ONCE';
export type TaskStatus = 'FAIT' | 'A_FAIRE' | 'EN_RETARD';

export interface TaskChecklistStep {
  id: string;
  label: string;
  done: boolean;
}

export interface PlannedTask extends BaseEntity {
  title: string;
  category: TaskCategory;
  recurrence: TaskRecurrence;
  dueAt: string; // ISO 8601 UTC
  status: TaskStatus;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  steps: TaskChecklistStep[];
  proofNote?: string;
  completedAt?: string;
}

export type RobotOperationalStatus = 'NOMINAL' | 'WARNING' | 'CRITICAL' | 'OFFLINE';

export interface RobotStatus extends BaseEntity {
  robotName: 'QrX16' | 'CH2019';
  role: string;
  batteryPct: number;
  operationalStatus: RobotOperationalStatus;
  lastCommunicationAt: string;
  availableSensors: string[];
  warnings: string[];
  snakeDetectionNote?: string;
  assistanceState?: 'IDLE' | 'SENT_LOCAL' | 'PENDING' | 'ACCEPTED';
}

export interface RobotTelemetry extends BaseEntity {
  robotName: 'QrX16' | 'CH2019';
  batteryPct: number;
  speedKmh: number;
  internalTempC: number;
  signalStrengthPct: number;
  sector: string;
  snakeAlertDetected?: boolean;
  recordedAt: string;
}

export type SosState =
  | 'LOCAL_ACTIVATED'
  | 'QUEUED_OFFLINE'
  | 'TRANSMITTED'
  | 'ACKNOWLEDGED';

export interface EmergencyEvent extends BaseEntity {
  sosState: SosState;
  latitude: number;
  longitude: number;
  reason: string;
  activatedAt: string;
  transmittedAt?: string;
  acknowledgedAt?: string;
  acknowledgedBy?: string;
}

export type MessageDeliveryState = 'SENT_LOCAL' | 'QUEUED' | 'DELIVERED';

export interface AssistanceMessage extends BaseEntity {
  senderRole: 'EXPLORER' | 'REMOTE_OPERATOR';
  senderName: string;
  content: string;
  deliveryState: MessageDeliveryState;
  sentAt: string;
}
