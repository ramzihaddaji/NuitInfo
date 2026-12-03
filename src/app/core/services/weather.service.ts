import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { WeatherApi } from '../api/api-tokens';
import { WeatherForecastPoint, WeatherSnapshot } from '../models';
import { IndexedDbService } from './indexed-db.service';
import { SimulationStore } from './mock/simulation.store';

const WEATHER_CACHE_KEY = 'namib_latest_weather';
const NAMIB_LAT = -24.7;
const NAMIB_LNG = 15.3;

interface OpenMeteoResponse {
  current?: {
    temperature_2m: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    wind_gusts_10m: number;
  };
  hourly?: {
    time: string[];
    temperature_2m: number[];
    relative_humidity_2m: number[];
    wind_speed_10m: number[];
    wind_gusts_10m: number[];
    uv_index: number[];
    weather_code: number[];
  };
  daily?: {
    time: string[];
    temperature_2m_max: number[];
    wind_speed_10m_max: number[];
    wind_gusts_10m_max: number[];
    uv_index_max: number[];
    weather_code: number[];
  };
}

export function computeHeatRiskIndex(tempC: number, humidityPct: number): {
  index: number;
  level: 'OK' | 'WARNING' | 'CRITICAL';
} {
  // Indice indicatif simplifié (température ressentie sèche/humide)
  const index = Number((tempC + 0.1 * humidityPct).toFixed(1));
  if (index >= 45 || tempC >= 45) return { index, level: 'CRITICAL' };
  if (index >= 38 || tempC >= 38) return { index, level: 'WARNING' };
  return { index, level: 'OK' };
}

@Injectable({ providedIn: 'root' })
export class WeatherService implements WeatherApi {
  private readonly http = inject(HttpClient);
  private readonly db = inject(IndexedDbService);
  private readonly store = inject(SimulationStore);

  private readonly _snapshot = signal<WeatherSnapshot | null>(null);
  private readonly _loading = signal(false);
  private readonly _errorMessage = signal<string | null>(null);

  readonly snapshot = this._snapshot.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly errorMessage = this._errorMessage.asReadonly();

  readonly minutesSinceUpdate = computed(() => {
    const snap = this._snapshot();
    if (!snap) return null;
    const diff = Date.now() - new Date(snap.fetchedAt).getTime();
    return Math.max(0, Math.floor(diff / 60_000));
  });

  constructor() {
    void this.loadInitial();
  }

  async loadInitial(): Promise<void> {
    const cached = await this.db.get<WeatherSnapshot>('weather_cache', WEATHER_CACHE_KEY);
    if (cached) {
      this._snapshot.set({ ...cached, origin: 'CACHE_STALE' });
    } else {
      this._snapshot.set(this.buildSimulatedFallback());
    }
  }

  async refresh(latitude = NAMIB_LAT, longitude = NAMIB_LNG): Promise<void> {
    this._loading.set(true);
    this._errorMessage.set(null);

    if (this.store.connectivity() === 'OFFLINE') {
      await this.fallbackToCacheOrSimulated('Mode hors ligne actif : impossible de joindre Open-Meteo.');
      this._loading.set(false);
      return;
    }

    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
      `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_gusts_10m` +
      `&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,uv_index,weather_code` +
      `&daily=temperature_2m_max,wind_speed_10m_max,wind_gusts_10m_max,uv_index_max,weather_code` +
      `&forecast_days=7&timezone=auto`;

    try {
      const res = await firstValueFrom(this.http.get<OpenMeteoResponse>(url).pipe(timeout(6000)));
      const snapshot = this.mapOpenMeteo(res, latitude, longitude);
      this._snapshot.set(snapshot);
      await this.db.put('weather_cache', WEATHER_CACHE_KEY, snapshot);

      // Alimenter le store pour les règles (storm, heatstroke)
      this.store.ambientTempC.set(snapshot.currentTempC);
      this.store.windKmh.set(snapshot.windKmh);
      this.store.gust3hKmh.set(
        Math.max(snapshot.gustKmh, ...snapshot.hourlyForecast24h.slice(0, 3).map((p) => p.gustKmh))
      );
      this.store.humidityPct.set(snapshot.humidityPct);
      this.store.uvIndex.set(snapshot.uvIndex);
    } catch {
      await this.fallbackToCacheOrSimulated(
        'Connexion Open-Meteo indisponible ou expirée. Affichage du dernier cache ou des données simulées.'
      );
    } finally {
      this._loading.set(false);
    }
  }

  private async fallbackToCacheOrSimulated(reason: string): Promise<void> {
    this._errorMessage.set(reason);
    const cached = await this.db.get<WeatherSnapshot>('weather_cache', WEATHER_CACHE_KEY);
    if (cached) {
      this._snapshot.set({ ...cached, origin: 'CACHE_STALE' });
    } else {
      this._snapshot.set(this.buildSimulatedFallback());
    }
  }

