import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import type { EChartsOption } from 'echarts';
import { LOCATIONS_API, ROBOTS_API } from '../../core/api/api-tokens';
import { ROBOT_4X4_NAME, ROBOT_SENSOR_NAME } from '../../core/constants/robots.constants';
import { MockRobotsService } from '../../core/services/mock/mock-robots.service';
import {
  DataStateBadgeComponent,
  GaugeComponent,
  SectionHeaderComponent,
  StatusBadgeComponent,
} from '../../shared/components';
import { EchartBoxComponent } from '../../shared/components/echart-box/echart-box.component';

@Component({
  selector: 'app-robots-page',
  standalone: true,
  imports: [
    SectionHeaderComponent,
    GaugeComponent,
    StatusBadgeComponent,
    DataStateBadgeComponent,
    EchartBoxComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-section-header
      [title]="'Robots de terrain : ' + robot4x4 + ' & ' + robotSensor"
      subtitle="Données robots simulées — Télémétrie, capteurs disponibles et assistance"
    >
      <app-data-state-badge state="SIMULATED" />
    </app-section-header>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      @for (bot of robotsApi.robots(); track bot.id) {
        <article class="cockpit-card p-5 flex flex-col gap-4">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h3 class="font-display text-2xl font-bold m-0 text-[var(--text)]">{{ bot.robotName }}</h3>
              <p class="text-xs text-[var(--text-muted)] m-0">{{ bot.role }}</p>
            </div>
            <app-status-badge
              [status]="bot.operationalStatus === 'NOMINAL' ? 'OK' : bot.operationalStatus === 'WARNING' ? 'WARNING' : 'CRITICAL'"
              [label]="bot.operationalStatus"
            />
          </div>

          <app-gauge label="Batterie" [value]="bot.batteryPct" unit="%" variant="linear" />

          <div class="grid grid-cols-2 gap-3 text-xs bg-[var(--surface)] p-3 rounded-[var(--radius-sm)]">
            <div>
              <span class="text-[var(--text-muted)] block">Position</span>
              <span class="font-mono-num font-bold text-[var(--text)]">{{ robotPositionLabel(bot.robotName) }}</span>
            </div>
            <div>
              <span class="text-[var(--text-muted)] block">Dernière communication</span>
              <span class="font-mono-num font-bold text-[var(--text)]">{{ formatTime(bot.lastCommunicationAt) }}</span>
            </div>
          </div>

          <div>
            <div class="text-xs font-semibold uppercase text-[var(--text-muted)] mb-1.5">
              Capteurs disponibles
            </div>
            <div class="flex flex-wrap gap-1.5">
              @for (s of bot.availableSensors; track s) {
                <span class="px-2 py-0.5 rounded text-xs bg-[var(--surface)] border border-[var(--border)] text-[var(--text)]">
                  {{ s }}
                </span>
              }
            </div>
          </div>

          @if (bot.snakeDetectionNote) {
            <div class="p-3 rounded-[var(--radius-sm)] bg-[var(--info-bg)] border border-[var(--info)]/35 text-xs text-[var(--text)]">
              <strong>Précision {{ bot.robotName }} :</strong> {{ bot.snakeDetectionNote }}
            </div>
          }

          @if (bot.warnings.length > 0) {
            <div class="p-3 rounded-[var(--radius-sm)] bg-[var(--warn-bg)] border border-[var(--warn)]/40 text-xs text-[var(--warn)]">
              @for (w of bot.warnings; track w) {
                <div>• {{ w }}</div>
              }
            </div>
          }

          @if (bot.robotName === robot4x4) {
            <div class="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
              @if (!confirmAssist()) {
                <button
                  type="button"
                  (click)="confirmAssist.set(true)"
                  class="touch-target px-4 rounded-[var(--radius-sm)] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold border-0 cursor-pointer"
                >
                  Demander l'assistance ({{ robot4x4 }})
                </button>
              } @else {
                <div class="flex gap-2">
                  <button
                    type="button"
                    (click)="sendAssist()"
                    class="touch-target px-4 rounded-[var(--radius-sm)] bg-[var(--critical)] text-white text-xs font-bold border-0 cursor-pointer"
                  >
                    Confirmer l'appel {{ robot4x4 }}
                  </button>
                  <button
                    type="button"
                    (click)="confirmAssist.set(false)"
                    class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] text-[var(--text)] border border-[var(--border-strong)] text-xs cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              }

              <span class="text-xs font-semibold text-[var(--text-muted)]">
                État commande : {{ assistStateLabel() }}
              </span>
            </div>
          }
        </article>
      }
    </div>

    <section class="cockpit-card p-5">
      <h3 class="font-display text-lg font-bold mt-0 mb-3 text-[var(--text)]">
        Télémétrie comparée (Batterie &amp; Signal)
      </h3>
      <app-echart-box [option]="robotChart()" height="250px" ariaLabel="Télémétrie robots" />
    </section>
  `,
})
export class RobotsPage {
  protected readonly robotsApi = inject(ROBOTS_API);
  protected readonly robotsMock = inject(MockRobotsService);
  private readonly locationsApi = inject(LOCATIONS_API);

  protected readonly robot4x4 = ROBOT_4X4_NAME;
  protected readonly robotSensor = ROBOT_SENSOR_NAME;
  protected readonly confirmAssist = signal(false);

  protected readonly assistStateLabel = computed(() => {
    switch (this.robotsMock.qrx16AssistanceState()) {
      case 'IDLE':
        return 'Aucune demande';
      case 'SENT_LOCAL':
        return 'Envoyée localement';
      case 'PENDING':
        return 'En attente (hors ligne)';
      case 'ACCEPTED':
        return 'Acceptée par QrX16 (simulé)';
    }
  });

  protected readonly robotChart = computed<EChartsOption>(() => {
    const tel = this.robotsApi.telemetry();
    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['Batterie (%)', 'Signal (%)'], bottom: 0 },
      grid: { left: 40, right: 20, top: 20, bottom: 40 },
      xAxis: { type: 'category', data: tel.map((t) => t.robotName) },
      yAxis: { type: 'value', max: 100 },
      series: [
        { name: 'Batterie (%)', type: 'bar', data: tel.map((t) => t.batteryPct), itemStyle: { color: '#4F8A5B' } },
        { name: 'Signal (%)', type: 'bar', data: tel.map((t) => t.signalStrengthPct), itemStyle: { color: '#2F7F86' } },
      ],
    };
  });

  sendAssist(): void {
    this.confirmAssist.set(false);
    this.robotsMock.requestQrx16Assistance();
  }

  robotPositionLabel(name: string): string {
    const type = name === this.robot4x4 ? 'ROBOT_4X4' : 'ROBOT_SENSOR';
    const pos = this.locationsApi.positions().find((p) => p.entityType === type);
    return pos ? `${pos.latitude.toFixed(4)}, ${pos.longitude.toFixed(4)}` : '--';
  }

  formatTime(iso: string): string {
    return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(
      new Date(iso)
    );
  }
}
