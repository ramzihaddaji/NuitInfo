import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { ALERTS_API, EMERGENCIES_API } from '../../core/api/api-tokens';
import { ROBOT_SENSOR_NAME } from '../../core/constants/robots.constants';
import { Alert, AlertSeverity, AlertType, AlertWorkflowStatus, SosState } from '../../core/models';
import {
  DataStateBadgeComponent,
  EmptyStateComponent,
  SectionHeaderComponent,
  StatusBadgeComponent,
} from '../../shared/components';

@Component({
  selector: 'app-alerts-page',
  standalone: true,
  imports: [
    FormsModule,
    SectionHeaderComponent,
    StatusBadgeComponent,
    DataStateBadgeComponent,
    EmptyStateComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-section-header
      title="Alertes & Procédure SOS"
      subtitle="Moteur de règles structurées, acquittement, historique et machine d'états SOS hors ligne"
    >
      <app-data-state-badge state="SIMULATED" />
    </app-section-header>

    <!-- Bloc SOS avec confirmation en 2 temps + machine d'états -->
    <section
      class="cockpit-card p-5 mb-6 border-2 border-[var(--critical)]/50"
      aria-labelledby="sos-section-title"
    >
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="max-w-xl">
          <div class="flex items-center gap-2 text-[var(--critical)] mb-1">
            <span class="material-symbols-outlined text-2xl" aria-hidden="true">emergency</span>
            <h3 id="sos-section-title" class="font-display text-xl font-bold m-0">
              Urgence SOS — Confirmation en 2 temps
            </h3>
          </div>
          <p class="text-sm text-[var(--text-muted)] m-0">
            Le statut « Transmis » n'est jamais affiché sans transmission réelle (ou action de démo
            explicite).
          </p>
        </div>

        @if (!currentSos()) {
          <div class="flex flex-wrap items-center gap-2">
            @if (!confirmStepOne()) {
              <button
                type="button"
                (click)="confirmStepOne.set(true)"
                class="touch-target px-5 py-2.5 rounded-[var(--radius)] bg-[var(--critical)] text-white font-display font-bold tracking-wider uppercase border-0 cursor-pointer"
              >
                1. Préparer SOS
              </button>
            } @else {
              <button
                type="button"
                (click)="triggerSosConfirmed()"
                class="touch-target px-5 py-2.5 rounded-[var(--radius)] bg-[var(--critical)] text-white font-display font-bold tracking-wider uppercase border-2 border-white cursor-pointer sos-pulse"
              >
                2. CONFIRMER L'ENVOI SOS
              </button>
              <button
                type="button"
                (click)="confirmStepOne.set(false)"
                class="touch-target px-4 py-2.5 rounded-[var(--radius)] bg-[var(--surface)] text-[var(--text)] border border-[var(--border-strong)] text-sm font-medium cursor-pointer"
              >
                Annuler
              </button>
            }
          </div>
        } @else if (useMocks) {
          <button
            type="button"
            (click)="emergenciesApi.resetSos()"
            class="touch-target px-4 rounded-[var(--radius)] bg-[var(--surface)] text-[var(--text)] border border-[var(--border-strong)] text-xs font-semibold cursor-pointer"
          >
            Réinitialiser démo SOS
          </button>
        }
      </div>

      @if (currentSos(); as sos) {
        <div class="mt-4 pt-4 border-t border-[var(--border)]">
          <div class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-3">
            Machine d'états SOS (temps réel)
          </div>

          <!-- 4 étapes obligatoires -->
          <ol class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 list-none p-0 m-0">
            @for (step of sosSteps; track step.state) {
              <li
                class="p-3 rounded-[var(--radius-sm)] border flex items-center gap-2.5 text-sm font-semibold status-transition"
                [class]="
                  isStepReached(sos.sosState, step.state)
                    ? 'bg-[var(--critical-bg)] border-[var(--critical)] text-[var(--text)]'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] opacity-65'
                "
              >
                <span class="material-symbols-outlined text-lg" aria-hidden="true">
                  {{ isStepReached(sos.sosState, step.state) ? 'check_circle' : 'radio_button_unchecked' }}
                </span>
                <span>{{ step.label }}</span>
              </li>
            }
          </ol>

          @if (useMocks) {
            <div class="mt-4 flex flex-wrap items-center gap-3">
              @if (sos.sosState === 'QUEUED_OFFLINE' || sos.sosState === 'LOCAL_ACTIVATED') {
                <button
                  type="button"
                  (click)="emergenciesApi.simulateTransmit()"
                  class="touch-target px-4 rounded-[var(--radius)] bg-[var(--warn)] text-[var(--accent-contrast)] font-semibold text-sm border-0 cursor-pointer"
                >
                  Simuler transmission (Démo)
                </button>
              }
              @if (sos.sosState === 'TRANSMITTED') {
                <button
                  type="button"
                  (click)="emergenciesApi.simulateAcknowledge()"
                  class="touch-target px-4 rounded-[var(--radius)] bg-[var(--ok)] text-white font-semibold text-sm border-0 cursor-pointer"
                >
                  Simuler acquittement QG (Démo)
                </button>
              }
            </div>
          }

          <!-- Consignes de sécurité hors ligne -->
          <div class="mt-4 p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--text)]">
            <strong>Consignes de sécurité hors ligne :</strong>
            Chercher immédiatement l'ombre, rationner l'eau (petites gorgées), rester visible au
            point fixe près du camp ou de QrX16, économiser les batteries.
          </div>
        </div>
      }
    </section>

    @if (useMocks) {
      <!-- Simulateur de règles (pour tester alert-rules.json) -->
      <section class="cockpit-card p-4 mb-6" aria-labelledby="sim-rules-title">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 id="sim-rules-title" class="font-display text-base font-bold uppercase tracking-wider m-0 text-[var(--text)]">
            Tester le moteur de règles (src/assets/alert-rules.json)
          </h3>
          <span class="text-xs text-[var(--text-muted)]">
            Anti-répétition active : {{ alertsApi.settings().antiRepeatMinutes }} min
          </span>
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            (click)="simulateRule('heatstroke')"
            class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--critical-bg)] text-[var(--critical)] border border-[var(--critical)]/40 text-xs font-semibold cursor-pointer"
          >
            Simuler Coup de chaleur (CRITICAL)
          </button>
          <button
            type="button"
            (click)="simulateRule('snake_detected')"
            class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--critical-bg)] text-[var(--critical)] border border-[var(--critical)]/40 text-xs font-semibold cursor-pointer"
          >
            Simuler Serpent {{ robotSensor }} (CRITICAL)
          </button>
          <button
            type="button"
            (click)="simulateRule('storm')"
            class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--warn-bg)] text-[var(--warn)] border border-[var(--warn)]/40 text-xs font-semibold cursor-pointer"
          >
            Simuler Orage &gt; 60 km/h (WARNING)
          </button>
          <button
            type="button"
            (click)="simulateRule('low_vigilance')"
            class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--warn-bg)] text-[var(--warn)] border border-[var(--warn)]/40 text-xs font-semibold cursor-pointer"
          >
            Simuler Vigilance &lt; 40 (WARNING)
          </button>
        </div>
      </section>
    }

    <!-- Filtres -->
    <div class="cockpit-card p-4 mb-4 flex flex-wrap items-end gap-4">
      <div class="flex flex-col gap-1">
        <label for="filter-sev" class="text-xs font-semibold uppercase text-[var(--text-muted)]">
          Gravité
        </label>
        <select
          id="filter-sev"
          [ngModel]="filterSeverity()"
          (ngModelChange)="filterSeverity.set($event)"
          class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] text-sm"
        >
          <option value="ALL">Toutes</option>
          <option value="CRITICAL">CRITICAL</option>
          <option value="WARNING">WARNING</option>
          <option value="INFO">INFO</option>
        </select>
      </div>

      <div class="flex flex-col gap-1">
        <label for="filter-status" class="text-xs font-semibold uppercase text-[var(--text-muted)]">
          Statut
        </label>
        <select
          id="filter-status"
          [ngModel]="filterStatus()"
          (ngModelChange)="filterStatus.set($event)"
          class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] text-sm"
        >
          <option value="ALL">Tous</option>
          <option value="ACTIVE">Actives</option>
          <option value="ACKNOWLEDGED">Acquittées</option>
          <option value="RESOLVED">Résolues</option>
        </select>
      </div>

      <div class="flex flex-col gap-1">
        <label for="filter-type" class="text-xs font-semibold uppercase text-[var(--text-muted)]">
          Type
        </label>
        <select
          id="filter-type"
          [ngModel]="filterType()"
          (ngModelChange)="filterType.set($event)"
          class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] text-sm"
        >
          <option value="ALL">Tous les types</option>
          <option value="HEALTH_ALERT">HEALTH_ALERT</option>
          <option value="TEMPERATURE_ALERT">TEMPERATURE_ALERT</option>
          <option value="WATER_ALERT">WATER_ALERT</option>
          <option value="BATTERY_ALERT">BATTERY_ALERT</option>
          <option value="ROBOT_ALERT">ROBOT_ALERT</option>
          <option value="GPS_ALERT">GPS_ALERT</option>
          <option value="EMERGENCY_SOS">EMERGENCY_SOS</option>
        </select>
      </div>
    </div>

    <!-- Liste des alertes -->
    @if (filteredAlerts().length === 0) {
      <app-empty-state
        icon="check_circle"
        title="Aucune alerte correspondante"
        message="Aucune alerte ne correspond aux filtres sélectionnés."
      />
    } @else {
      <div class="flex flex-col gap-3">
        @for (alert of filteredAlerts(); track alert.id) {
          <article class="cockpit-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div class="flex flex-col gap-1.5 min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <app-status-badge [status]="alert.severity" />
                <span class="font-mono-num text-xs px-2 py-0.5 rounded bg-[var(--surface)] text-[var(--text-muted)]">
                  {{ alert.type }}
                </span>
                <span class="text-xs font-semibold text-[var(--text-muted)]">
                  {{ statusLabel(alert.status) }}
                </span>
                <app-data-state-badge [state]="alert.syncState" />
              </div>

              <h4 class="font-display text-lg font-bold m-0 text-[var(--text)]">
                {{ alert.title }}
              </h4>
              <p class="text-sm text-[var(--text)] m-0">{{ alert.message }}</p>
              @if (alert.recommendedAction) {
                <p class="text-xs text-[var(--text-muted)] m-0">
                  <strong>Action conseillée :</strong> {{ alert.recommendedAction }}
                </p>
              }
              <div class="text-xs text-[var(--text-muted)]">
                {{ alert.sourceLabel }} • {{ formatTime(alert.createdAt) }}
              </div>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              @if (alert.status === 'ACTIVE') {
                <button
                  type="button"
                  (click)="alertsApi.acknowledgeAlert(alert.id)"
                  class="touch-target px-4 rounded-[var(--radius-sm)] bg-[var(--primary)] text-[var(--primary-contrast)] font-semibold text-xs border-0 cursor-pointer"
                >
                  Acquitter
                </button>
              }
              @if (alert.status !== 'RESOLVED') {
                <button
                  type="button"
                  (click)="alertsApi.resolveAlert(alert.id)"
                  class="touch-target px-4 rounded-[var(--radius-sm)] bg-[var(--surface)] text-[var(--text)] border border-[var(--border-strong)] font-semibold text-xs cursor-pointer"
                >
                  Résoudre
                </button>
              }
            </div>
          </article>
        }
      </div>
    }
  `,
})
export class AlertsPage {
  protected readonly alertsApi = inject(ALERTS_API);
  protected readonly emergenciesApi = inject(EMERGENCIES_API);

  protected readonly useMocks = environment.useMocks;
  protected readonly robotSensor = ROBOT_SENSOR_NAME;
  protected readonly currentSos = this.emergenciesApi.currentSos;
  protected readonly confirmStepOne = signal(false);

  protected readonly filterSeverity = signal<AlertSeverity | 'ALL'>('ALL');
  protected readonly filterStatus = signal<AlertWorkflowStatus | 'ALL'>('ALL');
  protected readonly filterType = signal<AlertType | 'ALL'>('ALL');

  protected readonly sosSteps: Array<{ state: SosState; label: string }> = [
    { state: 'LOCAL_ACTIVATED', label: '1. Activé localement' },
    { state: 'QUEUED_OFFLINE', label: '2. En file d attente' },
    { state: 'TRANSMITTED', label: '3. Transmis' },
    { state: 'ACKNOWLEDGED', label: '4. Acquitté par le centre' },
  ];

  protected readonly filteredAlerts = computed(() => {
    const sev = this.filterSeverity();
    const status = this.filterStatus();
    const type = this.filterType();

    return this.alertsApi.alerts().filter((a: Alert) => {
      if (sev !== 'ALL' && a.severity !== sev) return false;
      if (status !== 'ALL' && a.status !== status) return false;
      if (type !== 'ALL' && a.type !== type) return false;
      return true;
    });
  });

  triggerSosConfirmed(): void {
    this.confirmStepOne.set(false);
    this.emergenciesApi.activateSos('Déclenchement manuel depuis la page Alertes');
  }

  isStepReached(current: SosState, step: SosState): boolean {
    const order: SosState[] = [
      'LOCAL_ACTIVATED',
      'QUEUED_OFFLINE',
      'TRANSMITTED',
      'ACKNOWLEDGED',
    ];
    return order.indexOf(current) >= order.indexOf(step);
  }

  simulateRule(rule: 'heatstroke' | 'snake_detected' | 'storm' | 'low_vigilance'): void {
    const presets: Record<typeof rule, Omit<Alert, 'id' | 'createdAt' | 'updatedAt'>> = {
      heatstroke: {
        ruleId: 'heatstroke',
        type: 'HEALTH_ALERT',
        severity: 'CRITICAL',
        status: 'ACTIVE',
        title: 'Risque élevé de coup de chaleur',
        message: 'Risque de coup de chaleur : reporter la sortie, s’hydrater, chercher l’ombre.',
        recommendedAction: 'Rester à l’abri au camp et activer le refroidissement.',
        sourceLabel: 'Simulation règle',
        source: 'WEB',
        syncState: 'LOCAL',
      },
      snake_detected: {
        ruleId: 'snake_detected',
        type: 'ROBOT_ALERT',
        severity: 'CRITICAL',
        status: 'ACTIVE',
        title: 'Détection serpent signalée (CH2019)',
        message: 'Risque faune : le capteur de CH2019 signale une présence potentielle de serpent.',
        recommendedAction: 'Maintenir une distance de sécurité et contourner le secteur.',
        sourceLabel: 'Simulation règle',
        source: 'WEB',
        syncState: 'LOCAL',
      },
      storm: {
        ruleId: 'storm',
        type: 'TEMPERATURE_ALERT',
        severity: 'WARNING',
        status: 'ACTIVE',
        title: "Risque d'orage / vent violent (3h)",
        message: 'Risque météorologique : rafales prévues > 60 km/h dans les 3 prochaines heures.',
        recommendedAction: 'Sécuriser le camp et différer toute sortie.',
        sourceLabel: 'Simulation règle',
        source: 'WEB',
        syncState: 'LOCAL',
      },
      low_vigilance: {
        ruleId: 'low_vigilance',
        type: 'HEALTH_ALERT',
        severity: 'WARNING',
        status: 'ACTIVE',
        title: 'Vigilance en baisse (< 40)',
        message: 'Risque de fatigue avancée : score de vigilance inférieur à 40/100.',
        recommendedAction: 'Effectuer une pause à l’ombre et s’hydrater.',
        sourceLabel: 'Simulation règle',
        source: 'WEB',
        syncState: 'LOCAL',
      },
    };
    this.alertsApi.triggerAlert(presets[rule]);
  }

  statusLabel(status: AlertWorkflowStatus): string {
    switch (status) {
      case 'ACTIVE':
        return 'Active';
      case 'ACKNOWLEDGED':
        return 'Acquittée';
      case 'RESOLVED':
        return 'Résolue';
    }
  }

  formatTime(iso: string): string {
    return new Intl.DateTimeFormat('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  }
}
