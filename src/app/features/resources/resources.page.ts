import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type { EChartsOption } from 'echarts';
import { RESOURCES_API } from '../../core/api/api-tokens';
import { ResourceItem } from '../../core/models';
import { computeAutonomyDays, computeAutonomyHours } from '../../core/utils/domain-helpers';
import {
  DataStateBadgeComponent,
  GaugeComponent,
  SectionHeaderComponent,
  StatusBadgeComponent,
} from '../../shared/components';
import { EchartBoxComponent } from '../../shared/components/echart-box/echart-box.component';

@Component({
  selector: 'app-resources-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    SectionHeaderComponent,
    GaugeComponent,
    StatusBadgeComponent,
    DataStateBadgeComponent,
    EchartBoxComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-section-header
      title="Gestion des ressources"
      subtitle="Suivi des stocks, autonomie estimée (hypothèses affichées) et enregistrement des consommations"
    >
      <app-data-state-badge state="SIMULATED" />
    </app-section-header>

    <!-- Cartes ressources -->
    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
      @for (res of resources(); track res.id) {
        <article class="cockpit-card p-4 flex flex-col gap-3">
          <div class="flex items-start justify-between gap-2">
            <div>
              <span class="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {{ res.category }}
              </span>
              <h3 class="font-display text-lg font-bold m-0 text-[var(--text)]">{{ res.name }}</h3>
            </div>
            <app-status-badge
              [status]="res.quantity <= res.minThreshold ? 'CRITICAL' : res.quantity <= res.minThreshold * 1.4 ? 'WARNING' : 'OK'"
            />
          </div>

          <app-gauge
            [value]="res.quantity"
            [max]="res.maxQuantity"
            [unit]="res.unit"
            variant="linear"
            [warnThreshold]="Math.round((res.minThreshold * 1.4 / res.maxQuantity) * 100)"
            [criticalThreshold]="Math.round((res.minThreshold / res.maxQuantity) * 100)"
          />

          <div class="text-xs text-[var(--text-muted)] flex flex-col gap-1">
            <div>
              Seuil minimum : <strong class="font-mono-num">{{ res.minThreshold }} {{ res.unit }}</strong>
              • Conso/j : <strong class="font-mono-num">{{ res.dailyConsumption }} {{ res.unit }}</strong>
            </div>
            <div>
              Autonomie estimée :
              <strong class="font-mono-num text-[var(--text)]">{{ formatAutonomy(res) }}</strong>
            </div>
            <div class="italic">{{ res.assumptionNote }}</div>
          </div>

          <div class="flex justify-end">
            <app-data-state-badge [state]="res.syncState" />
          </div>
        </article>
      }
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <!-- Formulaire enregistrer une consommation -->
      <section class="cockpit-card p-5">
        <h3 class="font-display text-lg font-bold mt-0 mb-3 text-[var(--text)]">
          Enregistrer une consommation
        </h3>
        <form [formGroup]="consumeForm" (ngSubmit)="onConsume()" class="flex flex-col gap-3">
          <div class="flex flex-col gap-1">
            <label for="res-select" class="text-xs font-semibold uppercase text-[var(--text-muted)]">
              Ressource
            </label>
            <select
              id="res-select"
              formControlName="resourceId"
              class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] text-sm"
            >
              @for (res of resources(); track res.id) {
                <option [value]="res.id">{{ res.name }} ({{ res.quantity }} {{ res.unit }})</option>
              }
            </select>
          </div>

          <div class="flex flex-col gap-1">
            <label for="res-amount" class="text-xs font-semibold uppercase text-[var(--text-muted)]">
              Quantité consommée
            </label>
            <input
              id="res-amount"
              type="number"
              step="0.5"
              min="0.1"
              formControlName="amount"
              class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] font-mono-num text-sm w-40"
            />
          </div>

          @if (consumeError()) {
            <p class="text-xs font-semibold text-[var(--critical)] m-0">{{ consumeError() }}</p>
          }

          <button
            type="submit"
            [disabled]="consumeForm.invalid"
            class="touch-target px-4 rounded-[var(--radius)] bg-[var(--primary)] text-[var(--primary-contrast)] font-semibold text-sm border-0 cursor-pointer self-start"
          >
            Valider la consommation
          </button>
        </form>
      </section>

      <!-- Graphique ECharts -->
      <section class="cockpit-card p-5">
        <h3 class="font-display text-lg font-bold mt-0 mb-3 text-[var(--text)]">
          Niveau actuel vs Seuil minimum (%)
        </h3>
        <app-echart-box [option]="resourceChart()" height="240px" ariaLabel="Niveaux de ressources" />
      </section>
    </div>
  `,
})
export class ResourcesPage {
  protected readonly resourcesApi = inject(RESOURCES_API);
  private readonly fb = inject(FormBuilder);
  protected readonly Math = Math;

  protected readonly resources = this.resourcesApi.resources;
  protected readonly consumeError = signal<string>('');

  protected readonly consumeForm = this.fb.nonNullable.group({
    resourceId: ['', Validators.required],
    amount: [1, [Validators.required, Validators.min(0.1)]],
  });

  constructor() {
    effect(() => {
      const list = this.resources();
      if (list.length > 0 && !list.some((r) => r.id === this.consumeForm.controls.resourceId.value)) {
        this.consumeForm.controls.resourceId.setValue(list[0].id);
      }
    });
  }

  protected readonly resourceChart = computed<EChartsOption>(() => {
    const list = this.resources();
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 40, right: 20, top: 20, bottom: 50 },
      xAxis: {
        type: 'category',
        data: list.map((r) => r.category),
      },
      yAxis: { type: 'value', max: 100, name: '%' },
      series: [
        {
          name: 'Stock (%)',
          type: 'bar',
          data: list.map((r) => Math.round((r.quantity / (r.maxQuantity || 1)) * 100)),
          itemStyle: { color: '#4F8A5B' },
        },
        {
          name: 'Seuil (%)',
          type: 'line',
          data: list.map((r) => Math.round((r.minThreshold / (r.maxQuantity || 1)) * 100)),
          itemStyle: { color: '#B3261E' },
        },
      ],
    };
  });

  onConsume(): void {
    this.consumeError.set('');
    if (this.consumeForm.invalid) return;
    const { resourceId, amount } = this.consumeForm.getRawValue();
    const target = this.resources().find((r) => r.id === resourceId);
    if (!target) return;

    if (amount > target.quantity) {
      this.consumeError.set(
        `Impossible de consommer ${amount} ${target.unit} : stock disponible = ${target.quantity} ${target.unit}.`
      );
      return;
    }

    this.resourcesApi.recordConsumption(resourceId, amount);
  }

  formatAutonomy(res: ResourceItem): string {
    if (res.category === 'WATER') {
      const h = computeAutonomyHours(res);
      return h !== null ? `${h} heures` : 'N/A';
    }
    const d = computeAutonomyDays(res);
    return d !== null ? `${d} jours` : 'N/A';
  }
}
