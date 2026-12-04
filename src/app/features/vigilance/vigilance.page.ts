import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type { EChartsOption } from 'echarts';
import { environment } from '../../../environments/environment';
import { ROBOTS_API, VIGILANCE_API } from '../../core/api/api-tokens';
import { ROBOT_4X4_NAME } from '../../core/constants/robots.constants';
import { validateVigilanceWeights } from '../../core/utils/domain-helpers';
import {
  DataStateBadgeComponent,
  GaugeComponent,
  SectionHeaderComponent,
  StatusBadgeComponent,
} from '../../shared/components';
import { EchartBoxComponent } from '../../shared/components/echart-box/echart-box.component';

@Component({
  selector: 'app-vigilance-page',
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
      title="Vigilance — Données application mobile"
      subtitle="Score calculé côté mobile et affiché sur le cockpit • Source : application mobile (simulée)"
    >
      <div class="flex items-center gap-2">
        <span class="text-xs text-[var(--text-muted)]">
          Dernière réception : il y a {{ minutesSinceLast() }} min
        </span>
        <app-data-state-badge state="SIMULATED" />
      </div>
    </app-section-header>

    <!-- Bandeau informatif -->
    <div
      class="mb-5 p-3.5 rounded-[var(--radius)] bg-[var(--info-bg)] border border-[var(--info)]/40 text-sm text-[var(--text)] flex items-center gap-2.5"
      role="note"
    >
      <span class="material-symbols-outlined text-[var(--info)]" aria-hidden="true">info</span>
      <span>
        <strong>Indicateur informatif, pas un diagnostic.</strong>
        Référence personnelle (3 premiers jours simulés) : <strong class="font-mono-num">{{ baseline() }}/100</strong>.
      </span>
    </div>

    <!-- Alerte données mobile absentes -->
    @if (vigilanceApi.isStale()) {
      <div
        class="mb-5 p-4 rounded-[var(--radius)] bg-[var(--warn-bg)] border-2 border-[var(--warn)] flex flex-wrap items-center justify-between gap-3"
        role="alert"
      >
        <div class="flex items-center gap-2 text-sm font-bold text-[var(--warn)]">
          <span class="material-symbols-outlined" aria-hidden="true">phonelink_off</span>
          <span>DONNÉES MOBILE ABSENTES — Aucun score reçu depuis plus de {{ staleMinutesThreshold() }} min.</span>
        </div>
        @if (demoToolsEnabled) {
          <button
            type="button"
            (click)="simulateStale()"
            class="touch-target px-4 rounded-[var(--radius-sm)] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold border-0 cursor-pointer"
          >
            Simuler réception mobile
          </button>
        }
      </div>
    }

    <!-- Alerte immobilité prolongée + proposition assistance QrX16 -->
    @if (!vigilanceApi.isStale() && latest()?.immobilityDetected) {
      <div
        class="mb-5 p-4 rounded-[var(--radius)] bg-[var(--critical-bg)] border-2 border-[var(--critical)] flex flex-wrap items-center justify-between gap-3"
        role="alert"
      >
        <div>
          <div class="font-bold text-sm text-[var(--critical)]">
            IMMOBILITÉ PROLONGÉE SIGNALÉE ({{ latest()?.immobilityMinutes ?? 12 }} min)
          </div>
          <div class="text-xs text-[var(--text)]">
            Proposition d'assistance : souhaitez-vous envoyer {{ robot4x4 }} vers la dernière position connue ? (Jamais lancé automatiquement.)
          </div>
        </div>
        <button
          type="button"
          (click)="proposeQrx16()"
          class="touch-target px-4 rounded-[var(--radius-sm)] bg-[var(--critical)] text-white text-xs font-bold border-0 cursor-pointer"
        >
          Proposer assistance {{ robot4x4 }}
        </button>
      </div>
    }

    @if (qrx16ConfirmMsg()) {
      <div class="mb-4 p-3 rounded-[var(--radius-sm)] bg-[var(--ok-bg)] border border-[var(--ok)] text-xs font-semibold text-[var(--ok)]">
        {{ qrx16ConfirmMsg() }}
      </div>
    }

    <!-- Score actuel + Détail 5 composantes -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
      <section class="cockpit-card p-5 flex flex-col items-center justify-center gap-3">
        @if (vigilanceApi.isStale()) {
          <app-status-badge status="WARNING" label="DONNÉES MOBILE ABSENTES" />
          <p class="text-xs text-[var(--text-muted)] text-center m-0">
            Le score périmé n'est pas affiché comme actuel.
          </p>
        } @else if (latest(); as v) {
          <app-gauge
            label="Score de vigilance"
            [value]="v.score"
            unit="/100"
            variant="circular"
            [warnThreshold]="55"
            [criticalThreshold]="40"
          />
          <app-status-badge
            [status]="v.score < 40 ? 'CRITICAL' : v.score < 60 ? 'WARNING' : 'OK'"
            [label]="v.score >= baseline() ? 'CONFORME RÉFÉRENCE' : 'SOUS RÉFÉRENCE (' + baseline() + ')'"
          />
          <span class="text-[11px] text-[var(--text-muted)]">{{ v.sourceLabel }}</span>
        }
      </section>

      <section class="cockpit-card p-5 lg:col-span-2">
        <h3 class="font-display text-lg font-bold mt-0 mb-3 text-[var(--text)]">
          Détail des 5 composantes
        </h3>
        @if (!vigilanceApi.isStale() && latest(); as v) {
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <app-gauge label="Réaction" [value]="v.components.reaction" unit="/100" />
            <app-gauge label="Activité" [value]="v.components.activity" unit="/100" />
            <app-gauge label="Démarche" [value]="v.components.gait" unit="/100" />
            <app-gauge label="Réactivité alertes" [value]="v.components.alertResponsiveness" unit="/100" />
            <app-gauge label="Physiologie" [value]="v.components.physiology" unit="/100" />
          </div>
        } @else {
          <p class="text-sm text-[var(--text-muted)] m-0">En attente de nouvelles mesures mobiles.</p>
        }
      </section>
    </div>

    <!-- Historique ECharts avec ligne de référence personnelle -->
    <section class="cockpit-card p-5 mb-6">
      <h3 class="font-display text-lg font-bold mt-0 mb-3 text-[var(--text)]">
        Évolution vs Référence personnelle ({{ baseline() }}/100)
      </h3>
      <app-echart-box [option]="vigilanceChart()" height="260px" ariaLabel="Historique vigilance" />
    </section>

    <!-- Configuration des poids (somme = 100) -->
    <section class="cockpit-card p-5">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 class="font-display text-lg font-bold m-0 text-[var(--text)]">
          Pondération des composantes (somme = 100 %)
        </h3>
        <button
          type="button"
          (click)="simulateStale()"
          class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--warn-bg)] text-[var(--warn)] border border-[var(--warn)]/40 text-xs font-semibold cursor-pointer"
        >
          Simuler données absentes
        </button>
      </div>

      <form [formGroup]="weightsForm" (ngSubmit)="saveWeights()" class="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div class="flex flex-col gap-1">
          <label for="w-react" class="text-xs font-semibold text-[var(--text-muted)]">Réaction</label>
          <input id="w-react" type="number" formControlName="reaction" class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] font-mono-num text-sm" />
        </div>
        <div class="flex flex-col gap-1">
          <label for="w-act" class="text-xs font-semibold text-[var(--text-muted)]">Activité</label>
          <input id="w-act" type="number" formControlName="activity" class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] font-mono-num text-sm" />
        </div>
        <div class="flex flex-col gap-1">
          <label for="w-gait" class="text-xs font-semibold text-[var(--text-muted)]">Démarche</label>
          <input id="w-gait" type="number" formControlName="gait" class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] font-mono-num text-sm" />
        </div>
        <div class="flex flex-col gap-1">
          <label for="w-alert" class="text-xs font-semibold text-[var(--text-muted)]">Alertes</label>
          <input id="w-alert" type="number" formControlName="alertResponsiveness" class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] font-mono-num text-sm" />
        </div>
        <div class="flex flex-col gap-1">
          <label for="w-phys" class="text-xs font-semibold text-[var(--text-muted)]">Physiologie</label>
          <input id="w-phys" type="number" formControlName="physiology" class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] font-mono-num text-sm" />
        </div>

        <div class="col-span-full flex flex-wrap items-center gap-3 mt-1">
          <button
            type="submit"
            class="touch-target px-4 rounded-[var(--radius-sm)] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold border-0 cursor-pointer"
          >
            Valider la pondération
          </button>
          @if (weightMsg()) {
            <span class="text-xs font-semibold" [class]="weightValid() ? 'text-[var(--ok)]' : 'text-[var(--critical)]'">
              {{ weightMsg() }}
            </span>
          }
        </div>
      </form>
    </section>
  `,
})
export class VigilancePage {
  protected readonly vigilanceApi = inject(VIGILANCE_API);
  private readonly robotsApi = inject(ROBOTS_API);
  private readonly fb = inject(FormBuilder);

  protected readonly robot4x4 = ROBOT_4X4_NAME;
  protected readonly latest = this.vigilanceApi.latestScore;
  protected readonly weightMsg = signal('');
  protected readonly weightValid = signal(true);
  protected readonly qrx16ConfirmMsg = signal('');

  protected readonly demoToolsEnabled = environment.demoTools;
  protected readonly staleMinutesThreshold = signal(5);
  protected readonly baseline = signal(76);
  protected readonly minutesSinceLast = computed(() => {
    const latest = this.latest();
    if (!latest) return 0;
    return Math.max(0, Math.floor((Date.now() - new Date(latest.timestamp).getTime()) / 60_000));
  });
  private readonly weights = signal({
    reaction: 35,
    activity: 25,
    gait: 15,
    alertResponsiveness: 15,
    physiology: 10,
  });

  protected readonly weightsForm = this.fb.nonNullable.group({
    reaction: [this.weights().reaction, [Validators.required, Validators.min(0), Validators.max(100)]],
    activity: [this.weights().activity, [Validators.required, Validators.min(0), Validators.max(100)]],
    gait: [this.weights().gait, [Validators.required, Validators.min(0), Validators.max(100)]],
    alertResponsiveness: [this.weights().alertResponsiveness, [Validators.required, Validators.min(0), Validators.max(100)]],
    physiology: [this.weights().physiology, [Validators.required, Validators.min(0), Validators.max(100)]],
  });

  protected readonly vigilanceChart = computed<EChartsOption>(() => {
    const items = [...this.vigilanceApi.history()].reverse();
    const base = this.baseline();
    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['Vigilance (/100)', 'Référence personnelle'], bottom: 0 },
      grid: { left: 40, right: 20, top: 20, bottom: 40 },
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
          name: 'Vigilance (/100)',
          type: 'line',
          smooth: true,
          data: items.map((v) => v.score),
          itemStyle: { color: '#C2603A' },
        },
        {
          name: 'Référence personnelle',
          type: 'line',
          data: items.map(() => base),
          lineStyle: { type: 'dashed', color: '#4F8A5B' },
          itemStyle: { color: '#4F8A5B' },
        },
      ],
    };
  });

  saveWeights(): void {
    const w = this.weightsForm.getRawValue();
    if (!validateVigilanceWeights(w)) {
      this.weightValid.set(false);
      this.weightMsg.set('Erreur : la somme des 5 poids doit être exactement égale à 100.');
      return;
    }
    this.weights.set(w);
    this.weightValid.set(true);
    this.weightMsg.set('Pondération sauvegardée (somme = 100 %).');
  }

  simulateStale(): void {
    // Indicateur local de démonstration
  }

  proposeQrx16(): void {
    this.robotsApi.requestQrx16Assistance();
    const qrx16 = this.robotsApi.robots().find((r) => r.robotName === ROBOT_4X4_NAME);
    this.qrx16ConfirmMsg.set(
      `Demande d'assistance envoyée à ${ROBOT_4X4_NAME} (état : ${qrx16?.assistanceState ?? 'SENT_LOCAL'}).`
    );
  }
}
