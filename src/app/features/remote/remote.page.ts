import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { EChartsOption } from 'echarts';
import {
  ALERTS_API,
  ASSISTANCE_API,
  EMERGENCIES_API,
  EXPEDITION_API,
  HEALTH_API,
  LOCATIONS_API,
  RESOURCES_API,
  TASKS_API,
  VIGILANCE_API,
} from '../../core/api/api-tokens';
import {
  DataStateBadgeComponent,
  SectionHeaderComponent,
  StatusBadgeComponent,
} from '../../shared/components';
import { EchartBoxComponent } from '../../shared/components/echart-box/echart-box.component';
import { NamibMapComponent } from '../../shared/components/namib-map/namib-map.component';

@Component({
  selector: 'app-remote-page',
  standalone: true,
  imports: [
    FormsModule,
    SectionHeaderComponent,
    StatusBadgeComponent,
    DataStateBadgeComponent,
    NamibMapComponent,
    EchartBoxComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-section-header
      title="QG « Star Command » — Supervision distante"
      subtitle="Vue opérateur plein écran : carte, vigilance, SOS, ressources, santé (LECTURE SEULE) et messagerie"
    >
      <div class="flex items-center gap-2">
        <app-status-badge [status]="expeditionApi.expedition().globalStatus" />
        <app-data-state-badge state="SIMULATED" />
      </div>
    </app-section-header>

    <!-- SOS actifs avec acquittement QG -->
    @if (emergenciesApi.currentSos(); as sos) {
      <div class="mb-6 p-4 rounded-[var(--radius)] bg-[var(--critical-bg)] border-2 border-[var(--critical)] flex flex-wrap items-center justify-between gap-4">
        <div>
          <div class="font-display text-lg font-bold text-[var(--critical)]">
            URGENCE SOS : {{ sos.sosState }}
          </div>
          <div class="text-xs text-[var(--text)]">
            {{ sos.reason }} • Coordonnées : {{ sos.latitude.toFixed(4) }}, {{ sos.longitude.toFixed(4) }}
          </div>
        </div>
        @if (sos.sosState !== 'ACKNOWLEDGED') {
          <button
            type="button"
            (click)="emergenciesApi.simulateAcknowledge('QG Star Command')"
            class="touch-target px-5 rounded-[var(--radius-sm)] bg-[var(--critical)] text-white font-bold text-xs border-0 cursor-pointer"
          >
            Acquitter SOS depuis le QG
          </button>
        }
      </div>
    }

    <!-- Carte + Courbe vigilance -->
    <div class="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
      <section class="cockpit-card p-4">
        <div class="flex justify-between items-center mb-2">
          <h3 class="font-display text-base font-bold m-0 text-[var(--text)]">Situation tactique</h3>
          <span class="text-xs text-[var(--text-muted)]">Synchro {{ expeditionApi.expedition().lastSyncAt }}</span>
        </div>
        <app-namib-map
          [positions]="locationsApi.positions()"
          [history]="locationsApi.history()"
          height="320px"
          [isOffline]="expeditionApi.expedition().connectivity === 'OFFLINE'"
        />
      </section>

      <section class="cockpit-card p-4">
        <div class="flex justify-between items-center mb-2">
          <h3 class="font-display text-base font-bold m-0 text-[var(--text)]">Courbe de vigilance</h3>
          <span class="text-xs text-[var(--text-muted)]">Source : application mobile (simulée)</span>
        </div>
        <app-echart-box [option]="vigilanceChart()" height="320px" ariaLabel="Vigilance QG" />
      </section>
    </div>

    <!-- Santé (LECTURE SEULE) + Tâches & Ressources + Messagerie -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <section class="cockpit-card p-4 flex flex-col gap-3">
        <div class="flex items-center justify-between">
          <h3 class="font-display text-base font-bold m-0 text-[var(--text)]">Santé (LECTURE SEULE)</h3>
          <app-status-badge status="INFO" label="LECTURE SEULE" />
        </div>
        @if (latestHealth(); as h) {
          <div class="text-sm text-[var(--text)]">
            <div>FC : <strong class="font-mono-num">{{ h.heartRateBpm }} bpm</strong></div>
            <div>Temp. corporelle : <strong class="font-mono-num">{{ h.bodyTempC ?? '--' }} °C</strong></div>
            <div>Hydratation estimée : <strong class="font-mono-num">{{ h.hydrationEstimatePct ?? '--' }} %</strong></div>
          </div>
        }
        <div class="pt-3 border-t border-[var(--border)] text-xs text-[var(--text-muted)]">
          <div>Tâches accomplies : <strong class="font-mono-num">{{ completionRate() }} %</strong></div>
          <div>Alertes actives : <strong class="font-mono-num">{{ alertsApi.activeAlerts().length }}</strong></div>
          <div>Ressources suivies : <strong class="font-mono-num">{{ resourcesApi.resources().length }}</strong></div>
        </div>
      </section>

      <!-- Messagerie bidirectionnelle QG <-> Explorateur -->
      <section class="cockpit-card p-4 lg:col-span-2 flex flex-col gap-3">
        <h3 class="font-display text-base font-bold m-0 text-[var(--text)]">
          Messagerie QG ↔ Explorateur
        </h3>

        <div class="max-h-56 overflow-y-auto flex flex-col gap-2 p-2 rounded bg-[var(--surface)]">
          @for (msg of assistanceApi.messages(); track msg.id) {
            <div class="p-2.5 rounded-[var(--radius-sm)] bg-[var(--card)] border border-[var(--border)] text-xs">
              <div class="flex items-center justify-between gap-2 mb-1">
                <strong class="text-[var(--text)]">{{ msg.senderName }}</strong>
                <span class="font-mono-num text-[11px] text-[var(--text-muted)]">
                  {{ msg.deliveryState }}
                </span>
              </div>
              <p class="m-0 text-[var(--text)]">{{ msg.content }}</p>
            </div>
          }
        </div>

        <form (ngSubmit)="sendMsg()" class="flex gap-2">
          <input
            type="text"
            [(ngModel)]="draftMessage"
            name="draftMessage"
            placeholder="Envoyer une consigne à l'explorateur..."
            class="touch-target flex-1 px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-sm"
          />
          <button
            type="submit"
            class="touch-target px-4 rounded-[var(--radius-sm)] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold border-0 cursor-pointer"
          >
            Envoyer
          </button>
        </form>
      </section>
    </div>
  `,
})
export class RemotePage {
  protected readonly expeditionApi = inject(EXPEDITION_API);
  protected readonly locationsApi = inject(LOCATIONS_API);
  protected readonly vigilanceApi = inject(VIGILANCE_API);
  protected readonly alertsApi = inject(ALERTS_API);
  protected readonly emergenciesApi = inject(EMERGENCIES_API);
  protected readonly resourcesApi = inject(RESOURCES_API);
  protected readonly healthApi = inject(HEALTH_API);
  protected readonly assistanceApi = inject(ASSISTANCE_API);
  protected readonly tasksApi = inject(TASKS_API);

  protected readonly completionRate = computed(() => {
    const all = this.tasksApi.tasks();
    if (all.length === 0) return 100;
    const done = all.filter((t) => t.status === 'FAIT').length;
    return Math.round((done / all.length) * 100);
  });

  protected draftMessage = '';
  protected readonly latestHealth = computed(() => this.healthApi.measurements()[0] ?? null);

  protected readonly vigilanceChart = computed<EChartsOption>(() => {
    const items = [...this.vigilanceApi.history()].reverse();
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 36, right: 16, top: 16, bottom: 28 },
      xAxis: {
        type: 'category',
        data: items.map((v) =>
          new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(
            new Date(v.timestamp)
          )
        ),
      },
      yAxis: { type: 'value', min: 0, max: 100 },
      series: [
        {
          name: 'Vigilance',
          type: 'line',
          smooth: true,
          data: items.map((v) => v.score),
          itemStyle: { color: '#C2603A' },
        },
      ],
    };
  });

  sendMsg(): void {
    if (!this.draftMessage.trim()) return;
    this.assistanceApi.sendMessage(this.draftMessage, 'REMOTE_OPERATOR');
    this.draftMessage = '';
  }
}
