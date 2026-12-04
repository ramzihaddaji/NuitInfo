import { InjectionToken, Signal } from '@angular/core';
import {
  Alert,
  AlertRule,
  AlertSettings,
  AssistanceMessage,
  EmergencyEvent,
  ExpeditionSummary,
  GeoPosition,
  HealthMeasurement,
  Outing,
  PlannedTask,
  ResourceItem,
  RobotStatus,
  RobotTelemetry,
  UserProfile,
  UserRole,
  VigilanceScore,
  WeatherSnapshot,
} from '../models';

export interface AuthApi {
  readonly currentUser: Signal<UserProfile | null>;
  readonly isAuthenticated: Signal<boolean>;
  readonly token: Signal<string | null>;
  login(email: string, password: string, role?: UserRole): Promise<UserProfile>;
  register(email: string, password: string, displayName: string): Promise<UserProfile>;
  loginAsDemo(role: UserRole): UserProfile;
  logout(): void;
  me(): UserProfile | null;
}

export interface ExpeditionApi {
  readonly expedition: Signal<ExpeditionSummary>;
  getCurrent(): ExpeditionSummary;
}

export interface AlertsApi {
  readonly alerts: Signal<Alert[]>;
  readonly activeAlerts: Signal<Alert[]>;
  readonly criticalUnacknowledged: Signal<Alert | null>;
  readonly settings: Signal<AlertSettings>;
  acknowledgeAlert(id: string): void;
  resolveAlert(id: string): void;
  triggerAlert(alert: Omit<Alert, 'id' | 'createdAt' | 'updatedAt'>): void;
  updateSettings(patch: Partial<AlertSettings>): void;
  getRules(): Promise<AlertRule[]>;
}

export interface EmergenciesApi {
  readonly currentSos: Signal<EmergencyEvent | null>;
  readonly sosHistory: Signal<EmergencyEvent[]>;
  activateSos(reason: string, coords?: { latitude: number; longitude: number }): void;
  simulateTransmit(): void;
  simulateAcknowledge(operatorName?: string): void;
  resetSos(): void;
}

export interface LocationsApi {
  readonly positions: Signal<GeoPosition[]>;
  readonly history: Signal<GeoPosition[]>;
  pushPosition(pos: Omit<GeoPosition, 'id' | 'createdAt' | 'updatedAt'>): void;
}

export interface VigilanceApi {
  readonly latestScore: Signal<VigilanceScore | null>;
  readonly history: Signal<VigilanceScore[]>;
  readonly isStale: Signal<boolean>;
}

export interface OutingsApi {
  readonly outings: Signal<Outing[]>;
  saveOuting(outing: Outing): void | Promise<void>;
  startOuting(id: string): void | Promise<void>;
}

export interface TasksApi {
  readonly tasks: Signal<PlannedTask[]>;
  toggleStep(taskId: string, stepId: string): void;
  markCompleted(taskId: string, proofNote?: string): void;
  addTask(task: Omit<PlannedTask, 'id' | 'createdAt' | 'updatedAt'>): void | Promise<void>;
  deleteTask(taskId: string): void;
}

export interface AssistanceApi {
  readonly messages: Signal<AssistanceMessage[]>;
  sendMessage(content: string, senderRole: 'EXPLORER' | 'REMOTE_OPERATOR'): void;
}

export interface RobotsApi {
  readonly robots: Signal<RobotStatus[]>;
  readonly telemetry: Signal<RobotTelemetry[]>;
  requestQrx16Assistance(): void;
}

export interface ResourcesApi {
  readonly resources: Signal<ResourceItem[]>;
  recordConsumption(resourceId: string, delta: number): void;
}

export interface WeatherApi {
  readonly snapshot: Signal<WeatherSnapshot | null>;
  refresh(latitude?: number, longitude?: number): Promise<void>;
}

export interface HealthApi {
  readonly measurements: Signal<HealthMeasurement[]>;
  addManualReport(report: Omit<HealthMeasurement, 'id' | 'createdAt' | 'updatedAt'>): void;
}

export const AUTH_API = new InjectionToken<AuthApi>('AUTH_API');
export const EXPEDITION_API = new InjectionToken<ExpeditionApi>('EXPEDITION_API');
export const ALERTS_API = new InjectionToken<AlertsApi>('ALERTS_API');
export const EMERGENCIES_API = new InjectionToken<EmergenciesApi>('EMERGENCIES_API');
export const LOCATIONS_API = new InjectionToken<LocationsApi>('LOCATIONS_API');
export const VIGILANCE_API = new InjectionToken<VigilanceApi>('VIGILANCE_API');
export const OUTINGS_API = new InjectionToken<OutingsApi>('OUTINGS_API');
export const TASKS_API = new InjectionToken<TasksApi>('TASKS_API');
export const ASSISTANCE_API = new InjectionToken<AssistanceApi>('ASSISTANCE_API');
export const ROBOTS_API = new InjectionToken<RobotsApi>('ROBOTS_API');
export const RESOURCES_API = new InjectionToken<ResourcesApi>('RESOURCES_API');
export const WEATHER_API = new InjectionToken<WeatherApi>('WEATHER_API');
export const HEALTH_API = new InjectionToken<HealthApi>('HEALTH_API');
