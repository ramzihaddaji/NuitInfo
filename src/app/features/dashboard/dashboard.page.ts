import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { EChartsOption } from 'echarts';
import {
  ALERTS_API,
  EXPEDITION_API,
  HEALTH_API,
  LOCATIONS_API,
  RESOURCES_API,
  ROBOTS_API,
  TASKS_API,
  WEATHER_API,
} from '../../core/api/api-tokens';
import { computeAutonomyHours } from '../../core/utils/domain-helpers';
import {
  DataStateBadgeComponent,
  GaugeComponent,
  MetricCardComponent,
  SectionHeaderComponent,
  StatusBadgeComponent,
} from '../../shared/components';
import { EchartBoxComponent } from '../../shared/components/echart-box/echart-box.component';
import { NamibMapComponent } from '../../shared/components/namib-map/namib-map.component';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    RouterLink,
    SectionHeaderComponent,
    MetricCardComponent,
    GaugeComponent,
    StatusBadgeComponent,
    DataStateBadgeComponent,
    NamibMapComponent,
    EchartBoxComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Bandeau état de l'expédition -->
    <div class="cockpit-card p-4 mb-5 flex flex-wrap items-center justify-between gap-4">
      <div class="flex items-center gap-3">
        <span class="font-mono-num text-sm font-bold px-3 py-1 rounded bg-[var(--surface)] text-[var(--text)]">
          JOUR {{ expedition().dayNumber }}
        </span>
        <div>
          <h2 class="font-display text-xl font-bold m-0 text-[var(--text)]">
            {{ expedition().name }}
          </h2>
          <p class="text-xs text-[var(--text-muted)] m-0">
            {{ expedition().sector }} • Statut global dérivé de la pire alerte active
          </p>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <app-status-badge [status]="expedition().globalStatus" />
        <app-data-state-badge state="SIMULATED" />
      </div>
    </div>

    <!-- Cartes métriques principales -->
    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
      <a routerLink="/map" class="no-underline text-inherit block">
        <app-metric-card
          title="Position GPS Explorateur"
          [value]="explorerCoordLabel()"
          [status]="isExplorerGpsStale() ? 'CRITICAL' : 'OK'"
          [subtitle]="
            isExplorerGpsStale()
              ? 'DONNÉES MOBILE ABSENTES'
              : 'Source : application mobile (simulée) • Synchro ' + expedition().lastSyncAt
          "
        />
      </a>

      <a routerLink="/weather" class="no-underline text-inherit block">
        <app-metric-card
          title="Température extérieure"
          [value]="expedition().ambientTempC"
          unit="°C"
          [status]="expedition().ambientTempC > 42 ? 'WARNING' : 'OK'"
          trend="up"
          trendText="Secteur camp"
          [sparkline]="[34, 37, 40, 42, 43.2]"
          [dataState]="weatherDataState()"
          [subtitle]="weatherSubtitle()"
        />
      </a>

      <a routerLink="/health" class="no-underline text-inherit block">
        <app-metric-card
          title="Fréquence cardiaque"
          [value]="latestHealth()?.heartRateBpm ?? '--'"
          unit="bpm"
          [status]="(latestHealth()?.heartRateBpm ?? 0) > 130 ? 'WARNING' : 'OK'"
          [sparkline]="heartSparkline()"
          subtitle="Source : application mobile (simulée) • Non médical"
        />
      </a>

      <a routerLink="/resources" class="no-underline text-inherit block">
        <app-metric-card
          title="Eau restante"
          [value]="waterRes()?.quantity ?? 0"
          unit="L"
          [status]="waterHoursLeft() < 6 ? 'CRITICAL' : waterHoursLeft() < 12 ? 'WARNING' : 'OK'"
          [subtitle]="'Autonomie ~' + waterHoursLeft() + ' h • ' + (waterRes()?.assumptionNote ?? '')"
        />
      </a>

      <a routerLink="/resources" class="no-underline text-inherit block">
        <app-metric-card
          title="Nourriture restante"
          [value]="foodRes()?.quantity ?? 0"
          unit="jours"
          [status]="(foodRes()?.quantity ?? 0) <= (foodRes()?.minThreshold ?? 4) ? 'WARNING' : 'OK'"
          [subtitle]="foodRes()?.assumptionNote ?? ''"
        />
      </a>

      <a routerLink="/resources" class="no-underline text-inherit block">
        <app-metric-card
          title="Batteries auxiliaires"
          [value]="batteryRes()?.quantity ?? 0"
          unit="%"
          [status]="(batteryRes()?.quantity ?? 0) <= 20 ? 'WARNING' : 'OK'"
          [subtitle]="batteryRes()?.assumptionNote ?? ''"
        />
      </a>
    </div>

    <!-- Robots + Progression Tâches + Widget Météo -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
      @for (bot of robotsApi.robots(); track bot.id) {
        <a routerLink="/robots" class="cockpit-card p-4 no-underline text-inherit flex flex-col gap-3">
          <div class="flex items-center justify-between gap-2">
            <span class="font-display text-lg font-bold text-[var(--text)]">{{ bot.robotName }}</span>
            <app-status-badge
              [status]="bot.operationalStatus === 'NOMINAL' ? 'OK' : bot.operationalStatus === 'WARNING' ? 'WARNING' : 'CRITICAL'"
              [label]="bot.operationalStatus"
            />
          </div>
          <p class="text-xs text-[var(--text-muted)] m-0">{{ bot.role }}</p>
          <app-gauge label="Batterie" [value]="bot.batteryPct" unit="%" variant="linear" />
          <div class="flex justify-between items-center text-[11px] text-[var(--text-muted)]">
            <span>Données robots simulées</span>
            <app-data-state-badge state="SIMULATED" />
          </div>
        </a>
      }

      <a routerLink="/outings" class="cockpit-card p-4 no-underline text-inherit flex flex-col justify-between gap-3">
        <div>
          <div class="flex items-center justify-between gap-2 mb-2">
            <span class="font-display text-lg font-bold text-[var(--text)]">Tâches du jour</span>
            <span class="font-mono-num text-xl font-bold text-[var(--primary)]">
              {{ completionRate() }} %
            </span>
          </div>
          <app-gauge
            label="Progression"
            [value]="completionRate()"
            unit="%"
            variant="linear"
            [warnThreshold]="50"
            [criticalThreshold]="25"
          />
        </div>
        <div class="text-xs text-[var(--text-muted)]">
          {{ overdueTasksCount() }} tâche(s) en retard • Cliquer pour ouvrir Sorties &amp; Checklist
        </div>
      </a>
    </div>

    <!-- Graphique ECharts 24h + Mini-carte + Alertes actives -->
    <div class="grid grid-cols-1 xl:grid-cols-3 gap-6">
      <section class="cockpit-card p-4 xl:col-span-2">
        <app-section-header
          title="Température camp & Fréquence cardiaque (24h)"
          subtitle="Courbe combinée — Données simulées"
        >
          <app-data-state-badge state="SIMULATED" />
        </app-section-header>
        <app-echart-box
          [option]="chartOption()"
          height="270px"
          ariaLabel="Graphique température et fréquence cardiaque sur 24 heures"
        />
      </section>

      <section class="cockpit-card p-4 flex flex-col gap-3">
        <div class="flex items-center justify-between">
          <h3 class="font-display text-lg font-bold m-0 text-[var(--text)]">Mini-carte Namib</h3>
          <a routerLink="/map" class="text-xs font-semibold text-[var(--primary)]">Agrandir →</a>
        </div>
        <app-namib-map
          [positions]="locationsApi.positions()"
          [history]="locationsApi.history()"
          height="220px"
          [interactive]="false"
          [isOffline]="expedition().connectivity === 'OFFLINE'"
        />
      </section>
    </div>

    <!-- Liste des alertes actives triées par gravité -->
    <section class="cockpit-card p-4 mt-6">
      <app-section-header
        title="Alertes actives (triées par gravité)"
        subtitle="Cliquer sur une alerte ou ouvrir la page Alertes pour acquitter"
      >
        <a
          routerLink="/alerts"
          class="touch-target inline-flex items-center px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] text-[var(--text)] text-xs font-semibold no-underline border border-[var(--border-strong)]"
        >
          Voir toutes les alertes
        </a>
      </app-section-header>

      <div class="flex flex-col gap-2">
        @for (alert of alertsApi.activeAlerts().slice(0, 4); track alert.id) {
          <div class="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-3 min-w-0">
              <app-status-badge [status]="alert.severity" />
              <div class="min-w-0">
                <div class="text-sm font-semibold text-[var(--text)] truncate">{{ alert.title }}</div>
                <div class="text-xs text-[var(--text-muted)] truncate">{{ alert.message }}</div>
              </div>
            </div>
            <span class="text-xs text-[var(--text-muted)]">{{ alert.sourceLabel }}</span>
          </div>
        } @empty {
          <p class="text-sm text-[var(--text-muted)] m-0">Aucune alerte active.</p>
        }
      </div>
    </section>
  `,
})
export class DashboardPage {
  protected readonly expeditionApi = inject(EXPEDITION_API);
  protected readonly alertsApi = inject(ALERTS_API);
  protected readonly locationsApi = inject(LOCATIONS_API);
  protected readonly healthApi = inject(HEALTH_API);
  protected readonly resourcesApi = inject(RESOURCES_API);
  protected readonly robotsApi = inject(ROBOTS_API);
  protected readonly tasksApi = inject(TASKS_API);
  protected readonly weatherApi = inject(WEATHER_API);

  protected readonly expedition = this.expeditionApi.expedition;
  protected readonly latestHealth = computed(() => this.healthApi.measurements()[0] ?? null);

  protected readonly waterRes = computed(() =>
    this.resourcesApi.resources().find((r) => r.category === 'WATER')
  );
  protected readonly waterHoursLeft = computed(() => {
    const w = this.waterRes();
    if (!w) return 99;
    return computeAutonomyHours(w) ?? 99;
  });
  protected readonly foodRes = computed(() =>
    this.resourcesApi.resources().find((r) => r.category === 'FOOD')
  );
  protected readonly batteryRes = computed(() =>
    this.resourcesApi.resources().find((r) => r.category === 'BATTERY')
  );

  protected readonly explorerPosition = computed(
    () => this.locationsApi.positions().find((p) => p.entityType === 'EXPLORER') ?? null
  );
  protected readonly isExplorerGpsStale = computed(() => {
    const pos = this.explorerPosition();
    if (!pos) return false;
    return (Date.now() - new Date(pos.recordedAt).getTime()) / 60_000 > 15;
  });

  protected readonly completionRate = computed(() => {
    const all = this.tasksApi.tasks();
    if (all.length === 0) return 100;
    const done = all.filter((t) => t.status === 'FAIT').length;
    return Math.round((done / all.length) * 100);
  });
  protected readonly overdueTasksCount = computed(() =>
    this.tasksApi.tasks().filter((t) => t.status === 'EN_RETARD').length
  );

  protected readonly explorerCoordLabel = computed(() => {
    if (this.isExplorerGpsStale()) return 'ABSENT';
    const pos = this.explorerPosition();
    return pos ? `${pos.latitude.toFixed(3)}, ${pos.longitude.toFixed(3)}` : '--';
  });

  protected readonly weatherDataState = computed(() => {
    const snap = this.weatherApi.snapshot();
    if (!snap || snap.origin === 'SIMULATED') return 'SIMULATED' as const;
    if (snap.origin === 'CACHE_STALE') return 'STALE' as const;
    return 'SYNCED' as const;
  });

  protected readonly weatherSubtitle = computed(() => {
    const snap = this.weatherApi.snapshot();
    if (!snap) return 'Météo simulée';
    if (snap.origin === 'LIVE_API') return 'Open-Meteo temps réel';
    if (snap.origin === 'CACHE_STALE') return 'Cache hors ligne (DONNÉES ANCIENNES)';
    return 'Repli simulé';
  });

  protected readonly heartSparkline = computed(() =>
    this.healthApi
      .measurements()
      .slice(0, 6)
      .reverse()
      .map((m) => m.heartRateBpm)
  );

  protected readonly chartOption = computed<EChartsOption>(() => {
    const measurements = [...this.healthApi.measurements()].slice(0, 6).reverse();
    const labels = measurements.map((m) =>
      new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(
        new Date(m.recordedAt)
      )
    );
    const hrs = measurements.map((m) => m.heartRateBpm);
    const baseTemp = this.expedition().ambientTempC;
    const temps = labels.map((_, idx) => Number((baseTemp - 4 + idx * 0.8).toFixed(1)));

    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['Température (°C)', 'Fréquence cardiaque (bpm)'], bottom: 0 },
      grid: { left: 42, right: 42, top: 20, bottom: 40 },
      xAxis: { type: 'category', data: labels },
      yAxis: [
        { type: 'value', name: '°C', min: 0, max: 55 },
        { type: 'value', name: 'bpm', min: 50, max: 160 },
      ],
      series: [
        {
          name: 'Température (°C)',
          type: 'line',
          smooth: true,
          data: temps,
          itemStyle: { color: '#C2603A' },
        },
        {
          name: 'Fréquence cardiaque (bpm)',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          data: hrs,
          itemStyle: { color: '#2F7F86' },
        },
      ],
    };
  });
}
