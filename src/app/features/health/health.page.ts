import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type { EChartsOption } from 'echarts';
import { HEALTH_API } from '../../core/api/api-tokens';
import { MockHealthService } from '../../core/services/mock/mock-health.service';
import {
  DataStateBadgeComponent,
  MetricCardComponent,
  SectionHeaderComponent,
  StatusBadgeComponent,
} from '../../shared/components';
import { EchartBoxComponent } from '../../shared/components/echart-box/echart-box.component';

@Component({
  selector: 'app-health-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    SectionHeaderComponent,
    MetricCardComponent,
    StatusBadgeComponent,
    DataStateBadgeComponent,
    EchartBoxComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-section-header
      title="Santé & Suivi physiologique"
      subtitle="Mesures capteurs (Source : application mobile simulée) et rapports manuels"
    >
      <app-data-state-badge state="SIMULATED" />
    </app-section-header>

    <!-- Bandeau non-médical obligatoire -->
    <div
      class="mb-5 p-3.5 rounded-[var(--radius)] bg-[var(--info-bg)] border border-[var(--info)]/40 text-sm text-[var(--text)] flex items-center gap-2.5"
      role="note"
    >
      <span class="material-symbols-outlined text-[var(--info)]" aria-hidden="true">info</span>
      <span>
        <strong>Indicateurs informatifs, pas un diagnostic médical.</strong>
        En cas de malaise ou de risque thermique, consulter le QG ou activer le SOS.
      </span>
    </div>

    @if (latest(); as cur) {
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <app-metric-card
          title="Fréquence cardiaque"
          [value]="cur.heartRateBpm"
          unit="bpm"
          [status]="cur.heartRateBpm > thresholds().maxHeartRateBpm ? 'WARNING' : 'OK'"
          subtitle="Source : application mobile (simulée)"
        />
        <app-metric-card
          title="Température corporelle"
          [value]="cur.bodyTempC ?? '--'"
          unit="°C"
          [status]="(cur.bodyTempC ?? 37) > thresholds().maxBodyTempC ? 'CRITICAL' : 'OK'"
          subtitle="Si capteur disponible (simulé)"
        />
        <app-metric-card
          title="Hydratation estimée"
          [value]="cur.hydrationEstimatePct ?? '--'"
          unit="%"
          [status]="(cur.hydrationEstimatePct ?? 70) < thresholds().minHydrationPct ? 'WARNING' : 'OK'"
          subtitle="Estimation indicative"
        />
        <app-metric-card
          title="Niveau d'activité"
          [value]="activityLabel(cur.activityLevel)"
          status="INFO"
          [subtitle]="'Fatigue déclarée : ' + (cur.fatigueLevel ?? 2) + '/5'"
        />
      </div>
    }

    <!-- Graphique ECharts -->
    <section class="cockpit-card p-5 mb-6">
      <h3 class="font-display text-lg font-bold mt-0 mb-3 text-[var(--text)]">
        Historique physiologique
      </h3>
      <app-echart-box [option]="healthChart()" height="260px" ariaLabel="Historique santé" />
    </section>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      <!-- Formulaire rapport manuel -->
      <section class="cockpit-card p-5">
        <h3 class="font-display text-lg font-bold mt-0 mb-3 text-[var(--text)]">
          Nouveau rapport manuel
        </h3>
        <form [formGroup]="reportForm" (ngSubmit)="submitReport()" class="flex flex-col gap-3">
          <div class="flex flex-col gap-1">
            <label for="fatigue-lvl" class="text-xs font-semibold uppercase text-[var(--text-muted)]">
              Niveau de fatigue (1 = reposé, 5 = épuisé)
            </label>
            <input
              id="fatigue-lvl"
              type="number"
              min="1"
              max="5"
              formControlName="fatigueLevel"
              class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] font-mono-num text-sm w-28"
            />
          </div>

          <div class="flex flex-col gap-1">
            <label for="symptoms-input" class="text-xs font-semibold uppercase text-[var(--text-muted)]">
              Symptômes observés (séparés par des virgules)
            </label>
            <input
              id="symptoms-input"
              type="text"
              formControlName="symptomsText"
              placeholder="ex: soif intense, maux de tête"
              class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] text-sm"
            />
          </div>

          <div class="flex flex-col gap-1">
            <label for="notes-input" class="text-xs font-semibold uppercase text-[var(--text-muted)]">
              Notes complémentaires
            </label>
            <textarea
              id="notes-input"
              rows="2"
              formControlName="notes"
              class="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] text-sm"
            ></textarea>
          </div>

          <button
            type="submit"
            class="touch-target px-4 rounded-[var(--radius)] bg-[var(--primary)] text-[var(--primary-contrast)] font-semibold text-sm border-0 cursor-pointer self-start"
          >
            Enregistrer le rapport (LOCAL / PENDING)
          </button>
        </form>
      </section>

      <!-- Seuils configurables -->
      <section class="cockpit-card p-5">
        <h3 class="font-display text-lg font-bold mt-0 mb-3 text-[var(--text)]">
          Seuils d'avertissement configurables
        </h3>
        <form [formGroup]="thresholdForm" (ngSubmit)="saveThresholds()" class="flex flex-col gap-3">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div class="flex flex-col gap-1">
              <label for="th-hr" class="text-xs font-semibold text-[var(--text-muted)]">FC max (bpm)</label>
              <input
                id="th-hr"
                type="number"
                formControlName="maxHeartRateBpm"
                class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] font-mono-num text-sm"
              />
            </div>
            <div class="flex flex-col gap-1">
              <label for="th-temp" class="text-xs font-semibold text-[var(--text-muted)]">Temp max (°C)</label>
              <input
                id="th-temp"
                type="number"
                step="0.1"
                formControlName="maxBodyTempC"
                class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] font-mono-num text-sm"
              />
            </div>
            <div class="flex flex-col gap-1">
              <label for="th-hyd" class="text-xs font-semibold text-[var(--text-muted)]">Hydrat. min (%)</label>
              <input
                id="th-hyd"
                type="number"
                formControlName="minHydrationPct"
                class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] font-mono-num text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            [disabled]="thresholdForm.invalid"
            class="touch-target px-4 rounded-[var(--radius)] bg-[var(--surface)] text-[var(--text)] border border-[var(--border-strong)] font-semibold text-sm cursor-pointer self-start"
          >
            Sauvegarder les seuils
          </button>
        </form>
      </section>
    </div>

    <!-- Distinction capteurs vs rapports manuels -->
    <section class="cockpit-card p-5">
      <h3 class="font-display text-lg font-bold mt-0 mb-3 text-[var(--text)]">
        Journal des mesures &amp; rapports
      </h3>
      <div class="flex flex-col gap-2">
        @for (m of healthApi.measurements(); track m.id) {
          <div class="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-2">
              <app-status-badge
                [status]="m.source === 'WEB' ? 'INFO' : 'OK'"
                [label]="m.source === 'WEB' ? 'RAPPORT MANUEL' : 'CAPTEUR SIMULÉ'"
              />
              <span class="font-mono-num font-bold">{{ m.heartRateBpm }} bpm</span>
              @if (m.bodyTempC) {
                <span class="font-mono-num">• {{ m.bodyTempC }} °C</span>
              }
              @if (m.notes) {
                <span class="text-[var(--text-muted)]">— {{ m.notes }}</span>
              }
            </div>
            <app-data-state-badge [state]="m.syncState" />
          </div>
        }
      </div>
    </section>
  `,
})
export class HealthPage {
  protected readonly healthApi = inject(HEALTH_API);
  private readonly healthMock = inject(MockHealthService);
  private readonly fb = inject(FormBuilder);

  protected readonly thresholds = this.healthMock.thresholds;
  protected readonly latest = computed(() => this.healthApi.measurements()[0] ?? null);

  protected readonly reportForm = this.fb.nonNullable.group({
    fatigueLevel: [3 as 1 | 2 | 3 | 4 | 5, [Validators.required, Validators.min(1), Validators.max(5)]],
    symptomsText: [''],
    notes: [''],
  });

  protected readonly thresholdForm = this.fb.nonNullable.group({
    maxHeartRateBpm: [this.thresholds().maxHeartRateBpm, [Validators.required, Validators.min(90), Validators.max(200)]],
    maxBodyTempC: [this.thresholds().maxBodyTempC, [Validators.required, Validators.min(37), Validators.max(41)]],
    minHydrationPct: [this.thresholds().minHydrationPct, [Validators.required, Validators.min(20), Validators.max(90)]],
  });

  protected readonly healthChart = computed<EChartsOption>(() => {
    const items = [...this.healthApi.measurements()].reverse();
    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['FC (bpm)', 'Température (°C)'], bottom: 0 },
      grid: { left: 40, right: 40, top: 20, bottom: 40 },
      xAxis: {
        type: 'category',
        data: items.map((m) =>
          new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(
            new Date(m.recordedAt)
          )
        ),
      },
      yAxis: [
        { type: 'value', name: 'bpm', min: 50, max: 160 },
        { type: 'value', name: '°C', min: 35, max: 41 },
      ],
      series: [
        {
          name: 'FC (bpm)',
          type: 'line',
          smooth: true,
          data: items.map((m) => m.heartRateBpm),
          itemStyle: { color: '#C2603A' },
        },
        {
          name: 'Température (°C)',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          data: items.map((m) => m.bodyTempC ?? 37.2),
          itemStyle: { color: '#2F7F86' },
        },
      ],
    };
  });

  submitReport(): void {
    if (this.reportForm.invalid) return;
    const raw = this.reportForm.getRawValue();
    const cur = this.latest();
    this.healthApi.addManualReport({
      heartRateBpm: cur?.heartRateBpm ?? 90,
      bodyTempC: cur?.bodyTempC ?? 37.2,
      activityLevel: cur?.activityLevel ?? 'MODERATE',
      hydrationEstimatePct: cur?.hydrationEstimatePct ?? 65,
      fatigueLevel: raw.fatigueLevel,
      symptoms: raw.symptomsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      notes: raw.notes || 'Auto-évaluation explorateur',
      recordedAt: new Date().toISOString(),
      source: 'WEB',
      syncState: 'LOCAL',
    });
    this.reportForm.reset({ fatigueLevel: 2, symptomsText: '', notes: '' });
  }

  saveThresholds(): void {
    if (this.thresholdForm.invalid) return;
    this.healthMock.updateThresholds(this.thresholdForm.getRawValue());
  }

  activityLabel(lvl: string): string {
    if (lvl === 'HIGH') return 'Élevée';
    if (lvl === 'MODERATE') return 'Modérée';
    return 'Repos';
  }
}
