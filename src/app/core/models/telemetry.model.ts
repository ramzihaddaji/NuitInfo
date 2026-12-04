import { BaseEntity, EntitySource } from './common.model';

export interface GeoPosition extends BaseEntity {
  entityId: string;
  entityType: 'EXPLORER' | 'BASE_CAMP' | 'ROBOT_4X4' | 'ROBOT_SENSOR';
  label: string;
  latitude: number;
  longitude: number;
  altitudeM?: number;
  accuracyM?: number;
  speedKmh?: number;
  headingDeg?: number;
  recordedAt: string; // ISO 8601 UTC
}

export type WeatherDataOrigin = 'LIVE_API' | 'CACHE_STALE' | 'SIMULATED';

export interface WeatherForecastPoint {
  time: string; // ISO 8601
  tempC: number;
  windKmh: number;
  gustKmh: number;
  humidityPct?: number;
  uvIndex?: number;
  weatherCode?: number;
  precipitationProbPct?: number;
}

export interface WeatherSnapshot extends BaseEntity {
  latitude: number;
  longitude: number;
  origin: WeatherDataOrigin;
  fetchedAt: string; // ISO 8601 UTC
  currentTempC: number;
  humidityPct: number;
  windKmh: number;
  gustKmh: number;
  uvIndex: number;
  stormRiskIn3h: boolean;
  heatRiskIndex: number;
  heatRiskLevel: 'OK' | 'WARNING' | 'CRITICAL';
  hourlyForecast24h: WeatherForecastPoint[];
  dailyForecast7d: WeatherForecastPoint[];
}

export interface HealthMeasurement extends BaseEntity {
  heartRateBpm: number;
  bodyTempC?: number;
  activityLevel: 'REST' | 'MODERATE' | 'HIGH';
  hydrationEstimatePct?: number;
  fatigueLevel?: 1 | 2 | 3 | 4 | 5;
  symptoms?: string[];
  notes?: string;
  recordedAt: string;
}

export interface VigilanceComponents {
  reaction: number; // 0-100
  activity: number; // 0-100
  gait: number; // 0-100
  alertResponsiveness: number; // 0-100
  physiology: number; // 0-100
}

export interface VigilanceScore extends BaseEntity {
  score: number; // 0-100
  components: VigilanceComponents;
  timestamp: string; // ISO 8601 UTC
  immobilityDetected: boolean;
  immobilityMinutes?: number;
  sourceLabel: string; // ex: "Source : application mobile (simulée)"
  originSource: EntitySource;
}