  private mapOpenMeteo(res: OpenMeteoResponse, lat: number, lng: number): WeatherSnapshot {
    const now = new Date().toISOString();
    const curTemp = res.current?.temperature_2m ?? this.store.ambientTempC();
    const curHum = res.current?.relative_humidity_2m ?? this.store.humidityPct();
    const curWind = res.current?.wind_speed_10m ?? this.store.windKmh();
    const curGust = res.current?.wind_gusts_10m ?? this.store.gust3hKmh();

    const hourly: WeatherForecastPoint[] = (res.hourly?.time ?? []).slice(0, 24).map((t, i) => ({
      time: t,
      tempC: res.hourly?.temperature_2m[i] ?? curTemp,
      humidityPct: res.hourly?.relative_humidity_2m[i] ?? curHum,
      windKmh: res.hourly?.wind_speed_10m[i] ?? curWind,
      gustKmh: res.hourly?.wind_gusts_10m[i] ?? curGust,
      uvIndex: res.hourly?.uv_index[i] ?? 8,
      weatherCode: res.hourly?.weather_code[i] ?? 0,
    }));

    const daily: WeatherForecastPoint[] = (res.daily?.time ?? []).slice(0, 7).map((t, i) => ({
      time: t,
      tempC: res.daily?.temperature_2m_max[i] ?? curTemp,
      humidityPct: curHum,
      windKmh: res.daily?.wind_speed_10m_max[i] ?? curWind,
      gustKmh: res.daily?.wind_gusts_10m_max[i] ?? curGust,
      uvIndex: res.daily?.uv_index_max[i] ?? 9,
      weatherCode: res.daily?.weather_code[i] ?? 0,
    }));

    const maxGust3h = Math.max(curGust, ...hourly.slice(0, 3).map((p) => p.gustKmh));
    const heat = computeHeatRiskIndex(curTemp, curHum);

    return {
      id: `wx-${Date.now()}`,
      latitude: lat,
      longitude: lng,
      origin: 'LIVE_API',
      fetchedAt: now,
      currentTempC: curTemp,
      humidityPct: curHum,
      windKmh: curWind,
      gustKmh: curGust,
      uvIndex: hourly[0]?.uvIndex ?? 9,
      stormRiskIn3h: maxGust3h > 60,
      heatRiskIndex: heat.index,
      heatRiskLevel: heat.level,
      hourlyForecast24h: hourly,
      dailyForecast7d: daily,
      createdAt: now,
      updatedAt: now,
      source: 'WEB',
      syncState: 'SYNCED',
    };
  }

  private buildSimulatedFallback(): WeatherSnapshot {
    const now = new Date();
    const iso = now.toISOString();
    const curTemp = this.store.ambientTempC();
    const curHum = this.store.humidityPct();
    const curWind = this.store.windKmh();
    const curGust = this.store.gust3hKmh();
    const heat = computeHeatRiskIndex(curTemp, curHum);

    const hourly: WeatherForecastPoint[] = Array.from({ length: 24 }, (_, i) => {
      const dt = new Date(now.getTime() + i * 3600_000);
      const hour = dt.getHours();
      const tempCurve = hour >= 11 && hour <= 17 ? curTemp : hour < 6 || hour > 20 ? 11.5 : 28;
      return {
        time: dt.toISOString(),
        tempC: Number((tempCurve + Math.sin(i) * 1.5).toFixed(1)),
        humidityPct: curHum,
        windKmh: curWind,
        gustKmh: i < 3 ? curGust : curWind + 8,
        uvIndex: hour >= 9 && hour <= 17 ? 10 : 0,
        weatherCode: 0,
      };
    });

    const daily: WeatherForecastPoint[] = Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(now.getTime() + i * 24 * 3600_000);
      return {
        time: dt.toISOString().slice(0, 10),
        tempC: Number((curTemp + (i % 3) - 1).toFixed(1)),
        humidityPct: curHum,
        windKmh: curWind,
        gustKmh: curGust,
        uvIndex: 10,
        weatherCode: 0,
      };
    });

    return {
      id: `wx-sim-${Date.now()}`,
      latitude: NAMIB_LAT,
      longitude: NAMIB_LNG,
      origin: 'SIMULATED',
      fetchedAt: iso,
      currentTempC: curTemp,
      humidityPct: curHum,
      windKmh: curWind,
      gustKmh: curGust,
      uvIndex: 10,
      stormRiskIn3h: curGust > 60,
      heatRiskIndex: heat.index,
      heatRiskLevel: heat.level,
      hourlyForecast24h: hourly,
      dailyForecast7d: daily,
      createdAt: iso,
      updatedAt: iso,
      source: 'SIMULATED',
      syncState: 'LOCAL',
    };
  }
}
