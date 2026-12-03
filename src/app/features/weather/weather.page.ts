import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { EChartsOption } from 'echarts';
import { WeatherService } from '../../core/services/weather.service';
import {
  DataStateBadgeComponent,
  MetricCardComponent,
  SectionHeaderComponent,
  StatusBadgeComponent,
} from '../../shared/components';
import { EchartBoxComponent } from '../../shared/components/echart-box/echart-box.component';

@Component({
  selector: 'app-weather-page',
  standalone: true,
  imports: [
    SectionHeaderComponent,
    MetricCardComponent,
    StatusBadgeComponent,
    DataStateBadgeComponent,
    EchartBoxComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-section-header
      title="Météo Namib (Open-Meteo)"
      [subtitle]="headerSubtitle()"
    >
      <div class="flex items-center gap-2">
        @if (snapshot()?.origin === 'LIVE_API') {
          <app-data-state-badge state="SYNCED" />
        } @else if (snapshot()?.origin === 'CACHE_STALE') {
          <app-data-state-badge state="STALE" />
        } @else {
          <app-data-state-badge state="SIMULATED" />
        }
        <button
          type="button"
          (click)="weatherService.refresh()"
          [disabled]="weatherService.loading()"
          class="touch-target px-4 rounded-[var(--radius-sm)] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold border-0 cursor-pointer inline-flex items-center gap-1.5"
        >
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">refresh</span>
          <span>{{ weatherService.loading() ? 'Actualisation…' : 'Actualiser Open-Meteo' }}</span>
        </button>
      </div>
    </app-section-header>

    @if (weatherService.errorMessage()) {
      <div class="mb-4 p-3 rounded-[var(--radius-sm)] bg-[var(--warn-bg)] border border-[var(--warn)]/40 text-xs font-medium text-[var(--warn)]">
        {{ weatherService.errorMessage() }}
      </div>
    }

    @if (snapshot()?.stormRiskIn3h) {
      <div
        class="mb-4 p-4 rounded-[var(--radius)] bg-[var(--warn-bg)] border-2 border-[var(--warn)] text-[var(--text)] flex items-center gap-3"
        role="alert"
      >
        <span class="material-symbols-outlined text-2xl text-[var(--warn)]" aria-hidden="true">thunderstorm</span>
        <div>
          <div class="font-bold text-sm">Bandeau d'orage imminent (rafales &gt; 60 km/h sous 3h)</div>
          <div class="text-xs text-[var(--text-muted)]">
            Alimente la règle d'alerte <code>storm</code>. Sécuriser le camp et différer toute sortie.
          </div>
        </div>
      </div>
    }

    @if (snapshot(); as wx) {
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <app-metric-card
          title="Température actuelle"
          [value]="wx.currentTempC"
          unit="°C"
          [status]="wx.currentTempC > 42 ? 'WARNING' : 'OK'"
          [dataState]="badgeState()"
        />
        <app-metric-card
          title="Vent moyen"
          [value]="wx.windKmh"
          unit="km/h"
          status="OK"
          [dataState]="badgeState()"
        />
        <app-metric-card
          title="Rafales max"
          [value]="wx.gustKmh"
          unit="km/h"
          [status]="wx.gustKmh > 60 ? 'WARNING' : 'OK'"
          [dataState]="badgeState()"
        />
        <app-metric-card
          title="Humidité"
          [value]="wx.humidityPct"
          unit="%"
          status="INFO"
          [dataState]="badgeState()"
        />
        <app-metric-card
          title="Indice UV"
          [value]="wx.uvIndex"
          [status]="wx.uvIndex >= 8 ? 'WARNING' : 'OK'"
          [dataState]="badgeState()"
        />
      </div>

      <!-- Indice de risque chaleur INDICATIF -->
      <div class="cockpit-card p-5 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <h3 class="font-display text-lg font-bold m-0 text-[var(--text)]">
              Indice de risque chaleur (indicatif)
            </h3>
            <app-status-badge [status]="wx.heatRiskLevel" />
          </div>
          <p class="text-xs text-[var(--text-muted)] m-0">
            Hypothèse affichée : <code>température (°C) + 0,1 × humidité (%)</code>.
            Indicateur purement informatif, pas un diagnostic médical.
          </p>
        </div>
        <div class="font-mono-num text-4xl font-bold text-[var(--primary)]">
          {{ wx.heatRiskIndex }}
        </div>
      </div>

      <!-- Prévisions ECharts 24h / 7j -->
      <section class="cockpit-card p-5">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 class="font-display text-lg font-bold m-0 text-[var(--text)]">
            Prévisions {{ mode() === '24h' ? '24 heures' : '7 jours' }}
          </h3>
          <div class="flex gap-2">
            <button
              type="button"
              (click)="mode.set('24h')"
              class="touch-target px-3 rounded-[var(--radius-sm)] text-xs font-semibold border cursor-pointer"
              [class]="
                mode() === '24h'
                  ? 'bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]'
                  : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border-strong)]'
              "
            >
              24 heures
            </button>
            <button
              type="button"
              (click)="mode.set('7d')"
              class="touch-target px-3 rounded-[var(--radius-sm)] text-xs font-semibold border cursor-pointer"
              [class]="
                mode() === '7d'
                  ? 'bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]'
                  : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border-strong)]'
              "
            >
              7 jours
            </button>
          </div>
        </div>
        <app-echart-box [option]="forecastChart()" height="300px" ariaLabel="Prévisions météo" />
      </section>
    }
  `,
})
export class WeatherPage {
  protected readonly weatherService = inject(WeatherService);
  protected readonly snapshot = this.weatherService.snapshot;
  protected readonly mode = signal<'24h' | '7d'>('24h');

  protected readonly badgeState = computed(() => {
    const origin = this.snapshot()?.origin;
    if (origin === 'LIVE_API') return 'SYNCED' as const;
    if (origin === 'CACHE_STALE') return 'STALE' as const;
    return 'SIMULATED' as const;
  });

  protected readonly headerSubtitle = computed(() => {
    const min = this.weatherService.minutesSinceUpdate();
    const age = min === null ? 'jamais' : min === 0 ? "à l'instant" : `il y a ${min} min`;
    return `Coordonnées Namib (-24.7, 15.3) • Mis à jour ${age}`;
  });

  protected readonly forecastChart = computed<EChartsOption>(() => {
    const wx = this.snapshot();
    if (!wx) return {};
    const points = this.mode() === '24h' ? wx.hourlyForecast24h : wx.dailyForecast7d;
    const labels = points.map((p) =>
      this.mode() === '24h' ? p.time.slice(11, 16) : p.time.slice(5, 10)
    );

    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['Température (°C)', 'Rafales (km/h)'], bottom: 0 },
      grid: { left: 40, right: 40, top: 20, bottom: 40 },
      xAxis: { type: 'category', data: labels },
      yAxis: [
        { type: 'value', name: '°C' },
        { type: 'value', name: 'km/h' },
      ],
      series: [
        {
          name: 'Température (°C)',
          type: 'line',
          smooth: true,
          data: points.map((p) => p.tempC),
          itemStyle: { color: '#C2603A' },
        },
        {
          name: 'Rafales (km/h)',
          type: 'bar',
          yAxisIndex: 1,
          data: points.map((p) => p.gustKmh),
          itemStyle: { color: '#D9A441', opacity: 0.7 },
        },
      ],
    };
  });
}
